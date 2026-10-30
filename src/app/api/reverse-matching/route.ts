import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { rankMatchingRequirements } from '@/lib/algorithms/reverseMatching.ts'
import { PropertyListing, CustomerRequirement } from '@/lib/algorithms/mcdmRecommendation.ts'
import { requireAuth } from '@/lib/security/authGuard.ts'

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(['owner', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const { property_id } = await request.json()

    if (!property_id) {
      return NextResponse.json({ error: 'Property ID is required' }, { status: 400 })
    }

    // Fetch the owner's property
    const { data: propData, error: propError } = await supabase
      .from('properties')
      .select('*')
      .eq('id', property_id)
      .single()

    if (propError || !propData) {
      return NextResponse.json({ error: 'Property not found' }, { status: 404 })
    }

    // Enforce ownership: Non-admins can only reverse-match their own properties
    if (authResult.context.profile.role !== 'admin' && propData.owner_id !== authResult.context.user.id) {
      return NextResponse.json({ error: 'Forbidden: You do not own this property' }, { status: 403 })
    }

    // Fetch active customer requirements
    const { data: requirementsData, error: reqError } = await supabase
      .from('property_requirements')
      .select(`
        id,
        customer_id,
        title,
        transaction_type,
        category,
        property_type,
        city,
        locality,
        min_budget,
        max_budget,
        flexible_budget,
        bedrooms,
        bathrooms,
        min_area_sqft,
        amenities,
        is_active,
        created_at
      `)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(200)

    if (reqError) {
      return NextResponse.json({ error: 'Failed to fetch requirements', details: reqError.message }, { status: 500 })
    }

    const property: PropertyListing = {
      id: propData.id,
      title: propData.title,
      description: propData.description,
      category: propData.category,
      sub_category: propData.sub_category,
      listing_type: propData.listing_type,
      price: Number(propData.price),
      security_deposit: Number(propData.security_deposit || 0),
      area_sqft: propData.area_sqft,
      bedrooms: propData.bedrooms || 0,
      bathrooms: propData.bathrooms || 0,
      address: propData.address,
      city: propData.city,
      locality: propData.locality || '',
      state: propData.state,
      pincode: propData.pincode,
      amenities: propData.amenities || [],
      status: propData.status,
      expires_at: propData.expires_at,
      owner_id: propData.owner_id,
    }

    const customerRequirements: CustomerRequirement[] = (requirementsData || []).map((r: any) => ({
      id: r.id,
      transaction_type: r.transaction_type,
      category: r.category,
      property_type: r.property_type,
      city: r.city,
      locality: r.locality || '',
      min_budget: Number(r.min_budget || 0),
      max_budget: Number(r.max_budget),
      flexible_budget: r.flexible_budget || false,
      bedrooms: r.bedrooms || 0,
      bathrooms: r.bathrooms || 0,
      min_area_sqft: r.min_area_sqft || 0,
      amenities: r.amenities || [],
    }))

    const startTime = performance.now()
    const matches = rankMatchingRequirements(property, customerRequirements)
    const executionTimeMs = Math.round((performance.now() - startTime) * 100) / 100

    return NextResponse.json({
      success: true,
      propertyTitle: property.title,
      totalRequirementsEvaluated: customerRequirements.length,
      matchingRequirementsCount: matches.length,
      executionTimeMs,
      matches,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Reverse matching failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
