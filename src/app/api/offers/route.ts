import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { offerSchema, counterOfferSchema } from '@/lib/validation/schemas.ts'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const propertyId = searchParams.get('property_id')
    const userId = authResult.context.user.id
    const userRole = authResult.context.profile.role

    let query = supabase
      .from('offers')
      .select(`
        *,
        properties (title, price, listing_type, city),
        customer:customer_id (full_name),
        owner:owner_id (full_name)
      `)
      .order('created_at', { ascending: false })

    if (propertyId) {
      query = query.eq('property_id', propertyId)
    }

    if (userRole === 'customer') {
      query = query.eq('customer_id', userId)
    } else if (userRole === 'owner') {
      query = query.eq('owner_id', userId)
    }

    const { data: offers, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ success: true, offers })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve offers'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(['customer', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const body = await request.json()

    const validation = offerSchema.safeParse(body)
    if (!validation.success) {
      return NextResponse.json({ error: 'Invalid offer payload', details: validation.error.format() }, { status: 400 })
    }

    const offerData = validation.data
    const customerId = authResult.context.user.id

    // Verify property is published and resolve trusted owner_id from DB
    const { data: prop, error: propErr } = await supabase
      .from('properties')
      .select('owner_id, status, title')
      .eq('id', offerData.property_id)
      .single()

    if (propErr || !prop || prop.status !== 'published') {
      return NextResponse.json({ error: 'Offers can only be submitted to published properties' }, { status: 400 })
    }

    if (prop.owner_id === customerId) {
      return NextResponse.json({ error: 'Owners cannot submit offers to their own properties' }, { status: 400 })
    }

    if (offerData.owner_id && offerData.owner_id !== prop.owner_id) {
      return NextResponse.json({ error: 'Property owner mismatch for offer submission' }, { status: 400 })
    }

    const { data: newOffer, error: insertErr } = await supabase
      .from('offers')
      .insert({
        property_id: offerData.property_id,
        customer_id: customerId,
        owner_id: prop.owner_id,
        offer_amount: offerData.offer_amount,
        notes: offerData.notes || '',
        status: 'pending',
        is_anonymous_consented: Boolean(offerData.is_anonymous_consented),
      })
      .select()
      .single()

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 })
    }

    // Create notification for owner
    await supabase.from('notifications').insert({
      user_id: prop.owner_id,
      title: 'New Offer Received',
      message: `You received an offer of ₹${offerData.offer_amount.toLocaleString()} for ${prop.title}.`,
      link: '/owner?tab=offers',
      type: 'new_offer',
    })

    return NextResponse.json({ success: true, offer: newOffer })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Offer submission failed'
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
    const body = await request.json()
    const { offer_id, action, counter_amount, notes } = body

    if (!offer_id || !action) {
      return NextResponse.json({ error: 'Offer ID and action are required' }, { status: 400 })
    }

    const { data: existingOffer, error: fetchErr } = await supabase
      .from('offers')
      .select('*')
      .eq('id', offer_id)
      .single()

    if (fetchErr || !existingOffer) {
      return NextResponse.json({ error: 'Offer not found' }, { status: 404 })
    }

    const userId = authResult.context.user.id
    const userRole = authResult.context.profile.role
    const isOwner = existingOffer.owner_id === userId
    const isCustomer = existingOffer.customer_id === userId
    const isAdmin = userRole === 'admin'

    if (!isOwner && !isCustomer && !isAdmin) {
      return NextResponse.json({ error: 'Unauthorized to modify this offer' }, { status: 403 })
    }

    let nextStatus = existingOffer.status
    const updates: any = { updated_at: new Date().toISOString() }

    if (action === 'accept') {
      if (existingOffer.status === 'countered' && !isCustomer && !isAdmin) {
        return NextResponse.json({ error: 'Only the customer can accept a counteroffer' }, { status: 403 })
      }
      if (existingOffer.status === 'pending' && !isOwner && !isAdmin) {
        return NextResponse.json({ error: 'Only the property owner can accept a pending offer' }, { status: 403 })
      }
      if (!['pending', 'countered'].includes(existingOffer.status)) {
        return NextResponse.json({ error: `Cannot accept an offer with status '${existingOffer.status}'` }, { status: 400 })
      }
      nextStatus = 'accepted'
    } else if (action === 'reject') {
      if (isCustomer && !isOwner && !isAdmin && existingOffer.status !== 'countered') {
        return NextResponse.json({ error: 'Customers can only decline countered offers; use withdraw for pending offers' }, { status: 403 })
      }
      if (!['pending', 'countered'].includes(existingOffer.status)) {
        return NextResponse.json({ error: `Cannot reject an offer with status '${existingOffer.status}'` }, { status: 400 })
      }
      nextStatus = 'rejected'
    } else if (action === 'withdraw') {
      if (!isCustomer && !isAdmin) {
        return NextResponse.json({ error: 'Only the customer can withdraw an offer' }, { status: 403 })
      }
      if (!['pending', 'countered'].includes(existingOffer.status)) {
        return NextResponse.json({ error: `Cannot withdraw an offer with status '${existingOffer.status}'` }, { status: 400 })
      }
      nextStatus = 'withdrawn'
    } else if (action === 'counter') {
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ error: 'Only the owner can submit a counteroffer' }, { status: 403 })
      }
      if (!['pending', 'countered'].includes(existingOffer.status)) {
        return NextResponse.json({ error: `Cannot counter an offer with status '${existingOffer.status}'` }, { status: 400 })
      }
      if (!counter_amount || counter_amount <= 0) {
        return NextResponse.json({ error: 'Valid counter amount is required' }, { status: 400 })
      }
      nextStatus = 'countered'
      updates.counter_amount = counter_amount
    } else if (action === 'update_consent' || action === 'toggle_consent' || action === 'withdraw_consent') {
      if (!isCustomer && !isAdmin) {
        return NextResponse.json({ error: 'Only the submitting customer can update public transparency consent for this offer' }, { status: 403 })
      }
      updates.is_anonymous_consented = action === 'withdraw_consent' ? false : Boolean(body.is_anonymous_consented)
    } else {
      return NextResponse.json({ error: `Unsupported offer action: ${action}` }, { status: 400 })
    }

    updates.status = nextStatus
    if (notes) updates.notes = notes

    const { data: updatedOffer, error: updateErr } = await supabase
      .from('offers')
      .update(updates)
      .eq('id', offer_id)
      .select()
      .single()

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    // Notify counterpart
    const targetUserId = isOwner ? existingOffer.customer_id : existingOffer.owner_id
    await supabase.from('notifications').insert({
      user_id: targetUserId,
      title: `Offer ${nextStatus.toUpperCase()}`,
      message: `Your offer status has been updated to ${nextStatus}${counter_amount ? ` (Counter: ₹${counter_amount.toLocaleString()})` : ''}.`,
      link: isOwner ? '/customer?tab=offers' : '/owner?tab=offers',
      type: 'offer_status',
    })

    return NextResponse.json({ success: true, offer: updatedOffer })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to process offer action'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
