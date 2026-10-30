import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(['owner', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const ownerId = authResult.context.user.id

    // 1. Fetch Owner's properties
    const { data: properties, error: propErr } = await supabase
      .from('properties')
      .select('id, title, status, price, listing_type, created_at')
      .eq('owner_id', ownerId)

    if (propErr) {
      return NextResponse.json({ error: propErr.message }, { status: 500 })
    }

    const propIds = (properties || []).map((p) => p.id)

    if (propIds.length === 0) {
      return NextResponse.json({
        success: true,
        summary: {
          totalProperties: 0,
          publishedProperties: 0,
          totalViews: 0,
          uniqueViews: 0,
          totalInquiries: 0,
          favoriteCount: 0,
          totalVisits: 0,
          completedVisits: 0,
          conversionRate: '0.0%',
        },
        propertiesBreakdown: [],
        priceHistory: [],
      })
    }

    // 2. Aggregate Views from property_views
    const { data: viewsData } = await supabase
      .from('property_views')
      .select('property_id, viewer_id, ip_hash')
      .in('property_id', propIds)

    const totalViews = viewsData?.length || 0
    const uniqueViewers = new Set(
      (viewsData || []).map((v) => v.viewer_id || v.ip_hash).filter(Boolean)
    ).size

    // 3. Aggregate Inquiries & Conversations
    const { data: inquiriesData } = await supabase
      .from('inquiries')
      .select('id, property_id')
      .in('property_id', propIds)

    const { data: convData } = await supabase
      .from('conversations')
      .select('id, property_id')
      .in('property_id', propIds)

    const totalInquiries = (inquiriesData?.length || 0) + (convData?.length || 0)

    // 4. Aggregate Favorites
    const { data: favData } = await supabase
      .from('saved_properties')
      .select('id, property_id')
      .in('property_id', propIds)

    const favoriteCount = favData?.length || 0

    // 5. Aggregate Visits
    const { data: visitsData } = await supabase
      .from('visit_bookings')
      .select('id, property_id, status')
      .in('property_id', propIds)

    const totalVisits = visitsData?.length || 0
    const completedVisits = (visitsData || []).filter((v) => v.status === 'completed').length

    // 6. Conversion Rate (Visits / Inquiries)
    const conversionRate = totalInquiries > 0
      ? `${((totalVisits / totalInquiries) * 100).toFixed(1)}%`
      : '0.0%'

    // 7. Price Change History
    const { data: priceHistoryData } = await supabase
      .from('price_history')
      .select('id, property_id, old_price, new_price, created_at, properties(title)')
      .in('property_id', propIds)
      .order('created_at', { ascending: false })
      .limit(20)

    // 8. Property-by-Property Performance Matrix
    const propertiesBreakdown = (properties || []).map((p) => {
      const pViews = (viewsData || []).filter((v) => v.property_id === p.id).length
      const pInquiries = (inquiriesData || []).filter((i) => i.property_id === p.id).length +
        (convData || []).filter((c) => c.property_id === p.id).length
      const pVisits = (visitsData || []).filter((v) => v.property_id === p.id).length
      const pFavs = (favData || []).filter((f) => f.property_id === p.id).length

      return {
        id: p.id,
        title: p.title,
        status: p.status,
        price: Number(p.price),
        views: pViews,
        inquiries: pInquiries,
        visits: pVisits,
        favorites: pFavs,
      }
    })

    return NextResponse.json({
      success: true,
      summary: {
        totalProperties: properties.length,
        publishedProperties: properties.filter((p) => p.status === 'published').length,
        totalViews,
        uniqueViews: uniqueViewers,
        totalInquiries,
        favoriteCount,
        totalVisits,
        completedVisits,
        conversionRate,
      },
      propertiesBreakdown,
      priceHistory: priceHistoryData || [],
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Analytics aggregation failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
