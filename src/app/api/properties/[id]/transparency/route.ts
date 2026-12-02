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

    // 3. Resilient Fallback: Consent-only, per-customer highest-offer aggregation with zero PII
    const { data: consentedOffers, error: offersErr } = await supabase
      .from('offers')
      .select('customer_id, offer_amount, created_at')
      .eq('property_id', propertyId)
      .in('status', ['pending', 'countered'])
      .eq('is_anonymous_consented', true)
      .order('offer_amount', { ascending: false })

    if (offersErr) {
      return NextResponse.json({ error: offersErr.message }, { status: 500 })
    }

    const perCustomerMap = new Map<string, { customer_id: string; offer_amount: number; created_at: string }>()
    for (const o of consentedOffers || []) {
      if (!o.customer_id) continue
      const amount = Number(o.offer_amount)
      const createdAt = o.created_at || ''
      const existing = perCustomerMap.get(o.customer_id)
      if (
        !existing ||
        amount > existing.offer_amount ||
        (amount === existing.offer_amount && createdAt < existing.created_at)
      ) {
        perCustomerMap.set(o.customer_id, {
          customer_id: o.customer_id,
          offer_amount: amount,
          created_at: createdAt,
        })
      }
    }

    const orderedDistinctOffers = Array.from(perCustomerMap.values()).sort((a, b) => {
      if (b.offer_amount !== a.offer_amount) return b.offer_amount - a.offer_amount
      if (a.created_at !== b.created_at) return a.created_at.localeCompare(b.created_at)
      return a.customer_id.localeCompare(b.customer_id)
    })

    const anonymousOffers = orderedDistinctOffers.map((o, idx) => ({
      rank: idx + 1,
      label: generateAnonymousLabel(idx),
      amount: o.offer_amount,
      created_at: o.created_at,
    }))

    const highestOffer = anonymousOffers.length > 0 ? anonymousOffers[0].amount : null

    return NextResponse.json({
      success: true,
      transparency: {
        enabled: true,
        interest_count: perCustomerMap.size,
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
