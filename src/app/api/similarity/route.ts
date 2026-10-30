import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  findPotentialDuplicates,
  compareProperties,
  PropertyListing,
} from '@/lib/algorithms/similarityDetection.ts'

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
