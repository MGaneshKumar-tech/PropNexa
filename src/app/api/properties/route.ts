import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { propertySchema } from '@/lib/validation/schemas.ts'
import { findPotentialDuplicates, PropertyListing } from '@/lib/algorithms/similarityDetection.ts'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)

    const city = searchParams.get('city')
    const locality = searchParams.get('locality')
    const search = searchParams.get('q')
    const listingType = searchParams.get('listing_type')
    const category = searchParams.get('category')
    const subCategory = searchParams.get('sub_category')
    const minPrice = searchParams.get('min_price')
    const maxPrice = searchParams.get('max_price')
    const bedrooms = searchParams.get('bedrooms')
    const minArea = searchParams.get('min_area')
    const sortBy = searchParams.get('sort_by') || 'newest'
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '12', 10)))
    const offset = (page - 1) * limit

    let query = supabase
      .from('properties')
      .select(`
        id,
        owner_id,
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
        is_featured,
        created_at,
        property_images (
          image_url,
          is_primary,
          display_order
        )
      `, { count: 'exact' })
      .eq('status', 'published')

    if (city) {
      query = query.ilike('city', `%${city.trim()}%`)
    }
    if (locality) {
      query = query.ilike('locality', `%${locality.trim()}%`)
    }
    if (search) {
      query = query.or(`title.ilike.%${search.trim()}%,description.ilike.%${search.trim()}%,address.ilike.%${search.trim()}%`)
    }
    if (listingType) {
      query = query.eq('listing_type', listingType.toLowerCase())
    }
    if (category) {
      query = query.eq('category', category.toLowerCase())
    }
    if (subCategory) {
      query = query.ilike('sub_category', `%${subCategory.trim()}%`)
    }
    if (minPrice) {
      query = query.gte('price', parseFloat(minPrice))
    }
    if (maxPrice) {
      query = query.lte('price', parseFloat(maxPrice))
    }
    if (bedrooms && parseInt(bedrooms, 10) > 0) {
      query = query.gte('bedrooms', parseInt(bedrooms, 10))
    }
    if (minArea) {
      query = query.gte('area_sqft', parseInt(minArea, 10))
    }

    if (sortBy === 'price_asc') {
      query = query.order('price', { ascending: true })
    } else if (sortBy === 'price_desc') {
      query = query.order('price', { ascending: false })
    } else {
      query = query.order('created_at', { ascending: false })
    }

    query = query.range(offset, offset + limit - 1)

    const { data: properties, count, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const formattedProperties = (properties || []).map((p: any) => {
      const primaryImg = p.property_images?.find((img: any) => img.is_primary)?.image_url ||
        p.property_images?.[0]?.image_url || ''

      return {
        ...p,
        image_url: primaryImg,
      }
    })

    return NextResponse.json({
      success: true,
      page,
      limit,
      totalCount: count || 0,
      totalPages: Math.ceil((count || 0) / limit),
      properties: formattedProperties,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Property search query failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(['owner', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const body = await request.json()

    const validation = propertySchema.safeParse(body)
    if (!validation.success) {
      return NextResponse.json({ error: 'Validation failed', details: validation.error.format() }, { status: 400 })
    }

    const propData = validation.data
    const ownerId = authResult.context.user.id

    // Check potential duplicate listings using Weighted Attribute Similarity
    const { data: existingListings } = await supabase
      .from('properties')
      .select('id, title, category, sub_category, listing_type, price, area_sqft, bedrooms, bathrooms, city, locality, amenities, status')
      .eq('status', 'published')
      .limit(50)

    const candidateListing: PropertyListing = {
      id: 'candidate-new',
      title: propData.title,
      category: propData.category,
      sub_category: propData.sub_category,
      listing_type: propData.listing_type,
      price: propData.price,
      area_sqft: propData.area_sqft,
      bedrooms: propData.bedrooms,
      bathrooms: propData.bathrooms,
      city: propData.city,
      locality: propData.locality,
      amenities: propData.amenities,
      status: 'draft',
    }

    const existingFormatted: PropertyListing[] = (existingListings || []).map((p: any) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      sub_category: p.sub_category,
      listing_type: p.listing_type,
      price: Number(p.price),
      area_sqft: p.area_sqft,
      bedrooms: p.bedrooms || 0,
      bathrooms: p.bathrooms || 0,
      city: p.city,
      locality: p.locality || '',
      amenities: p.amenities || [],
      status: p.status,
    }))

    const potentialDuplicates = findPotentialDuplicates(candidateListing, existingFormatted, 85)

    // Insert property
    const { data: newProperty, error: insertError } = await supabase
      .from('properties')
      .insert({
        owner_id: ownerId,
        title: propData.title,
        description: propData.description,
        category: propData.category,
        sub_category: propData.sub_category,
        listing_type: propData.listing_type,
        price: propData.price,
        security_deposit: propData.security_deposit,
        area_sqft: propData.area_sqft,
        bedrooms: propData.bedrooms,
        bathrooms: propData.bathrooms,
        address: propData.address,
        city: propData.city,
        locality: propData.locality || '',
        state: propData.state,
        pincode: propData.pincode,
        latitude: propData.latitude || null,
        longitude: propData.longitude || null,
        amenities: propData.amenities,
        status: authResult.context.profile.role === 'admin' ? propData.status : 'draft',
        verification_stage: authResult.context.profile.role === 'admin' ? 'approved' : 'identity_checked',
      })
      .select()
      .single()

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    // If duplicate was flagged, log to audit_logs for admin review
    if (potentialDuplicates.length > 0) {
      await supabase.from('audit_logs').insert({
        user_id: ownerId,
        action: 'DUPLICATE_LISTING_FLAGGED',
        entity_type: 'property',
        entity_id: newProperty.id,
        metadata: {
          potentialDuplicatesCount: potentialDuplicates.length,
          topMatchSimilarity: potentialDuplicates[0].overallSimilarity,
          matchedPropertyId: potentialDuplicates[0].propertyBId,
        },
      })
    }

    return NextResponse.json({
      success: true,
      property: newProperty,
      potentialDuplicatesFound: potentialDuplicates.length,
      duplicateWarning: potentialDuplicates.length > 0
        ? `Notice: This listing has high similarity (${potentialDuplicates[0].overallSimilarity}%) with existing property records.`
        : null,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Property creation failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authResult = await requireAuth(['owner', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const body = await request.json()
    const { id: propertyId, ...updates } = body

    if (!propertyId) {
      return NextResponse.json({ error: 'Property ID is required for updates' }, { status: 400 })
    }

    // Verify ownership
    const { data: existing, error: fetchErr } = await supabase
      .from('properties')
      .select('owner_id, status, verification_stage')
      .eq('id', propertyId)
      .single()

    if (fetchErr || !existing) {
      return NextResponse.json({ error: 'Property listing not found' }, { status: 404 })
    }

    const userId = authResult.context.user.id
    const userRole = authResult.context.profile.role

    if (existing.owner_id !== userId && userRole !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized: You can only edit your own listings' }, { status: 403 })
    }

    // Sanitize permitted update fields
    const safeUpdates: any = { updated_at: new Date().toISOString() }

    if (updates.title !== undefined) safeUpdates.title = String(updates.title).trim()
    if (updates.description !== undefined) safeUpdates.description = String(updates.description).trim()
    if (updates.price !== undefined) safeUpdates.price = Number(updates.price)
    if (updates.security_deposit !== undefined) safeUpdates.security_deposit = Number(updates.security_deposit)
    if (updates.area_sqft !== undefined) safeUpdates.area_sqft = Number(updates.area_sqft)
    if (updates.bedrooms !== undefined) safeUpdates.bedrooms = Number(updates.bedrooms)
    if (updates.bathrooms !== undefined) safeUpdates.bathrooms = Number(updates.bathrooms)
    if (updates.address !== undefined) safeUpdates.address = String(updates.address).trim()
    if (updates.city !== undefined) safeUpdates.city = String(updates.city).trim()
    if (updates.locality !== undefined) safeUpdates.locality = String(updates.locality).trim()
    if (updates.state !== undefined) safeUpdates.state = String(updates.state).trim()
    if (updates.pincode !== undefined) safeUpdates.pincode = String(updates.pincode).trim()
    if (updates.amenities !== undefined) safeUpdates.amenities = updates.amenities
    if (updates.category !== undefined) safeUpdates.category = updates.category
    if (updates.sub_category !== undefined) safeUpdates.sub_category = updates.sub_category
    if (updates.listing_type !== undefined) safeUpdates.listing_type = updates.listing_type
    if (updates.show_offers_and_interests !== undefined) {
      safeUpdates.show_offers_and_interests = Boolean(updates.show_offers_and_interests)
    }

    // Owner can pause or publish if already approved
    if (updates.status !== undefined) {
      if (userRole === 'admin' || (existing.verification_stage === 'approved' && ['published', 'paused'].includes(updates.status))) {
        safeUpdates.status = updates.status
      }
    }

    const { data: updatedProperty, error: updateErr } = await supabase
      .from('properties')
      .update(safeUpdates)
      .eq('id', propertyId)
      .select()
      .single()

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, property: updatedProperty })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Property update failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  return PATCH(request)
}
