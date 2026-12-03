import { NextRequest, NextResponse } from 'next/server'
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
      if (p.listing_type !== requirement.transaction_type) return false
      if (p.category !== requirement.category) return false
      if (!requirement.flexible_budget && p.price > requirement.max_budget) return false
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

    // Also compute tiered view + related alternatives across full catalog so UI always explains gaps cleanly
    const structuredExtracted = {
      rawQuery: normalizedReq.title,
      transaction_type: requirement.transaction_type,
      category: requirement.category,
      property_type: requirement.property_type || undefined,
      city: requirement.city || undefined,
      locality: requirement.locality || undefined,
      min_budget: requirement.min_budget || undefined,
      max_budget: requirement.max_budget,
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
    const msg = err instanceof Error ? err.message : 'Recommendation processing failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
