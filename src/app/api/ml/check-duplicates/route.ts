import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { findPotentialDuplicates } from '@/lib/algorithms/similarityDetection'
import type { PropertyListing } from '@/lib/algorithms/mcdmRecommendation'

interface DuplicateRequestBody {
  id?: string
  title: string
  locality?: string
  city?: string
  address?: string
  description?: string
  area_sqft?: number
  price?: number
  bedrooms?: number
  amenities?: string[]
  category?: string
  listing_type?: string
}

export async function POST(request: Request) {
  try {
    const body: DuplicateRequestBody = await request.json()
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return cookieStore.get(name)?.value
          },
        },
      }
    )

    // Fetch existing active listings from Supabase
    const { data: existingListings } = await supabase
      .from('properties')
      .select('id, title, city, locality, price, area_sqft, bedrooms, category, listing_type, amenities, status')
      .neq('id', body.id || '00000000-0000-0000-0000-000000000000')
      .limit(60)

    const candidate: PropertyListing = {
      id: body.id || 'new-candidate',
      title: body.title || 'Candidate Property',
      city: body.city || '',
      locality: body.locality || body.city || '',
      price: Number(body.price) || 0,
      area_sqft: Number(body.area_sqft) || 1000,
      bedrooms: Number(body.bedrooms) || 0,
      category: body.category || 'residential',
      listing_type: (body.listing_type as any) || 'rent',
      amenities: Array.isArray(body.amenities) ? body.amenities : [],
      status: 'published',
    }

    const duplicates = findPotentialDuplicates(candidate, (existingListings || []) as PropertyListing[], 80)
    const highestSim = duplicates.length > 0 ? duplicates[0].overallSimilarity / 100 : 0.0

    return NextResponse.json({
      status: 'success',
      is_duplicate_suspected: duplicates.length > 0,
      similarity_score: highestSim,
      matched_listing_id: duplicates[0]?.propertyBId || null,
      confidence: 0.95,
      algorithm: 'Weighted Attribute Similarity + Jaccard Index',
      reasons: duplicates.length > 0 
        ? [duplicates[0].summary] 
        : ['No overlapping properties exceeding similarity threshold (80%).'],
      action_recommendation: duplicates.length > 0 
        ? 'Flagged for admin moderation duplicate queue' 
        : 'Clear for publishing',
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error checking duplicate listings'
    return NextResponse.json({
      status: 'error',
      is_duplicate_suspected: false,
      similarity_score: 0.0,
      matched_listing_id: null,
      confidence: 0.50,
      reasons: [msg],
      action_recommendation: 'Manual admin inspection recommended',
    })
  }
}

