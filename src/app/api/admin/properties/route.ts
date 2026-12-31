import { NextRequest, NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { fetchAdminProfilesList } from '@/lib/security/profileAccess.ts'
import { invalidatePublishedPropertiesCache } from '@/lib/search/propertySearchService.ts'
import { dispatchSavedSearchAlertsForProperty } from '@/lib/alerts/savedSearchAlerts.ts'

export async function GET() {
  try {
    const authResult = await requireAuth(['admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const hasServiceRole = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim())
    const storageClient = hasServiceRole ? await createAdminClient() : supabase

    const { data: liveProps, error: propErr } = await supabase
      .from('properties')
      .select('id, title, city, locality, address, category, listing_type, price, status, verification_stage, owner_id, created_at, profiles:owner_id(full_name)')
      .order('created_at', { ascending: false })

    if (propErr) {
      return NextResponse.json({ error: propErr.message }, { status: 500 })
    }

    const [{ data: allDocs }, { profiles: adminProfiles }] = await Promise.all([
      supabase
        .from('property_documents')
        .select('id, property_id, document_type, document_url, verification_status, created_at'),
      fetchAdminProfilesList(supabase),
    ])
    const profileMap = new Map(adminProfiles.map((pr) => [pr.id, pr]))

    const items = await Promise.all(
      (liveProps || []).map(async (p: any) => {
        const ownerJoin = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles
        const ownerProfile = profileMap.get(p.owner_id) || ownerJoin
        const docsForProp = (allDocs || []).filter((d: any) => d.property_id === p.id)

        const docUrls = await Promise.all(
          docsForProp.map(async (doc: any) => {
            let signedUrl: string | null = null
            try {
              const { data } = await storageClient.storage
                .from('ownership-documents')
                .createSignedUrl(doc.document_url, 3600)
              signedUrl = data?.signedUrl || null
            } catch {
              signedUrl = null
            }
            return {
              id: doc.id,
              name: String(doc.document_type || 'document').toUpperCase(),
              url: signedUrl,
              path: doc.document_url,
              type: doc.document_type,
              verification_status: doc.verification_status,
            }
          })
        )

        return {
          ...p,
          owner_name: ownerProfile?.full_name || `Owner ${String(p.owner_id).slice(0, 8)}`,
          owner_email: ownerProfile?.email || '',
          docUrls,
        }
      })
    )

    return NextResponse.json({ success: true, properties: items })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to load admin properties'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authResult = await requireAuth(['admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const body = await request.json().catch(() => ({}))
    const { property_id, action, admin_notes } = body

    if (!property_id || !['approve', 'reject', 'pause', 'reupload_requested'].includes(action)) {
      return NextResponse.json(
        { error: 'Valid property_id and action ("approve", "reject", "pause", or "reupload_requested") are required.' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const { data: prop, error: propErr } = await supabase
      .from('properties')
      .select('id, owner_id, title, category, sub_category, listing_type, price, city, state, locality, bedrooms, amenities, status')
      .eq('id', property_id)
      .single()

    if (propErr || !prop) {
      return NextResponse.json({ error: 'Property listing not found.' }, { status: 404 })
    }

    let nextStatus = 'under_review'
    let nextStage = 'listing_reviewed'
    let reviewStatus = 'listing_reviewed'
    let notifyTitle = 'Listing Moderation Update'
    let notifyMsg = `Your listing "${prop.title}" was reviewed by an administrator.`

    if (action === 'approve') {
      nextStatus = 'published'
      nextStage = 'approved'
      reviewStatus = 'approved'
      notifyTitle = 'Listing Approved & Published'
      notifyMsg = `Your property listing "${prop.title}" has been approved and is now live in public discovery.`
    } else if (action === 'reject') {
      nextStatus = 'rejected'
      nextStage = 'rejected'
      reviewStatus = 'rejected'
      notifyTitle = 'Listing Moderation Rejected'
      notifyMsg = `Your property listing "${prop.title}" was not approved. ${admin_notes ? `Note: ${admin_notes}` : 'Please review your listing details and documents.'}`
    } else if (action === 'pause') {
      nextStatus = 'paused'
      nextStage = 'listing_reviewed'
      reviewStatus = 'listing_reviewed'
      notifyTitle = 'Listing Paused by Moderation'
      notifyMsg = `Your property listing "${prop.title}" was temporarily paused by platform administration.`
    } else if (action === 'reupload_requested') {
      nextStatus = 'under_review'
      nextStage = 'evidence_submitted'
      reviewStatus = 'evidence_submitted'
      notifyTitle = 'Document Re-upload Requested'
      notifyMsg = `Administrator requested clearer document uploads for "${prop.title}". ${admin_notes || ''}`
    }

    const { error: updateErr } = await supabase
      .from('properties')
      .update({
        status: nextStatus,
        verification_stage: nextStage,
        updated_at: new Date().toISOString(),
      })
      .eq('id', property_id)

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    await Promise.all([
      supabase.from('verification_reviews').insert({
        property_id,
        reviewer_id: authResult.context.user.id,
        status: reviewStatus,
        admin_notes: admin_notes || notifyMsg,
      }),
      supabase.from('notifications').insert({
        user_id: prop.owner_id,
        title: notifyTitle,
        message: notifyMsg,
        link: '/owner?tab=listings',
        type: 'admin_action',
      }),
      supabase.from('audit_logs').insert({
        user_id: authResult.context.user.id,
        action: `PROPERTY_${action.toUpperCase()}`,
        entity_type: 'property',
        entity_id: property_id,
        metadata: { title: prop.title, nextStatus, nextStage },
      }),
    ])

    invalidatePublishedPropertiesCache()
    revalidateTag('published-properties', 'max')

    if (action === 'approve' && nextStatus === 'published' && prop.status !== 'published') {
      await dispatchSavedSearchAlertsForProperty(
        { ...(prop as any), status: 'published' },
        'new_match'
      ).catch(() => {})
    }

    return NextResponse.json({
      success: true,
      property_id,
      status: nextStatus,
      verification_stage: nextStage,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Property moderation failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authResult = await requireAuth(['admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const { searchParams } = new URL(request.url)
    const propertyId = searchParams.get('id')
    if (!propertyId) {
      return NextResponse.json({ error: 'Property id is required.' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: prop } = await supabase
      .from('properties')
      .select('id, title, owner_id')
      .eq('id', propertyId)
      .single()

    if (!prop) {
      return NextResponse.json({ error: 'Property not found.' }, { status: 404 })
    }

    const { error: delErr } = await supabase.from('properties').delete().eq('id', propertyId)
    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 })
    }

    await supabase.from('audit_logs').insert({
      user_id: authResult.context.user.id,
      action: 'ADMIN_PROPERTY_DELETED',
      entity_type: 'property',
      entity_id: propertyId,
      metadata: { title: prop.title, owner_id: prop.owner_id },
    })

    invalidatePublishedPropertiesCache()
    revalidateTag('published-properties', 'max')

    return NextResponse.json({ success: true, deletedId: propertyId })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Property deletion failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
