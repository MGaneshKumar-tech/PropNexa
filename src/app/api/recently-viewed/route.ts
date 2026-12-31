import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { isVideoUrl } from '@/lib/supabase/storage'
import { buildSafeApiErrorPayload } from '@/lib/utils/supabaseError.ts'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function getScopedViewerFallbackClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
  if (!url || !key) return null
  return createServiceClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function GET() {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const userId = authResult.context.user.id
    const supabase = await createClient()

    let { data: views, error: viewErr } = await supabase
      .from('property_views')
      .select(
        `
        id,
        property_id,
        viewed_at,
        properties (
          id,
          title,
          category,
          sub_category,
          listing_type,
          price,
          city,
          locality,
          area_sqft,
          bedrooms,
          bathrooms,
          status,
          verification_stage,
          is_demo,
          property_images (
            image_url,
            is_primary,
            display_order
          )
        )
      `
      )
      .eq('viewer_id', userId)
      .order('viewed_at', { ascending: false })
      .limit(30)

    // Fallback when Migration 10 viewer SELECT policy is pending: strictly filter by authenticated userId
    if (viewErr || !views || views.length === 0) {
      const adminClient = getScopedViewerFallbackClient()
      if (adminClient) {
        const res = await adminClient
          .from('property_views')
          .select(
            `
            id,
            property_id,
            viewed_at,
            properties (
              id,
              title,
              category,
              sub_category,
              listing_type,
              price,
              city,
              locality,
              area_sqft,
              bedrooms,
              bathrooms,
              status,
              verification_stage,
              is_demo,
              property_images (
                image_url,
                is_primary,
                display_order
              )
            )
          `
          )
          .eq('viewer_id', userId)
          .order('viewed_at', { ascending: false })
          .limit(30)
        if (!res.error) {
          views = res.data
          viewErr = null
        }
      }
    }

    if (viewErr) {
      return NextResponse.json({ error: viewErr.message }, { status: 500 })
    }

    const seenPropertyIds = new Set<string>()
    const recentItems: Array<Record<string, unknown>> = []

    for (const row of views || []) {
      const prop = Array.isArray((row as any).properties)
        ? (row as any).properties[0]
        : (row as any).properties
      if (!prop || prop.status !== 'published' || seenPropertyIds.has(prop.id)) continue
      seenPropertyIds.add(prop.id)

      const mediaRows = Array.isArray(prop.property_images) ? prop.property_images : []
      const photoRows = mediaRows
        .filter((img: any) => img?.image_url && !isVideoUrl(img.image_url))
        .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0))
      const coverUrl =
        photoRows.find((img: any) => img.is_primary)?.image_url ||
        photoRows[0]?.image_url ||
        ''

      recentItems.push({
        id: prop.id,
        title: prop.title,
        category: prop.category,
        sub_category: prop.sub_category,
        listing_type: prop.listing_type,
        price: Number(prop.price),
        city: prop.city,
        locality: prop.locality || '',
        area_sqft: prop.area_sqft && prop.area_sqft > 0 ? prop.area_sqft : null,
        bedrooms: typeof prop.bedrooms === 'number' && prop.bedrooms > 0 ? prop.bedrooms : null,
        bathrooms: typeof prop.bathrooms === 'number' && prop.bathrooms > 0 ? prop.bathrooms : null,
        verification_stage: prop.verification_stage,
        is_demo: Boolean(prop.is_demo),
        image_url: coverUrl,
        viewed_at: (row as any).viewed_at,
      })

      if (recentItems.length >= 12) break
    }

    return NextResponse.json({ success: true, items: recentItems })
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Failed to load recently viewed properties')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const body = await request.json().catch(() => null)
    const propertyId = typeof body?.property_id === 'string' ? body.property_id.trim() : ''
    if (!UUID_REGEX.test(propertyId)) {
      return NextResponse.json({ error: 'Valid property_id UUID is required' }, { status: 400 })
    }

    const userId = authResult.context.user.id
    const nowIso = new Date().toISOString()
    const supabase = await createClient()
    const adminClient = getScopedViewerFallbackClient() || supabase

    // Deduplicate: update timestamp if existing row exists, otherwise insert once
    const { data: existing } = await adminClient
      .from('property_views')
      .select('id')
      .eq('property_id', propertyId)
      .eq('viewer_id', userId)
      .order('viewed_at', { ascending: false })
      .limit(1)

    if (existing && existing.length > 0) {
      await adminClient
        .from('property_views')
        .update({ viewed_at: nowIso })
        .eq('property_id', propertyId)
        .eq('viewer_id', userId)
    } else {
      await supabase.from('property_views').insert({
        property_id: propertyId,
        viewer_id: userId,
        viewed_at: nowIso,
      })
    }

    return NextResponse.json({ success: true, property_id: propertyId, viewed_at: nowIso })
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Failed to record property view')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const userId = authResult.context.user.id
    const { searchParams } = new URL(request.url)
    const propertyId = searchParams.get('property_id')
    const clearAll = searchParams.get('all') === 'true'

    if (!clearAll && !propertyId) {
      return NextResponse.json(
        { error: 'Specify property_id or all=true to clear history' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const dbClient = getScopedViewerFallbackClient() || supabase

    let q = dbClient.from('property_views').delete().eq('viewer_id', userId)
    if (!clearAll && propertyId) {
      q = q.eq('property_id', propertyId)
    }
    const { error: delErr } = await q
    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Failed to delete viewing history')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
  }
}
