import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { propertyRequirementSchema } from '@/lib/validation/schemas.ts'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const userId = authResult.context.user.id
    const userRole = authResult.context.profile.role

    let query = supabase.from('property_requirements').select('*').order('created_at', { ascending: false })

    if (userRole === 'customer') {
      query = query.eq('customer_id', userId)
    } else {
      // Owners and Admins view active requirements for reverse matching
      query = query.eq('is_active', true)
    }

    const { data: requirements, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json({ success: true, requirements })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch requirements'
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

    const validation = propertyRequirementSchema.safeParse(body)
    if (!validation.success) {
      return NextResponse.json({ error: 'Invalid requirement data', details: validation.error.format() }, { status: 400 })
    }

    const reqData = validation.data
    const customerId = authResult.context.user.id

    const { data: newRequirement, error: insertError } = await supabase
      .from('property_requirements')
      .insert({
        customer_id: customerId,
        title: reqData.title,
        transaction_type: reqData.transaction_type,
        category: reqData.category,
        property_type: reqData.property_type || '',
        city: reqData.city,
        locality: reqData.locality || '',
        min_budget: reqData.min_budget,
        max_budget: reqData.max_budget,
        flexible_budget: reqData.flexible_budget,
        bedrooms: reqData.bedrooms,
        bathrooms: reqData.bathrooms,
        min_area_sqft: reqData.min_area_sqft,
        amenities: reqData.amenities,
        is_active: reqData.is_active,
      })
      .select()
      .single()

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, requirement: newRequirement })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create requirement'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authResult = await requireAuth(['customer', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const body = await request.json()
    const { id, ...updates } = body

    if (!id) {
      return NextResponse.json({ error: 'Requirement ID is required' }, { status: 400 })
    }

    const customerId = authResult.context.user.id
    const isAdmin = authResult.context.profile.role === 'admin'

    let query = supabase.from('property_requirements').update({
      ...updates,
      updated_at: new Date().toISOString(),
    }).eq('id', id)

    if (!isAdmin) {
      query = query.eq('customer_id', customerId)
    }

    const { data: updatedReq, error: updateErr } = await query.select().single()

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, requirement: updatedReq })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update requirement'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authResult = await requireAuth(['customer', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Requirement ID is required' }, { status: 400 })
    }

    const customerId = authResult.context.user.id
    const isAdmin = authResult.context.profile.role === 'admin'

    let query = supabase.from('property_requirements').delete().eq('id', id)

    if (!isAdmin) {
      query = query.eq('customer_id', customerId)
    }

    const { error: deleteErr } = await query

    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: 'Requirement deleted successfully' })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to delete requirement'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
