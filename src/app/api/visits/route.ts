import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { checkBookingConflict, checkThreeHourOwnerBuffer, TimeInterval } from '@/lib/algorithms/intervalOverlap.ts'
import { visitBookingSchema, visitSlotSchema } from '@/lib/validation/schemas.ts'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const propertyId = searchParams.get('property_id')
    const view = searchParams.get('view') // 'my_bookings' | 'owner_requests' | 'slots'

    // Public/customer fetching available slots for a property
    if (view === 'slots' && propertyId) {
      const { data: slots, error } = await supabase
        .from('visit_slots')
        .select('*')
        .eq('property_id', propertyId)
        .eq('is_available', true)
        .gte('end_time', new Date().toISOString())
        .order('start_time', { ascending: true })

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
      return NextResponse.json({ success: true, slots })
    }

    // Authenticated user bookings
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const userId = authResult.context.user.id
    const userRole = authResult.context.profile.role

    if (view === 'owner_requests' && (userRole === 'owner' || userRole === 'admin')) {
      const { data: requests, error } = await supabase
        .from('visit_bookings')
        .select(`
          *,
          properties (title, address, city),
          customer:customer_id (full_name)
        `)
        .eq('owner_id', userId)
        .order('start_time', { ascending: true })

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ success: true, bookings: requests })
    }

    // Default: Customer's own visit bookings
    const { data: customerBookings, error } = await supabase
      .from('visit_bookings')
      .select(`
        *,
        properties (title, address, city),
        owner:owner_id (full_name)
      `)
      .eq('customer_id', userId)
      .order('start_time', { ascending: true })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true, bookings: customerBookings })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve visits'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const body = await request.json()
    const { action } = body

    // 1. Owner creates visit availability slot
    if (action === 'create_slot') {
      if (authResult.context.profile.role !== 'owner' && authResult.context.profile.role !== 'admin') {
        return NextResponse.json({ error: 'Only property owners can create availability slots' }, { status: 403 })
      }

      const slotValidation = visitSlotSchema.safeParse(body.slot)
      if (!slotValidation.success) {
        return NextResponse.json({ error: 'Invalid slot data', details: slotValidation.error.format() }, { status: 400 })
      }

      const slotData = slotValidation.data

      // Verify ownership of property before allowing availability slot creation
      const { data: targetProp, error: propCheckErr } = await supabase
        .from('properties')
        .select('owner_id')
        .eq('id', slotData.property_id)
        .single()

      if (propCheckErr || !targetProp) {
        return NextResponse.json({ error: 'Property listing not found' }, { status: 404 })
      }

      if (authResult.context.profile.role !== 'admin' && targetProp.owner_id !== authResult.context.user.id) {
        return NextResponse.json({ error: 'Forbidden: You can only create visit slots for your own properties' }, { status: 403 })
      }

      const { data: newSlot, error: slotError } = await supabase
        .from('visit_slots')
        .insert({
          owner_id: targetProp.owner_id,
          property_id: slotData.property_id,
          start_time: slotData.start_time,
          end_time: slotData.end_time,
          is_available: slotData.is_available,
        })
        .select()
        .single()

      if (slotError) {
        return NextResponse.json({ error: slotError.message }, { status: 500 })
      }

      return NextResponse.json({ success: true, slot: newSlot })
    }

    // 2. Customer books visit appointment (Customer or Admin only)
    if (authResult.context.profile.role !== 'customer' && authResult.context.profile.role !== 'admin') {
      return NextResponse.json({ error: 'Only registered customers can book property visit appointments' }, { status: 403 })
    }

    const bookingValidation = visitBookingSchema.safeParse(body.booking || body)
    if (!bookingValidation.success) {
      return NextResponse.json({ error: 'Invalid booking data', details: bookingValidation.error.format() }, { status: 400 })
    }

    const bookingData = bookingValidation.data
    const customerId = authResult.context.user.id

    // Always resolve & verify actual owner_id from properties
    const { data: propData, error: propErr } = await supabase
      .from('properties')
      .select('owner_id')
      .eq('id', bookingData.property_id)
      .single()

    if (propErr || !propData) {
      return NextResponse.json({ error: 'Property not found' }, { status: 404 })
    }

    const targetOwnerId = propData.owner_id
    if (bookingData.owner_id && bookingData.owner_id !== targetOwnerId) {
      return NextResponse.json({ error: 'Booking owner_id does not match the actual property owner' }, { status: 400 })
    }
    if (targetOwnerId === customerId) {
      return NextResponse.json({ error: 'Owners cannot book customer visits on their own properties' }, { status: 400 })
    }

    // 1. Enforce Three-Hour Owner Scheduling Buffer across ALL properties for this owner
    const { data: existingOwnerBookings, error: fetchOwnerBookingsErr } = await supabase
      .from('visit_bookings')
      .select('id, start_time, end_time, status, property_id')
      .eq('owner_id', targetOwnerId)
      .in('status', ['pending', 'confirmed', 'rescheduled'])

    if (fetchOwnerBookingsErr) {
      return NextResponse.json({ error: 'Failed to verify owner schedule', details: fetchOwnerBookingsErr.message }, { status: 500 })
    }

    const bufferCheck = checkThreeHourOwnerBuffer(
      bookingData.start_time,
      (existingOwnerBookings || []).map((b) => ({
        id: b.id,
        startTime: b.start_time,
        propertyId: b.property_id,
      }))
    )

    if (bufferCheck.hasBufferConflict) {
      return NextResponse.json(
        {
          error: bufferCheck.message,
          buffer_conflict: true,
          conflicting_time: bufferCheck.conflictingAppointment?.startTime,
        },
        { status: 409 }
      )
    }

    // 2. Enforce Property-Specific Interval Overlap Check
    const existingIntervals: TimeInterval[] = (existingOwnerBookings || [])
      .filter((b) => b.property_id === bookingData.property_id)
      .map((b) => ({
        id: b.id,
        startTime: b.start_time,
        endTime: b.end_time,
      }))

    const proposedInterval: TimeInterval = {
      startTime: bookingData.start_time,
      endTime: bookingData.end_time,
    }

    const conflictResult = checkBookingConflict(proposedInterval, existingIntervals)
    if (conflictResult.hasConflict) {
      return NextResponse.json({ error: conflictResult.message, conflict: true }, { status: 409 })
    }

    // Insert booking (PostgreSQL trigger also guarantees database-level concurrency isolation)
    const { data: newBooking, error: insertError } = await supabase
      .from('visit_bookings')
      .insert({
        slot_id: bookingData.slot_id || null,
        property_id: bookingData.property_id,
        customer_id: customerId,
        owner_id: targetOwnerId,
        start_time: bookingData.start_time,
        end_time: bookingData.end_time,
        notes: bookingData.notes || '',
        status: 'pending',
      })
      .select()
      .single()

    if (insertError) {
      if (
        insertError.message.includes('Booking conflict detected') ||
        insertError.message.includes('Three-hour buffer conflict') ||
        insertError.message.includes('3-hour')
      ) {
        return NextResponse.json({ error: insertError.message, conflict: true, buffer_conflict: true }, { status: 409 })
      }
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    // Create alert notification for owner
    await supabase.from('notifications').insert({
      user_id: targetOwnerId,
      title: 'New Visit Request',
      message: `A customer has requested a property visit for ${new Date(bookingData.start_time).toLocaleString()}.`,
      link: '/owner?tab=visits',
      type: 'visit_request',
    })

    return NextResponse.json({ success: true, booking: newBooking })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Booking request failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const { booking_id, status, notes, start_time, end_time } = await request.json()

    if (!booking_id || !status) {
      return NextResponse.json({ error: 'Booking ID and status are required' }, { status: 400 })
    }

    // Allowed status transitions
    const allowedStatuses = ['confirmed', 'rejected', 'rescheduled', 'cancelled', 'completed']
    if (!allowedStatuses.includes(status)) {
      return NextResponse.json({ error: `Invalid status. Allowed: ${allowedStatuses.join(', ')}` }, { status: 400 })
    }

    const { data: existingBooking, error: fetchErr } = await supabase
      .from('visit_bookings')
      .select('*')
      .eq('id', booking_id)
      .single()

    if (fetchErr || !existingBooking) {
      return NextResponse.json({ error: 'Booking record not found' }, { status: 404 })
    }

    const userId = authResult.context.user.id
    const userRole = authResult.context.profile.role
    const isOwner = existingBooking.owner_id === userId
    const isCustomer = existingBooking.customer_id === userId
    const isAdmin = userRole === 'admin'

    if (!isOwner && !isCustomer && !isAdmin) {
      return NextResponse.json({ error: 'Unauthorized to modify this visit booking' }, { status: 403 })
    }

    // Customer can only cancel
    if (isCustomer && !isOwner && !isAdmin && status !== 'cancelled') {
      return NextResponse.json({ error: 'Customers can only cancel visit requests' }, { status: 403 })
    }

    const updates: any = { status, updated_at: new Date().toISOString() }
    if (notes) updates.notes = notes
    if (start_time && end_time) {
      updates.start_time = start_time
      updates.end_time = end_time
    }

    const { data: updatedBooking, error: updateErr } = await supabase
      .from('visit_bookings')
      .update(updates)
      .eq('id', booking_id)
      .select()
      .single()

    if (updateErr) {
      if (
        updateErr.message.includes('Booking conflict detected') ||
        updateErr.message.includes('Three-hour buffer conflict') ||
        updateErr.message.includes('3-hour')
      ) {
        return NextResponse.json({ error: updateErr.message, conflict: true, buffer_conflict: true }, { status: 409 })
      }
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    // Notify the other party
    const targetUserId = isOwner ? existingBooking.customer_id : existingBooking.owner_id
    await supabase.from('notifications').insert({
      user_id: targetUserId,
      title: `Visit Request ${status.toUpperCase()}`,
      message: `Your visit booking has been updated to ${status}.`,
      link: isOwner ? '/customer?tab=visits' : '/owner?tab=visits',
      type: 'visit_status',
    })

    return NextResponse.json({ success: true, booking: updatedBooking })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update visit status'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
