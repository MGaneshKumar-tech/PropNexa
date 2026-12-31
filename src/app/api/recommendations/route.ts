import { NextRequest, NextResponse } from 'next/server'
import { buildSafeApiErrorPayload } from '@/lib/utils/supabaseError.ts'
import {
  rankRecommendations,
  CustomerRequirement,
  PropertyListing,
  DEFAULT_MCDM_WEIGHTS,
} from '@/lib/algorithms/mcdmRecommendation.ts'
import { propertyRequirementSchema } from '@/lib/validation/schemas.ts'
import { extractRequirementsFromQuery } from '@/lib/search/nlRequirementExtractor.ts'
import {
  fetchAllEligiblePublishedProperties,
  evaluateAndClassifyMatches,
  matchesRequestedCategoryAndType,
} from '@/lib/search/propertySearchService.ts'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const rawReq = body && typeof body === 'object' && body.requirements ? body.requirements : body || {}
    const naturalQuery = typeof rawReq.natural_query === 'string' ? rawReq.natural_query.trim() : ''

    const startTime = performance.now()
    const allPublished = await fetchAllEligiblePublishedProperties(500)

    // Mode 1: Dynamic Natural-Language Requirement Extraction + Tiered Matching
    if (naturalQuery) {
      const extracted = extractRequirementsFromQuery(naturalQuery)
      const tiered = evaluateAndClassifyMatches(allPublished, extracted)
      const executionTimeMs = Math.round((performance.now() - startTime) * 100) / 100

      const primaryMatches = [...tiered.exactMatches, ...tiered.strongMatches]
      return NextResponse.json({
        success: true,
        mode: 'natural_language',
        extractedRequirements: extracted,
        hasExactMatch: tiered.hasExactMatch,
        noExactMatchMessage: tiered.noExactMatchMessage,
        exactMatches: tiered.exactMatches,
        strongMatches: tiered.strongMatches,
        relatedAlternatives: tiered.relatedAlternatives,
        totalEvaluated: tiered.totalEvaluated,
        totalMatches: primaryMatches.length,
        executionTimeMs,
        weightsUsed: DEFAULT_MCDM_WEIGHTS,
        recommendations: primaryMatches,
      })
    }

    // Mode 2: Structured Wizard / Saved Requirement MCDM Ranking
    const rawTx = String(rawReq.transaction_type || '').trim().toLowerCase()
    const hasExplicitTx = rawTx === 'buy' || rawTx === 'sale' || rawTx === 'rent' || rawTx === 'lease'
    const normalizedTxType: 'sale' | 'rent' | 'lease' | '' =
      rawTx === 'buy' ? 'sale' : hasExplicitTx ? (rawTx as 'sale' | 'rent' | 'lease') : ''

    const rawCat = String(rawReq.category || '').trim().toLowerCase()
    const hasExplicitCategory =
      rawCat === 'residential' || rawCat === 'commercial' || rawCat === 'land' || rawCat === 'other'
    const normalizedCategory = hasExplicitCategory ? rawCat : ''

    const hasExplicitCity = Boolean(typeof rawReq.city === 'string' && rawReq.city.trim())
    const hasExplicitBudget = Number(rawReq.max_budget) > 0

    const normalizedReq = {
      title:
        rawReq.title ||
        `Looking for ${rawReq.property_type || normalizedCategory || 'property'}${hasExplicitCity ? ` in ${rawReq.city.trim()}` : ''}`,
      transaction_type: normalizedTxType || 'rent',
      category: normalizedCategory || 'residential',
      property_type: rawReq.property_type || '',
      city: hasExplicitCity ? rawReq.city.trim() : 'All Cities',
      locality: (rawReq.locality || '').trim(),
      min_budget: Math.max(0, Number(rawReq.min_budget) || 0),
      max_budget: hasExplicitBudget ? Number(rawReq.max_budget) : 1000000000,
      flexible_budget: hasExplicitBudget ? Boolean(rawReq.flexible_budget) : true,
      bedrooms: Math.max(0, Number(rawReq.bedrooms) || 0),
      bathrooms: Math.max(0, Number(rawReq.bathrooms) || 0),
      min_area_sqft: Math.max(0, Number(rawReq.min_area_sqft) || 0),
      amenities: Array.isArray(rawReq.amenities) ? rawReq.amenities : [],
      is_active: rawReq.is_active !== undefined ? Boolean(rawReq.is_active) : true,
    }

    const validation = propertyRequirementSchema.safeParse(normalizedReq)
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid requirement payload', details: validation.error.format() },
        { status: 400 }
      )
    }

    const requirement: CustomerRequirement = {
      ...validation.data,
      mandatory_flags:
        rawReq.mandatory_flags && typeof rawReq.mandatory_flags === 'object'
          ? {
              location: Boolean(rawReq.mandatory_flags.location),
              budget: Boolean(rawReq.mandatory_flags.budget),
              bedrooms: Boolean(rawReq.mandatory_flags.bedrooms),
              property_type: Boolean(rawReq.mandatory_flags.property_type),
              amenities: Boolean(rawReq.mandatory_flags.amenities),
            }
          : undefined,
    }

    const filteredCandidates = allPublished.filter((p) => {
      if (normalizedTxType && p.listing_type !== normalizedTxType) return false
      if (normalizedCategory || requirement.property_type) {
        const enforceSubtype = requirement.mandatory_flags?.property_type !== false
        const { categoryMatch, typeExact } = matchesRequestedCategoryAndType(
          p.category,
          p.sub_category,
          normalizedCategory || undefined,
          enforceSubtype ? requirement.property_type : undefined
        )
        if (!categoryMatch) return false
        if (enforceSubtype && requirement.property_type && !typeExact) return false
      }
      if (hasExplicitCity && requirement.mandatory_flags?.location) {
        const pc = p.city.toLowerCase()
        const rc = requirement.city.toLowerCase()
        if (!pc.includes(rc) && !rc.includes(pc)) return false
      }
      if (hasExplicitBudget && !requirement.flexible_budget && p.price > requirement.max_budget) return false
      return true
    })

    const formattedProperties: PropertyListing[] = filteredCandidates.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      category: p.category,
      sub_category: p.sub_category,
      listing_type: p.listing_type,
      price: p.price,
      security_deposit: p.security_deposit,
      area_sqft: p.area_sqft,
      bedrooms: p.bedrooms,
      bathrooms: p.bathrooms,
      address: p.address,
      city: p.city,
      locality: p.locality,
      state: p.state,
      pincode: p.pincode,
      amenities: p.amenities,
      status: p.status,
      expires_at: p.expires_at,
      image_url: p.image_url,
      owner_id: p.owner_id,
    }))

    const recommendations = rankRecommendations(
      formattedProperties,
      requirement,
      DEFAULT_MCDM_WEIGHTS
    )

    // Compute tiered view + related alternatives across full catalog strictly matching requested filters
    const structuredExtracted = {
      rawQuery: normalizedReq.title,
      transaction_type: normalizedTxType || undefined,
      category: (normalizedCategory || undefined) as 'residential' | 'commercial' | 'land' | 'other' | undefined,
      property_type: requirement.property_type || undefined,
      city: hasExplicitCity ? requirement.city : undefined,
      locality: requirement.locality || undefined,
      min_budget: requirement.min_budget || undefined,
      max_budget: hasExplicitBudget ? requirement.max_budget : undefined,
      bedrooms: requirement.bedrooms && requirement.bedrooms > 0 ? requirement.bedrooms : undefined,
      bathrooms: requirement.bathrooms && requirement.bathrooms > 0 ? requirement.bathrooms : undefined,
      min_area_sqft: requirement.min_area_sqft && requirement.min_area_sqft > 0 ? requirement.min_area_sqft : undefined,
      amenities: requirement.amenities || [],
      keywords: [],
      missingHints: [],
    }
    const tiered = evaluateAndClassifyMatches(allPublished, structuredExtracted)
    const executionTimeMs = Math.round((performance.now() - startTime) * 100) / 100

    return NextResponse.json({
      success: true,
      mode: 'structured',
      extractedRequirements: structuredExtracted,
      hasExactMatch: recommendations.length > 0 && tiered.hasExactMatch,
      noExactMatchMessage:
        recommendations.length === 0 ? tiered.noExactMatchMessage : null,
      exactMatches: tiered.exactMatches,
      strongMatches: tiered.strongMatches,
      relatedAlternatives: tiered.relatedAlternatives,
      totalEvaluated: formattedProperties.length,
      totalMatches: recommendations.length,
      executionTimeMs,
      weightsUsed: DEFAULT_MCDM_WEIGHTS,
      recommendations,
    })
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Recommendation processing failed')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
  }
}
