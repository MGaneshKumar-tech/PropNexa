import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

function generateAnonymousLabel(idx: number): string {
  if (idx < 26) {
    return `Customer ${String.fromCharCode(65 + idx)}`
  } else if (idx < 702) {
    const first = String.fromCharCode(64 + Math.floor(idx / 26))
    const second = String.fromCharCode(65 + (idx % 26))
    return `Customer ${first}${second}`
  }
  return `Customer ${idx + 1}`
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: propertyId } = await params

    if (!propertyId) {
      return NextResponse.json({ error: 'Property ID is required' }, { status: 400 })
    }

    const supabase = await createClient()

    // 1. Verify property existence, published status, and owner transparency flag
    const { data: prop, error: propErr } = await supabase
      .from('properties')
      .select('id, show_offers_and_interests, status, expires_at, price, listing_type')
      .eq('id', propertyId)
      .maybeSingle()

    if (propErr || !prop) {
      return NextResponse.json({ error: 'Property listing not found' }, { status: 404 })
    }

    // Inactive, draft, paused, or expired listings cannot expose public offer data
    const isExpired = prop.expires_at ? new Date(prop.expires_at) < new Date() : false
    if (prop.status !== 'published' || isExpired) {
      return NextResponse.json({
        success: true,
        transparency: {
          enabled: false,
          message: 'Offer transparency is not active for this listing.',
        },
      })
    }

    // If owner has disabled visibility, return disabled state
    if (!prop.show_offers_and_interests) {
      return NextResponse.json({
        success: true,
        transparency: {
          enabled: false,
          message: 'Owner has disabled public offer transparency for this listing.',
        },
      })
    }

    // 2. Attempt execution via secure database RPC get_public_property_transparency
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      'get_public_property_transparency',
      { p_property_id: propertyId }
    )

    if (!rpcErr && rpcData) {
      return NextResponse.json({ success: true, transparency: rpcData })
    }

    // 3. Resilient Fallback: Server-side query with absolute zero identity leakage
    // A. Calculate genuine active unique customer interest
    const [
      { data: convs },
      { data: activeOffersData },
      { data: visitUsers },
      { data: savedUsers },
    ] = await Promise.all([
      supabase.from('conversations').select('customer_id').eq('property_id', propertyId),
      supabase.from('offers').select('customer_id').eq('property_id', propertyId).in('status', ['pending', 'countered', 'accepted']),
      supabase.from('visit_bookings').select('customer_id').eq('property_id', propertyId).in('status', ['pending', 'confirmed', 'rescheduled', 'completed']),
      supabase.from('saved_properties').select('user_id').eq('property_id', propertyId),
    ])

    const uniqueCustomers = new Set<string>()
    convs?.forEach((c: { customer_id: string }) => uniqueCustomers.add(c.customer_id))
    activeOffersData?.forEach((o: { customer_id: string }) => uniqueCustomers.add(o.customer_id))
    visitUsers?.forEach((v: { customer_id: string }) => uniqueCustomers.add(v.customer_id))
    savedUsers?.forEach((s: { user_id: string }) => uniqueCustomers.add(s.user_id))

    // B. Eligible active offers with explicit customer consent
    const { data: activeOffers, error: offersErr } = await supabase
      .from('offers')
      .select('offer_amount, created_at')
      .eq('property_id', propertyId)
      .in('status', ['pending', 'countered'])
      .eq('is_anonymous_consented', true)
      .order('offer_amount', { ascending: false })

    if (offersErr) {
      return NextResponse.json({ error: offersErr.message }, { status: 500 })
    }

    const anonymousOffers = (activeOffers || []).map((o, idx) => ({
      rank: idx + 1,
      label: generateAnonymousLabel(idx),
      amount: Number(o.offer_amount),
      created_at: o.created_at,
    }))

    const highestOffer = anonymousOffers.length > 0 ? anonymousOffers[0].amount : null

    return NextResponse.json({
      success: true,
      transparency: {
        enabled: true,
        interest_count: uniqueCustomers.size,
        active_offers_count: anonymousOffers.length,
        highest_offer: highestOffer,
        highest_active_offer: highestOffer,
        offers: anonymousOffers,
        anonymous_offers: anonymousOffers,
      },
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve offer transparency'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
