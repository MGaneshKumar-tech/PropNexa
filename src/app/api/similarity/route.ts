import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  findPotentialDuplicates,
  compareProperties,
  PropertyListing,
} from '@/lib/algorithms/similarityDetection.ts'
import { isVideoUrl } from '@/lib/supabase/storage'
import { matchesRequestedCategoryAndType } from '@/lib/search/propertySearchService.ts'
import { buildSafeApiErrorPayload } from '@/lib/utils/supabaseError.ts'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const propertyId = searchParams.get('property_id')

    if (!propertyId) {
      return NextResponse.json({ error: 'property_id query parameter is required' }, { status: 400 })
    }

    // 1. Fetch target property
    const { data: targetProp, error: targetErr } = await supabase
      .from('properties')
      .select('*, property_images(image_url, is_primary)')
      .eq('id', propertyId)
      .maybeSingle()

    if (targetErr || !targetProp) {
      return NextResponse.json({ error: 'Target property not found' }, { status: 404 })
    }

    // 2. Fetch compatible published properties matching exact transaction type and category/subtype
    const { data: candidates, error: candErr } = await supabase
      .from('properties')
      .select('*, property_images(image_url, is_primary)')
      .eq('status', 'published')
      .eq('listing_type', targetProp.listing_type)
      .neq('id', propertyId)
      .order('created_at', { ascending: false })
      .limit(250)

    if (candErr) {
      return NextResponse.json({ error: candErr.message }, { status: 500 })
    }

    const propA: PropertyListing = {
      id: targetProp.id,
      title: targetProp.title,
      category: targetProp.category,
      sub_category: targetProp.sub_category,
      listing_type: targetProp.listing_type,
      price: Number(targetProp.price),
      area_sqft: targetProp.area_sqft != null && Number(targetProp.area_sqft) > 0 ? Number(targetProp.area_sqft) : null,
      bedrooms: targetProp.bedrooms != null ? Number(targetProp.bedrooms) : null,
      bathrooms: targetProp.bathrooms != null ? Number(targetProp.bathrooms) : null,
      city: targetProp.city,
      locality: targetProp.locality || '',
      amenities: targetProp.amenities || [],
      status: targetProp.status,
    }

    const compatibleCandidates = (candidates || []).filter((cand: any) => {
      if (String(cand.listing_type || '').toLowerCase() !== String(targetProp.listing_type || '').toLowerCase()) {
        return false
      }
      const match = matchesRequestedCategoryAndType(
        cand.category,
        cand.sub_category,
        targetProp.category,
        targetProp.sub_category || undefined
      )
      return match.categoryMatch && match.typeExact
    })

    const scored = compatibleCandidates.map((cand: any) => {
      const propB: PropertyListing = {
        id: cand.id,
        title: cand.title,
        category: cand.category,
        sub_category: cand.sub_category,
        listing_type: cand.listing_type,
        price: Number(cand.price),
        area_sqft: cand.area_sqft != null && Number(cand.area_sqft) > 0 ? Number(cand.area_sqft) : null,
        bedrooms: cand.bedrooms != null ? Number(cand.bedrooms) : null,
        bathrooms: cand.bathrooms != null ? Number(cand.bathrooms) : null,
        city: cand.city,
        locality: cand.locality || '',
        amenities: cand.amenities || [],
        status: cand.status,
      }

      const comparison = compareProperties(propA, propB)
      const imgList = (cand.property_images as Array<{ image_url: string; is_primary?: boolean }>) || []
      const primaryImg =
        imgList.find((img) => img.is_primary && !isVideoUrl(img.image_url))?.image_url ||
        imgList.find((img) => !isVideoUrl(img.image_url))?.image_url ||
        ''

      return {
        id: cand.id,
        title: cand.title,
        price: Number(cand.price),
        city: cand.city,
        locality: cand.locality,
        listing_type: cand.listing_type,
        category: cand.category,
        sub_category: cand.sub_category,
        bedrooms: cand.bedrooms,
        bathrooms: cand.bathrooms,
        area_sqft: cand.area_sqft,
        image_url: primaryImg,
        similarityScore: comparison.overallSimilarity,
        jaccardAmenityScore: Math.round(comparison.jaccardAmenityScore * 100),
        attributeScores: comparison.attributeScores,
        summary: comparison.summary,
      }
    })

    scored.sort((a, b) => b.similarityScore - a.similarityScore)
    const topSimilar = scored.slice(0, 4)

    return NextResponse.json({ success: true, similarProperties: topSimilar })
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Failed to retrieve similar properties')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const { candidateProperty, comparePropertyId } = body

    if (!candidateProperty) {
      return NextResponse.json({ error: 'candidateProperty payload is required' }, { status: 400 })
    }

    // Direct comparison between two specific properties
    if (comparePropertyId) {
      const { data: targetProp, error: targetError } = await supabase
        .from('properties')
        .select('*')
        .eq('id', comparePropertyId)
        .single()

      if (targetError || !targetProp) {
        return NextResponse.json({ error: 'Comparison target property not found' }, { status: 404 })
      }

      const propB: PropertyListing = {
        id: targetProp.id,
        title: targetProp.title,
        category: targetProp.category,
        sub_category: targetProp.sub_category,
        listing_type: targetProp.listing_type,
        price: Number(targetProp.price),
        area_sqft: targetProp.area_sqft,
        bedrooms: targetProp.bedrooms || 0,
        bathrooms: targetProp.bathrooms || 0,
        city: targetProp.city,
        locality: targetProp.locality || '',
        amenities: targetProp.amenities || [],
        status: targetProp.status,
      }

      const comparison = compareProperties(candidateProperty, propB)
      return NextResponse.json({ success: true, comparison })
    }

    // Compare candidate property against existing listings to detect potential duplicates
    const { data: existingListings, error: fetchError } = await supabase
      .from('properties')
      .select('id, title, category, sub_category, listing_type, price, area_sqft, bedrooms, bathrooms, city, locality, amenities, status')
      .eq('status', 'published')
      .limit(100)

    if (fetchError) {
      return NextResponse.json({ error: 'Failed to fetch existing listings', details: fetchError.message }, { status: 500 })
    }

    const formattedExisting: PropertyListing[] = (existingListings || []).map((p: any) => ({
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

    const potentialDuplicates = findPotentialDuplicates(candidateProperty, formattedExisting, 85)

    return NextResponse.json({
      success: true,
      totalEvaluated: formattedExisting.length,
      potentialDuplicatesFound: potentialDuplicates.length,
      isFlaggedAsDuplicate: potentialDuplicates.length > 0,
      potentialDuplicates,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Similarity check failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
