import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { buildSafeApiErrorPayload } from '@/lib/utils/supabaseError.ts'

const savedSearchCriteriaSchema = z.object({
  q: z.string().trim().max(200).optional(),
  category: z.string().trim().max(50).optional(),
  sub_category: z.string().trim().max(80).optional(),
  listing_type: z.string().trim().max(20).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  locality: z.string().trim().max(120).optional(),
  min_price: z.number().nonnegative().optional(),
  max_price: z.number().nonnegative().optional(),
  bedrooms: z.number().int().min(0).optional(),
  amenities: z.array(z.string().trim()).optional(),
})

const createSavedSearchSchema = z.object({
  name: z.string().trim().min(2, 'Saved search name must be at least 2 characters').max(120),
  criteria: savedSearchCriteriaSchema,
  notify_on_match: z.boolean().optional().default(true),
})

const updateSavedSearchSchema = z.object({
  id: z.string().uuid('Valid saved search ID is required'),
  name: z.string().trim().min(2).max(120).optional(),
  criteria: savedSearchCriteriaSchema.optional(),
  notify_on_match: z.boolean().optional(),
})

export async function GET() {
  try {
    const authResult = await requireAuth(['customer', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const userId = authResult.context.user.id

    const [{ data: savedSearches, error: searchErr }, { data: alerts }] = await Promise.all([
      supabase
        .from('saved_searches')
        .select('*')
        .eq('customer_id', userId)
        .order('created_at', { ascending: false }),
      supabase
        .from('notifications')
        .select('id, title, message, link, is_read, type, created_at')
        .eq('user_id', userId)
        .eq('type', 'property_alert')
        .order('created_at', { ascending: false })
        .limit(30),
    ])

    if (searchErr) {
      return NextResponse.json({ error: searchErr.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      savedSearches: savedSearches || [],
      alerts: alerts || [],
    })
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Failed to fetch saved searches')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(['customer', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const body = await request.json().catch(() => null)
    const parsed = createSavedSearchSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid saved search criteria', details: parsed.error.format() },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const userId = authResult.context.user.id

    const { data: created, error: insertErr } = await supabase
      .from('saved_searches')
      .insert({
        customer_id: userId,
        name: parsed.data.name,
        criteria: parsed.data.criteria,
        notify_on_match: parsed.data.notify_on_match,
      })
      .select()
      .single()

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, savedSearch: created })
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Failed to save search criteria')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authResult = await requireAuth(['customer', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const body = await request.json().catch(() => null)
    const parsed = updateSavedSearchSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid saved search update payload', details: parsed.error.format() },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const userId = authResult.context.user.id

    const updates: Record<string, unknown> = {}
    if (parsed.data.name !== undefined) updates.name = parsed.data.name
    if (parsed.data.criteria !== undefined) updates.criteria = parsed.data.criteria
    if (parsed.data.notify_on_match !== undefined) updates.notify_on_match = parsed.data.notify_on_match

    const { data: updated, error: updateErr } = await supabase
      .from('saved_searches')
      .update(updates)
      .eq('id', parsed.data.id)
      .eq('customer_id', userId)
      .select()
      .single()

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, savedSearch: updated })
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Failed to update saved search')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authResult = await requireAuth(['customer', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'Saved search ID is required' }, { status: 400 })
    }

    const supabase = await createClient()
    const userId = authResult.context.user.id

    const { error: deleteErr } = await supabase
      .from('saved_searches')
      .delete()
      .eq('id', id)
      .eq('customer_id', userId)

    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, deletedId: id })
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Failed to delete saved search')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
  }
}
