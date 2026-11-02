import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  rankRecommendations,
  CustomerRequirement,
  PropertyListing,
  DEFAULT_MCDM_WEIGHTS,
} from '@/lib/algorithms/mcdmRecommendation.ts'
import { propertyRequirementSchema } from '@/lib/validation/schemas.ts'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    // Extract requirement payload safely whether nested under 'requirements' or flat
    const rawReq = body && typeof body === 'object' && body.requirements ? body.requirements : body || {}
    const normalizedTxType = rawReq.transaction_type === 'buy' ? 'sale' : rawReq.transaction_type || 'rent'

    const normalizedReq = {
      title: rawReq.title || `Looking for ${rawReq.property_type || rawReq.category || 'property'} in ${rawReq.city || 'India'}`,
      transaction_type: normalizedTxType,
      category: rawReq.category || 'residential',
      property_type: rawReq.property_type || '',
      city: (rawReq.city || 'Chennai').trim(),
      locality: (rawReq.locality || '').trim(),
      min_budget: Math.max(0, Number(rawReq.min_budget) || 0),
      max_budget: Math.max(1, Number(rawReq.max_budget) || 100000),
      flexible_budget: Boolean(rawReq.flexible_budget),
      bedrooms: Math.max(0, Number(rawReq.bedrooms) || 0),
      bathrooms: Math.max(0, Number(rawReq.bathrooms) || 0),
      min_area_sqft: Math.max(0, Number(rawReq.min_area_sqft) || 0),
      amenities: Array.isArray(rawReq.amenities) ? rawReq.amenities : [],
      is_active: rawReq.is_active !== undefined ? Boolean(rawReq.is_active) : true,
    }

    // Validate requirement payload with Zod
    const validation = propertyRequirementSchema.safeParse(normalizedReq)
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid requirement payload', details: validation.error.format() },
        { status: 400 }
      )
    }

    const requirement: CustomerRequirement = validation.data

    // Fetch active published properties from Supabase
    const { data: properties, error: dbError } = await supabase
      .from('properties')
      .select(`
        id,
        title,
        description,
        category,
        sub_category,
        listing_type,
        price,
        security_deposit,
        area_sqft,
        bedrooms,
        bathrooms,
        address,
        city,
        locality,
        state,
        pincode,
        amenities,
        status,
        expires_at,
        owner_id,
        property_images (
          image_url,
          is_primary
        )
      `)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(100)

    if (dbError) {
      return NextResponse.json(
        { error: 'Failed to retrieve properties from database', details: dbError.message },
        { status: 500 }
      )
    }

    const formattedProperties: PropertyListing[] = (properties || []).map((p: any) => {
      const primaryImg = p.property_images?.find((img: any) => img.is_primary)?.image_url ||
        p.property_images?.[0]?.image_url || ''

      return {
        id: p.id,
        title: p.title,
        description: p.description,
        category: p.category,
        sub_category: p.sub_category,
        listing_type: p.listing_type,
        price: Number(p.price),
        security_deposit: Number(p.security_deposit || 0),
        area_sqft: p.area_sqft,
        bedrooms: p.bedrooms || 0,
        bathrooms: p.bathrooms || 0,
        address: p.address,
        city: p.city,
        locality: p.locality || '',
        state: p.state,
        pincode: p.pincode,
        amenities: p.amenities || [],
        status: p.status,
        expires_at: p.expires_at,
        image_url: primaryImg,
        owner_id: p.owner_id,
      }
    })

    const startTime = performance.now()
    const recommendations = rankRecommendations(
      formattedProperties,
      requirement,
      DEFAULT_MCDM_WEIGHTS
    )
    const executionTimeMs = Math.round((performance.now() - startTime) * 100) / 100

    return NextResponse.json({
      success: true,
      totalEvaluated: formattedProperties.length,
      totalMatches: recommendations.length,
      executionTimeMs,
      weightsUsed: DEFAULT_MCDM_WEIGHTS,
      recommendations,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Recommendation processing failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
