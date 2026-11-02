import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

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

    // 1. Check if property exists and whether offer transparency is enabled
    const { data: prop, error: propErr } = await supabase
      .from('properties')
      .select('id, show_offers_and_interests, price, listing_type')
      .eq('id', propertyId)
      .maybeSingle()

    if (propErr || !prop) {
      return NextResponse.json({ error: 'Property not found' }, { status: 404 })
    }

    // If owner has disabled visibility, return disabled state
    if (!prop.show_offers_and_interests) {
      return NextResponse.json({
        success: true,
        transparency: {
          enabled: false,
          message: 'Offer transparency is not enabled by the owner for this listing.',
        },
      })
    }

    // 2. Try using the secure RPC function get_public_property_transparency
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      'get_public_property_transparency',
      { p_property_id: propertyId }
    )

    if (!rpcErr && rpcData) {
      return NextResponse.json({ success: true, transparency: rpcData })
    }

    // Fallback: Secure server-side query with zero identity leakage
    // A. Unique interested customer count
    const [
      { data: convs },
      { data: offerUsers },
      { data: visitUsers },
      { data: savedUsers },
    ] = await Promise.all([
      supabase.from('conversations').select('customer_id').eq('property_id', propertyId),
      supabase.from('offers').select('customer_id').eq('property_id', propertyId),
      supabase.from('visit_bookings').select('customer_id').eq('property_id', propertyId),
      supabase.from('saved_properties').select('user_id').eq('property_id', propertyId),
    ])

    const uniqueCustomers = new Set<string>()
    convs?.forEach((c: { customer_id: string }) => uniqueCustomers.add(c.customer_id))
    offerUsers?.forEach((o: { customer_id: string }) => uniqueCustomers.add(o.customer_id))
    visitUsers?.forEach((v: { customer_id: string }) => uniqueCustomers.add(v.customer_id))
    savedUsers?.forEach((s: { user_id: string }) => uniqueCustomers.add(s.user_id))

    // B. Eligible active offers with customer consent
    // Only pending or countered offers where customer consented to anonymous display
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
      label: `Customer ${String.fromCharCode(65 + idx)}`,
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
        offers: anonymousOffers,
      },
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve offer transparency'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
