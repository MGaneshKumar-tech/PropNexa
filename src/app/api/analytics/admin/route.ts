import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(['admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()

    // 1. User counts by role
    const { data: profiles } = await supabase.from('profiles').select('id, role')
    const totalUsers = profiles?.length || 0
    const customersCount = (profiles || []).filter((u) => u.role === 'customer').length
    const ownersCount = (profiles || []).filter((u) => u.role === 'owner').length
    const adminsCount = (profiles || []).filter((u) => u.role === 'admin').length

    // 2. Properties counts by status
    const { data: properties } = await supabase.from('properties').select('id, status, category, listing_type')
    const totalProperties = properties?.length || 0
    const publishedCount = (properties || []).filter((p) => p.status === 'published').length
    const draftCount = (properties || []).filter((p) => p.status === 'draft').length
    const pausedCount = (properties || []).filter((p) => p.status === 'paused').length
    const reviewCount = (properties || []).filter((p) => p.status === 'under_review').length
    const soldRentedCount = (properties || []).filter((p) => ['sold', 'rented', 'leased'].includes(p.status)).length

    // 3. Customer Requirements
    const { count: requirementsCount } = await supabase
      .from('property_requirements')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', true)

    // 4. Visit Bookings
    const { data: visits } = await supabase.from('visit_bookings').select('id, status')
    const totalVisits = visits?.length || 0
    const confirmedVisits = (visits || []).filter((v) => v.status === 'confirmed').length
    const completedVisits = (visits || []).filter((v) => v.status === 'completed').length

    // 5. Offers
    const { data: offers } = await supabase.from('offers').select('id, status')
    const totalOffers = offers?.length || 0
    const acceptedOffers = (offers || []).filter((o) => o.status === 'accepted').length

    // 6. Reports & Moderation Queue
    const { data: reports } = await supabase.from('property_reports').select('id, status, reason')
    const totalReports = reports?.length || 0
    const pendingReports = (reports || []).filter((r) => r.status === 'pending').length

    return NextResponse.json({
      success: true,
      users: {
        total: totalUsers,
        customers: customersCount,
        owners: ownersCount,
        admins: adminsCount,
      },
      properties: {
        total: totalProperties,
        published: publishedCount,
        draft: draftCount,
        paused: pausedCount,
        underReview: reviewCount,
        closed: soldRentedCount,
      },
      operations: {
        activeRequirements: requirementsCount || 0,
        totalVisits,
        confirmedVisits,
        completedVisits,
        totalOffers,
        acceptedOffers,
        totalReports,
        pendingReports,
      },
      algorithmMetrics: {
        engine: 'Weighted Sum Model (WSM) MCDM',
        weights: {
          location: '30%',
          budget: '30%',
          propertyType: '15%',
          bedrooms: '15%',
          amenities: '10%',
        },
        similarityMetric: 'Jaccard + Weighted Attribute Similarity (85% duplicate threshold)',
        concurrencySafety: 'Interval Overlap Detection with PostgreSQL trigger enforcement',
      },
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Admin analytics failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
