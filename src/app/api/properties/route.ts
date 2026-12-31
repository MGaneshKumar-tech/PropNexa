import { NextRequest, NextResponse } from 'next/server'
import { revalidateTag, unstable_cache } from 'next/cache'
import { createClient as createPublicSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { propertySchema } from '@/lib/validation/schemas.ts'
import { findPotentialDuplicates, PropertyListing } from '@/lib/algorithms/similarityDetection.ts'
import { extractStoragePathFromPublicUrl, isVideoUrl } from '@/lib/supabase/storage'
import { extractRequirementsFromQuery } from '@/lib/search/nlRequirementExtractor.ts'
import {
  getDbSubCategoryAliases,
  invalidatePublishedPropertiesCache,
  matchesRequestedCategoryAndType,
} from '@/lib/search/propertySearchService.ts'
import { buildSafeApiErrorPayload } from '@/lib/utils/supabaseError.ts'
import { dispatchSavedSearchAlertsForProperty } from '@/lib/alerts/savedSearchAlerts.ts'

interface PublicPropertySearchParams {
  city: string
  locality: string
  search: string
  listingType: string
  category: string
  subCategory: string
  minPrice: string
  maxPrice: string
  bedrooms: string
  bathrooms: string
  minArea: string
  amenitiesParam: string
  sortBy: string
  page: number
  limit: number
}

async function runPublishedPropertiesQuery(filters: PublicPropertySearchParams, expiresThresholdIso: string) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      'placeholder-key'

    const supabase = createPublicSupabaseClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const offset = (filters.page - 1) * filters.limit

    let query = supabase
      .from('properties')
      .select(`
        id,
        owner_id,
        title,
        category,
        sub_category,
        listing_type,
        price,
        security_deposit,
        area_sqft,
        bedrooms,
        bathrooms,
        city,
        state,
        locality,
        furnishing,
        parking,
        amenities,
        status,
        verification_stage,
        expires_at,
        is_featured,
        is_demo,
        show_offers_and_interests,
        created_at,
        property_images (
          image_url,
          is_primary,
          display_order
        )
      `, { count: 'exact' })
      .eq('status', 'published')
      .or(`expires_at.is.null,expires_at.gt.${expiresThresholdIso}`)

    const nlParsed = filters.search ? extractRequirementsFromQuery(filters.search) : null
    const hasStructuredNlSearch = Boolean(
      nlParsed &&
        (nlParsed.category ||
          nlParsed.property_type ||
          nlParsed.city ||
          nlParsed.state ||
          nlParsed.locality ||
          nlParsed.transaction_type ||
          nlParsed.max_budget !== undefined ||
          nlParsed.bedrooms)
    )

    // Normalize non-canonical category values passed directly via API (e.g., ?category=house)
    const rawCatLower = filters.category && filters.category !== 'all' ? filters.category.toLowerCase() : ''
    const canonicalCatSet = new Set(['residential', 'commercial', 'land', 'other'])
    const catExtracted =
      rawCatLower && !canonicalCatSet.has(rawCatLower) ? extractRequirementsFromQuery(rawCatLower) : null

    const effectiveCity = filters.city || nlParsed?.city || ''
    const effectiveState = nlParsed?.state || ''
    const effectiveLocality = filters.locality || nlParsed?.locality || ''
    const effectiveListingType =
      filters.listingType && filters.listingType !== 'all'
        ? filters.listingType.toLowerCase()
        : nlParsed?.transaction_type || ''
    const explicitCategory = catExtracted
      ? catExtracted.category || ''
      : canonicalCatSet.has(rawCatLower)
      ? rawCatLower
      : ''
    const effectiveCategory =
      explicitCategory ||
      (nlParsed?.property_type?.toLowerCase() === 'warehouse' ? '' : nlParsed?.category || '')

    const nlSubCategoryValidForExplicitCat = Boolean(
      nlParsed?.property_type &&
        (!explicitCategory ||
          matchesRequestedCategoryAndType(explicitCategory, nlParsed.property_type, explicitCategory)
            .categoryMatch)
    )
    const effectiveSubCategory =
      filters.subCategory ||
      catExtracted?.property_type ||
      (nlSubCategoryValidForExplicitCat ? nlParsed?.property_type || '' : '')

    const effectiveMinPrice = filters.minPrice || (nlParsed?.min_budget ? String(nlParsed.min_budget) : '')
    const effectiveMaxPrice = filters.maxPrice || (nlParsed?.max_budget ? String(nlParsed.max_budget) : '')
    const effectiveBedrooms = filters.bedrooms || (nlParsed?.bedrooms ? String(nlParsed.bedrooms) : '')

    if (effectiveCity) {
      query = query.ilike('city', `%${effectiveCity}%`)
    }
    if (effectiveState && !effectiveCity) {
      query = query.ilike('state', `%${effectiveState}%`)
    }
    if (effectiveLocality) {
      query = query.ilike('locality', `%${effectiveLocality}%`)
    }
    if (filters.search && !hasStructuredNlSearch) {
      const s = filters.search
      query = query.or(`title.ilike.%${s}%,city.ilike.%${s}%,locality.ilike.%${s}%,sub_category.ilike.%${s}%`)
    }
    if (effectiveListingType) {
      query = query.eq('listing_type', effectiveListingType)
    }
    if (effectiveCategory) {
      query = query.eq('category', effectiveCategory)
    }
    if (effectiveSubCategory) {
      const aliases = getDbSubCategoryAliases(effectiveSubCategory, effectiveCategory)
      if (aliases.length > 0) {
        query = query.in('sub_category', aliases)
      } else {
        query = query.ilike('sub_category', `%${effectiveSubCategory}%`)
      }
    }
    if (effectiveMinPrice) {
      query = query.gte('price', parseFloat(effectiveMinPrice))
    }
    if (effectiveMaxPrice) {
      query = query.lte('price', parseFloat(effectiveMaxPrice))
    }
    if (effectiveBedrooms && parseInt(effectiveBedrooms, 10) > 0) {
      query = query.gte('bedrooms', parseInt(effectiveBedrooms, 10))
    }
    if (filters.bathrooms && parseInt(filters.bathrooms, 10) > 0) {
      query = query.gte('bathrooms', parseInt(filters.bathrooms, 10))
    }
    if (filters.minArea) {
      query = query.gte('area_sqft', parseInt(filters.minArea, 10))
    }
    if (filters.amenitiesParam) {
      const requestedAmenities = filters.amenitiesParam.split(',').map((a) => a.trim()).filter(Boolean)
      if (requestedAmenities.length > 0) {
        query = query.contains('amenities', JSON.stringify(requestedAmenities))
      }
    }

    if (filters.sortBy === 'price_asc') {
      query = query.order('price', { ascending: true }).order('id', { ascending: true })
    } else if (filters.sortBy === 'price_desc') {
      query = query.order('price', { ascending: false }).order('id', { ascending: true })
    } else {
      query = query.order('created_at', { ascending: false }).order('id', { ascending: true })
    }

    query = query.range(offset, offset + filters.limit - 1)

    const { data: properties, count, error } = await query
    if (error) {
      throw new Error(error.message)
    }

    const formattedProperties = (properties || [])
      .filter((p: any) => {
        if (effectiveListingType && String(p.listing_type || '').toLowerCase() !== effectiveListingType) {
          return false
        }
        if (effectiveCategory || effectiveSubCategory) {
          const check = matchesRequestedCategoryAndType(
            p.category,
            p.sub_category,
            effectiveCategory || undefined,
            effectiveSubCategory || undefined
          )
          if (!check.categoryMatch || (effectiveSubCategory && !check.typeExact)) return false
        }
        return true
      })
      .map((p: any) => {
        const mediaRows = Array.isArray(p.property_images) ? p.property_images : []
        const photoRows = mediaRows
          .filter((img: any) => img?.image_url && !isVideoUrl(img.image_url))
          .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0))
        const primaryImg =
          photoRows.find((img: any) => img.is_primary)?.image_url ||
          photoRows[0]?.image_url ||
          ''

        return {
          ...p,
          area_sqft: p.area_sqft && p.area_sqft > 0 ? p.area_sqft : null,
          bedrooms: typeof p.bedrooms === 'number' && p.bedrooms > 0 ? p.bedrooms : null,
          bathrooms: typeof p.bathrooms === 'number' && p.bathrooms > 0 ? p.bathrooms : null,
          image_url: primaryImg,
        }
      })

    return {
      totalCount: count ?? formattedProperties.length,
      totalPages: Math.ceil((count ?? formattedProperties.length) / filters.limit),
      properties: formattedProperties,
    }
}

const getCachedPublishedProperties = unstable_cache(
  async (filters: PublicPropertySearchParams, expiresBucketIso: string) =>
    runPublishedPropertiesQuery(filters, expiresBucketIso),
  ['published-properties-search'],
  {
    tags: ['published-properties'],
    revalidate: 20,
  }
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)

    const filters: PublicPropertySearchParams = {
      city: (searchParams.get('city') || '').trim(),
      locality: (searchParams.get('locality') || '').trim(),
      search: (searchParams.get('q') || '').trim(),
      listingType: (searchParams.get('listing_type') || '').trim(),
      category: (searchParams.get('category') || '').trim(),
      subCategory: (searchParams.get('sub_category') || '').trim(),
      minPrice: (searchParams.get('min_price') || '').trim(),
      maxPrice: (searchParams.get('max_price') || '').trim(),
      bedrooms: (searchParams.get('bedrooms') || '').trim(),
      bathrooms: (searchParams.get('bathrooms') || '').trim(),
      minArea: (searchParams.get('min_area') || '').trim(),
      amenitiesParam: (searchParams.get('amenities') || '').trim(),
      sortBy: searchParams.get('sort_by') || 'newest',
      page: Math.max(1, parseInt(searchParams.get('page') || '1', 10)),
      limit: Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '12', 10))),
    }

    const bucketMs = Math.floor(Date.now() / 60000) * 60000
    const expiresBucketIso = new Date(bucketMs).toISOString()
    const result = await getCachedPublishedProperties(filters, expiresBucketIso)

    return NextResponse.json(
      {
        success: true,
        page: filters.page,
        limit: filters.limit,
        totalCount: result.totalCount,
        totalPages: result.totalPages,
        properties: result.properties,
      },
      {
        headers: {
          'Cache-Control': 'private, no-cache, no-store, must-revalidate',
        },
      }
    )
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Property search query failed')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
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
      area_sqft: propData.area_sqft ?? 0,
      bedrooms: propData.bedrooms ?? 0,
      bathrooms: propData.bathrooms ?? 0,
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
      area_sqft: p.area_sqft ?? 0,
      bedrooms: p.bedrooms ?? 0,
      bathrooms: p.bathrooms ?? 0,
      city: p.city,
      locality: p.locality || '',
      amenities: p.amenities || [],
      status: p.status,
    }))

    const potentialDuplicates = findPotentialDuplicates(candidateListing, existingFormatted, 85)

    // Owners may save draft, submit under_review, or publish directly (without fake admin verification_stage='approved')
    const userRole = authResult.context.profile.role
    const requestedOwnerStatus = ['draft', 'under_review', 'published'].includes(propData.status)
      ? propData.status
      : 'draft'
    const assignedStatus = userRole === 'admin' ? propData.status : requestedOwnerStatus
    const assignedStage =
      userRole === 'admin'
        ? 'approved'
        : propData.verification_stage === 'evidence_submitted'
        ? 'evidence_submitted'
        : 'identity_checked'

    const baseInsertPayload: Record<string, unknown> = {
      owner_id: ownerId,
      title: propData.title,
      description: propData.description,
      category: propData.category,
      sub_category: propData.sub_category,
      listing_type: propData.listing_type,
      price: propData.price,
      security_deposit: propData.security_deposit ?? 0,
      area_sqft: propData.area_sqft ?? null,
      bedrooms: propData.bedrooms ?? null,
      bathrooms: propData.bathrooms ?? null,
      address: propData.address,
      city: propData.city,
      locality: propData.locality || '',
      state: propData.state,
      pincode: propData.pincode,
      latitude: propData.latitude || null,
      longitude: propData.longitude || null,
      amenities: propData.amenities,
      status: assignedStatus,
      verification_stage: assignedStage,
    }

    const extendedOptionalFields: Record<string, unknown> = {
      carpet_area: propData.carpet_area ?? null,
      floor_number: propData.floor_number ?? null,
      total_floors: propData.total_floors ?? null,
      furnishing: propData.furnishing ?? null,
      balconies: propData.balconies ?? null,
      parking: propData.parking || null,
      building_age: propData.building_age || null,
      landmark: propData.landmark || null,
      monthly_maintenance: propData.monthly_maintenance ?? null,
      is_negotiable: Boolean(propData.is_negotiable),
      lease_duration: propData.lease_duration || null,
    }

    let insertPayload: Record<string, unknown> = { ...baseInsertPayload, ...extendedOptionalFields }
    let { data: newProperty, error: insertError } = await supabase
      .from('properties')
      .insert(insertPayload)
      .select()
      .single()

    // Graceful compatibility if Migration 08 optional columns / nullable area_sqft are not yet applied in Postgres
    if (insertError) {
      const msg = insertError.message || ''
      const missingExtendedCol =
        insertError.code === 'PGRST204' ||
        /Could not find the .* column|column .* of relation "properties" does not exist/i.test(msg)
      if (missingExtendedCol) {
        insertPayload = { ...baseInsertPayload }
        ;({ data: newProperty, error: insertError } = await supabase
          .from('properties')
          .insert(insertPayload)
          .select()
          .single())
      }
      if (
        insertError &&
        /null value in column "area_sqft".*violates not-null constraint/i.test(insertError.message || '')
      ) {
        insertPayload = { ...insertPayload, area_sqft: 0 }
        ;({ data: newProperty, error: insertError } = await supabase
          .from('properties')
          .insert(insertPayload)
          .select()
          .single())
      }
    }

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

    invalidatePublishedPropertiesCache()
    revalidateTag('published-properties', 'max')

    if (newProperty.status === 'published') {
      await dispatchSavedSearchAlertsForProperty(newProperty as any, 'new_match').catch(() => {})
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
    const { id, property_id, ...updates } = body
    const propertyId = id || property_id

    if (!propertyId) {
      return NextResponse.json({ error: 'Property ID is required for updates' }, { status: 400 })
    }

    // Verify ownership
    const { data: existing, error: fetchErr } = await supabase
      .from('properties')
      .select('owner_id, status, verification_stage, price')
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
    const safeUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() }

    if (updates.title !== undefined) safeUpdates.title = String(updates.title).trim()
    if (updates.description !== undefined) safeUpdates.description = String(updates.description).trim()
    if (updates.price !== undefined) safeUpdates.price = Number(updates.price)
    if (updates.security_deposit !== undefined) {
      safeUpdates.security_deposit = updates.security_deposit === null ? 0 : Number(updates.security_deposit)
    }
    if (updates.area_sqft !== undefined) {
      safeUpdates.area_sqft = updates.area_sqft === null ? null : Number(updates.area_sqft)
    }
    if (updates.bedrooms !== undefined) {
      safeUpdates.bedrooms = updates.bedrooms === null ? null : Number(updates.bedrooms)
    }
    if (updates.bathrooms !== undefined) {
      safeUpdates.bathrooms = updates.bathrooms === null ? null : Number(updates.bathrooms)
    }
    if (updates.carpet_area !== undefined) {
      safeUpdates.carpet_area = updates.carpet_area === null ? null : Number(updates.carpet_area)
    }
    if (updates.floor_number !== undefined) {
      safeUpdates.floor_number = updates.floor_number === null ? null : Number(updates.floor_number)
    }
    if (updates.total_floors !== undefined) {
      safeUpdates.total_floors = updates.total_floors === null ? null : Number(updates.total_floors)
    }
    if (updates.balconies !== undefined) {
      safeUpdates.balconies = updates.balconies === null ? null : Number(updates.balconies)
    }
    if (updates.furnishing !== undefined) safeUpdates.furnishing = updates.furnishing || null
    if (updates.parking !== undefined) safeUpdates.parking = updates.parking || null
    if (updates.building_age !== undefined) safeUpdates.building_age = updates.building_age || null
    if (updates.landmark !== undefined) safeUpdates.landmark = updates.landmark || null
    if (updates.monthly_maintenance !== undefined) {
      safeUpdates.monthly_maintenance =
        updates.monthly_maintenance === null ? null : Number(updates.monthly_maintenance)
    }
    if (updates.is_negotiable !== undefined) safeUpdates.is_negotiable = Boolean(updates.is_negotiable)
    if (updates.lease_duration !== undefined) safeUpdates.lease_duration = updates.lease_duration || null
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

    // Owners can save draft, publish (if not rejected/archived), pause, or mark closed; Admins can transition any status
    if (updates.status !== undefined) {
      if (userRole === 'admin') {
        safeUpdates.status = updates.status
      } else if (
        !['rejected', 'archived'].includes(existing.status) &&
        ['published', 'paused', 'draft', 'under_review', 'sold', 'rented', 'leased'].includes(updates.status)
      ) {
        safeUpdates.status = updates.status
      }
    }

    const EXTENDED_KEYS = [
      'carpet_area',
      'floor_number',
      'total_floors',
      'balconies',
      'furnishing',
      'parking',
      'building_age',
      'landmark',
      'monthly_maintenance',
      'is_negotiable',
      'lease_duration',
    ]

    let { data: updatedProperty, error: updateErr } = await supabase
      .from('properties')
      .update(safeUpdates)
      .eq('id', propertyId)
      .select()
      .single()

    if (updateErr) {
      const msg = updateErr.message || ''
      if (
        updateErr.code === 'PGRST204' ||
        /Could not find the .* column|column .* of relation "properties" does not exist/i.test(msg)
      ) {
        const coreUpdates = { ...safeUpdates }
        for (const k of EXTENDED_KEYS) delete coreUpdates[k]
        ;({ data: updatedProperty, error: updateErr } = await supabase
          .from('properties')
          .update(coreUpdates)
          .eq('id', propertyId)
          .select()
          .single())
      }
      if (
        updateErr &&
        /null value in column "area_sqft".*violates not-null constraint/i.test(updateErr.message || '')
      ) {
        const fallbackUpdates: Record<string, unknown> = { ...safeUpdates, area_sqft: 0 }
        for (const k of EXTENDED_KEYS) {
          if (k in fallbackUpdates && updateErr.message?.includes(k)) delete fallbackUpdates[k]
        }
        ;({ data: updatedProperty, error: updateErr } = await supabase
          .from('properties')
          .update(fallbackUpdates)
          .eq('id', propertyId)
          .select()
          .single())
      }
    }

    if (updateErr) {
      const msg = updateErr.message || ''
      if (
        /Listings must be approved by an administrator before publication|Only system administrators can approve properties/i.test(
          msg
        )
      ) {
        return NextResponse.json(
          {
            error:
              'Database trigger blocked this update because supabase/migrations/08_optional_fields_and_media.sql has not been run in your Supabase SQL Editor yet. Apply Migration 08 (or update status as admin) to allow owner edits and draft-to-publish transitions.',
          },
          { status: 409 }
        )
      }
      return NextResponse.json({ error: msg }, { status: 500 })
    }

    invalidatePublishedPropertiesCache()
    revalidateTag('published-properties', 'max')

    if (updatedProperty.status === 'published') {
      const becamePublished = existing.status !== 'published'
      const priceChanged =
        existing.status === 'published' &&
        Number(existing.price) !== Number(updatedProperty.price)
      if (becamePublished) {
        await dispatchSavedSearchAlertsForProperty(updatedProperty as any, 'new_match').catch(() => {})
      } else if (priceChanged) {
        await dispatchSavedSearchAlertsForProperty(updatedProperty as any, 'price_update').catch(() => {})
      }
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

export async function DELETE(request: NextRequest) {
  try {
    const authResult = await requireAuth(['owner', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    let propertyId = searchParams.get('id') || searchParams.get('property_id')

    if (!propertyId) {
      const body = await request.json().catch(() => ({}))
      propertyId = body.id || body.property_id || null
    }

    if (!propertyId) {
      return NextResponse.json({ error: 'Property ID is required for deletion' }, { status: 400 })
    }

    const { data: existing, error: fetchErr } = await supabase
      .from('properties')
      .select('id, owner_id, title')
      .eq('id', propertyId)
      .single()

    if (fetchErr || !existing) {
      return NextResponse.json({ error: 'Property listing not found' }, { status: 404 })
    }

    const userId = authResult.context.user.id
    const userRole = authResult.context.profile.role

    if (existing.owner_id !== userId && userRole !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized: You can only delete your own listings' }, { status: 403 })
    }

    // Fetch attached media/document paths before deleting DB rows
    const [{ data: mediaRows }, { data: docRows }] = await Promise.all([
      supabase.from('property_images').select('image_url').eq('property_id', propertyId),
      supabase.from('property_documents').select('document_url').eq('property_id', propertyId),
    ])

    const { error: deleteErr } = await supabase
      .from('properties')
      .delete()
      .eq('id', propertyId)

    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 500 })
    }

    const mediaPaths = (mediaRows || [])
      .map((m: { image_url?: string }) =>
        m.image_url ? extractStoragePathFromPublicUrl(m.image_url, 'property-images') : null
      )
      .filter((p): p is string => Boolean(p))
    const docPaths = (docRows || [])
      .map((d: { document_url?: string }) => d.document_url)
      .filter((p): p is string => Boolean(p && !p.startsWith('http')))

    await Promise.allSettled([
      mediaPaths.length > 0 ? supabase.storage.from('property-images').remove(mediaPaths) : Promise.resolve(),
      docPaths.length > 0 ? supabase.storage.from('ownership-documents').remove(docPaths) : Promise.resolve(),
    ])

    await supabase.from('audit_logs').insert({
      user_id: userId,
      action: 'PROPERTY_DELETED',
      entity_type: 'property',
      entity_id: propertyId,
      metadata: { title: existing.title, deleted_by_role: userRole },
    })

    invalidatePublishedPropertiesCache()
    revalidateTag('published-properties', 'max')

    return NextResponse.json({ success: true, deletedId: propertyId, message: 'Property listing deleted successfully.' })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Property deletion failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
