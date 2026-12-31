import {
  DEFAULT_MCDM_WEIGHTS,
  evaluatePropertyMatch,
  scoreAmenities,
  scoreBedrooms,
  scoreBudget,
  scoreLocation,
  scorePropertyType,
  type CustomerRequirement,
  type PropertyListing,
} from './mcdmRecommendation.ts'
import { extractRequirementsFromQuery } from '../search/nlRequirementExtractor.ts'
import { matchesRequestedCategoryAndType } from '../search/propertySearchService.ts'

export interface MatchSearchPreferences {
  q?: string
  category?: string
  sub_category?: string
  listing_type?: string
  city?: string
  state?: string
  locality?: string
  min_price?: number
  max_price?: number
  flexible_budget?: boolean
  bedrooms?: number
  amenities?: string[]
}

export interface CriterionContribution {
  key: 'location' | 'budget' | 'propertyType' | 'bedrooms' | 'amenities'
  label: string
  earnedPoints: number
  maxPoints: number
  weightPercent: number
  percentScore: number
  status: 'matched' | 'partial' | 'unmatched' | 'not_specified'
  detail: string
}

export interface ExplainableMatchResult {
  hasMeaningfulPreferences: boolean
  isStrictFilterMatch: boolean
  score: number
  criteriaScores: {
    location: number
    budget: number
    propertyType: number
    bedrooms: number
    amenities: number
  }
  contributions: CriterionContribution[]
  explanation: string
}

export function normalizePreferencesFromQueryAndFilters(
  input: MatchSearchPreferences
): MatchSearchPreferences {
  const nl = input.q ? extractRequirementsFromQuery(input.q) : null
  const cleanCat =
    input.category && input.category !== 'all' ? input.category : nl?.category || undefined
  const cleanSub = input.sub_category || nl?.property_type || undefined
  const cleanTx =
    input.listing_type && input.listing_type !== 'all'
      ? input.listing_type
      : nl?.transaction_type || undefined

  return {
    q: input.q?.trim() || undefined,
    category: cleanCat,
    sub_category: cleanSub,
    listing_type: cleanTx,
    city: input.city?.trim() || nl?.city || undefined,
    state: input.state?.trim() || nl?.state || undefined,
    locality: input.locality?.trim() || nl?.locality || undefined,
    min_price:
      typeof input.min_price === 'number' && input.min_price > 0
        ? input.min_price
        : nl?.min_budget,
    max_price:
      typeof input.max_price === 'number' && input.max_price > 0
        ? input.max_price
        : nl?.max_budget,
    flexible_budget: Boolean(input.flexible_budget),
    bedrooms:
      typeof input.bedrooms === 'number' && input.bedrooms > 0
        ? input.bedrooms
        : nl?.bedrooms,
    amenities:
      Array.isArray(input.amenities) && input.amenities.length > 0
        ? input.amenities
        : nl?.amenities || [],
  }
}

export function hasMeaningfulMatchPreferences(prefs?: MatchSearchPreferences | null): boolean {
  if (!prefs) return false
  return Boolean(
    prefs.category ||
      prefs.sub_category ||
      prefs.listing_type ||
      prefs.city ||
      prefs.state ||
      prefs.locality ||
      (prefs.max_price && prefs.max_price > 0) ||
      (prefs.bedrooms && prefs.bedrooms > 0) ||
      (prefs.amenities && prefs.amenities.length > 0)
  )
}

/**
 * Computes an explainable WSM match score & point-by-point criterion breakdown
 * using PropNexa's exact DEFAULT_MCDM_WEIGHTS (30 / 30 / 15 / 15 / 10).
 * Never fabricates scores when customer preferences are empty or incompatible
 * with strict category/transaction filters.
 */
export function computeExplainableWsmMatch(
  property: PropertyListing & { state?: string; is_demo?: boolean },
  rawPrefs?: MatchSearchPreferences | null
): ExplainableMatchResult {
  const emptyResult: ExplainableMatchResult = {
    hasMeaningfulPreferences: false,
    isStrictFilterMatch: true,
    score: 0,
    criteriaScores: { location: 0, budget: 0, propertyType: 0, bedrooms: 0, amenities: 0 },
    contributions: [],
    explanation: 'Enter your search filters or save your preferences to view a personalized WSM match breakdown.',
  }

  if (!rawPrefs) return emptyResult
  const prefs = normalizePreferencesFromQueryAndFilters(rawPrefs)
  if (!hasMeaningfulMatchPreferences(prefs)) return emptyResult

  // Enforce strict invariant: incompatible transaction type or category must never produce a misleading high match score
  const txCompatible =
    !prefs.listing_type ||
    prefs.listing_type.toLowerCase() === String(property.listing_type || '').toLowerCase()

  const catCheck =
    prefs.category || prefs.sub_category
      ? matchesRequestedCategoryAndType(
          property.category,
          property.sub_category,
          prefs.category,
          prefs.sub_category
        )
      : { categoryMatch: true, typeExact: true }

  const isStrictFilterMatch =
    txCompatible && catCheck.categoryMatch && (!prefs.sub_category || catCheck.typeExact)

  const propCityLower = String(property.city || '').trim().toLowerCase()
  const propStateLower = String(property.state || '').trim().toLowerCase()

  // Criterion 1: Location (30%)
  let locScore = 100
  let locDetail = `Located in ${property.city}`
  if (prefs.city) {
    locScore = scoreLocation(property.city, property.locality, prefs.city, prefs.locality)
    if (locScore === 0 && propCityLower.includes(prefs.city.toLowerCase())) {
      locScore = 85
    }
    locDetail =
      locScore >= 85
        ? `Matches preferred city/locality (${property.locality ? `${property.locality}, ` : ''}${property.city})`
        : locScore >= 50
        ? `In ${property.city} (different locality from ${prefs.locality})`
        : `Located in ${property.city} instead of ${prefs.city}`
  } else if (prefs.state) {
    locScore = propStateLower.includes(prefs.state.toLowerCase()) ? 100 : 0
    locDetail = locScore === 100 ? `In ${property.state}` : `Located in ${property.state || property.city}`
  } else {
    locDetail = `City flexibility applied (${property.city})`
  }

  // Criterion 2: Budget (30%)
  let budgetScore = 100
  let budgetDetail = `Listed at ₹${property.price.toLocaleString('en-IN')}`
  if (prefs.max_price && prefs.max_price > 0) {
    budgetScore = scoreBudget(
      property.price,
      prefs.min_price || 0,
      prefs.max_price,
      Boolean(prefs.flexible_budget)
    )
    budgetDetail =
      property.price <= prefs.max_price
        ? `Within ₹${prefs.max_price.toLocaleString('en-IN')} budget`
        : `${Math.round(((property.price - prefs.max_price) / prefs.max_price) * 100)}% over budget cap`
  } else if (prefs.min_price && prefs.min_price > 0) {
    budgetScore = property.price >= prefs.min_price ? 100 : 65
    budgetDetail =
      property.price >= prefs.min_price
        ? `Meets minimum ₹${prefs.min_price.toLocaleString('en-IN')}`
        : `Below preferred minimum`
  } else {
    budgetDetail = `No budget ceiling set (₹${property.price.toLocaleString('en-IN')})`
  }

  // Criterion 3: Property Category & Type (15%)
  let typeScore = 100
  let typeDetail = `${property.sub_category || property.category} (${property.listing_type})`
  if (prefs.category || prefs.sub_category) {
    if (!catCheck.categoryMatch) {
      typeScore = 0
      typeDetail = `${property.sub_category || property.category} differs from ${prefs.sub_category || prefs.category}`
    } else if (prefs.sub_category && catCheck.typeExact) {
      typeScore = 100
      typeDetail = `Exact ${property.sub_category || prefs.sub_category} match`
    } else {
      typeScore = scorePropertyType(
        property.category,
        property.sub_category,
        prefs.category || property.category,
        prefs.sub_category
      )
      typeDetail = `Matches ${property.category} category`
    }
  }

  // Criterion 4: Bedrooms (15%)
  let bedScore = 100
  let bedDetail = 'Bedroom count not restricted'
  const isLandOrCom = property.category === 'land' || property.category === 'commercial'
  if (prefs.bedrooms && prefs.bedrooms > 0) {
    if (property.bedrooms == null) {
      bedScore = 0
      bedDetail = 'Bedrooms not specified on listing'
    } else {
      bedScore = scoreBedrooms(property.bedrooms, prefs.bedrooms)
      bedDetail =
        bedScore === 100
          ? `Exact ${property.bedrooms} BHK match`
          : `${property.bedrooms} BHK vs ${prefs.bedrooms} BHK requested`
    }
  } else if (isLandOrCom) {
    bedDetail = 'Not applicable for land/commercial category'
  }

  // Criterion 5: Amenities (10%)
  const propAmenities = Array.isArray(property.amenities) ? property.amenities : []
  const amenScore = scoreAmenities(propAmenities, prefs.amenities)
  const amenDetail =
    prefs.amenities && prefs.amenities.length > 0
      ? `Matches ${Math.round((amenScore / 100) * prefs.amenities.length)}/${prefs.amenities.length} requested amenities`
      : propAmenities.length > 0
      ? `${propAmenities.length} amenities listed`
      : 'No mandatory amenities specified'

  // If strictly all full MCDM requirement fields exist, delegate canonical check directly
  if (prefs.category && prefs.listing_type && prefs.city && prefs.max_price && prefs.max_price > 0) {
    const reqObj: CustomerRequirement = {
      transaction_type: prefs.listing_type as 'sale' | 'rent' | 'lease',
      category: prefs.category as 'residential' | 'commercial' | 'land' | 'other',
      property_type: prefs.sub_category,
      city: prefs.city,
      locality: prefs.locality,
      min_budget: prefs.min_price || 0,
      max_budget: prefs.max_price,
      flexible_budget: Boolean(prefs.flexible_budget),
      bedrooms: prefs.bedrooms || 0,
      amenities: prefs.amenities || [],
    }
    const official = evaluatePropertyMatch(property, reqObj, DEFAULT_MCDM_WEIGHTS)
    if (!isStrictFilterMatch) {
      return {
        hasMeaningfulPreferences: true,
        isStrictFilterMatch: false,
        score: 0,
        criteriaScores: official.criteriaScores,
        contributions: buildContributionRows(official.criteriaScores, {
          locDetail,
          budgetDetail,
          typeDetail,
          bedDetail,
          amenDetail,
        }),
        explanation: official.explanation || 'Does not match selected category or transaction type.',
      }
    }
  }

  const criteriaScores = {
    location: locScore,
    budget: budgetScore,
    propertyType: typeScore,
    bedrooms: bedScore,
    amenities: amenScore,
  }

  const contributions = buildContributionRows(criteriaScores, {
    locDetail,
    budgetDetail,
    typeDetail,
    bedDetail,
    amenDetail,
  })

  if (!isStrictFilterMatch) {
    return {
      hasMeaningfulPreferences: true,
      isStrictFilterMatch: false,
      score: 0,
      criteriaScores,
      contributions,
      explanation: `Does not match requested ${[prefs.sub_category || prefs.category, prefs.listing_type].filter(Boolean).join(' • ')}.`,
    }
  }

  const rawWeighted =
    DEFAULT_MCDM_WEIGHTS.location * locScore +
    DEFAULT_MCDM_WEIGHTS.budget * budgetScore +
    DEFAULT_MCDM_WEIGHTS.propertyType * typeScore +
    DEFAULT_MCDM_WEIGHTS.bedrooms * bedScore +
    DEFAULT_MCDM_WEIGHTS.amenities * amenScore

  const finalScore = Math.min(100, Math.max(0, Math.round(rawWeighted)))
  const highlights = contributions
    .filter((c) => c.percentScore >= 85 && (c.key !== 'bedrooms' || Boolean(prefs.bedrooms)))
    .map((c) => `${c.label.toLowerCase()} (${c.earnedPoints}/${c.maxPoints})`)

  const explanation =
    highlights.length > 0
      ? `${finalScore}% WSM match driven by ${highlights.slice(0, 3).join(', ')}.`
      : `${finalScore}% overall WSM match across your active criteria.`

  return {
    hasMeaningfulPreferences: true,
    isStrictFilterMatch: true,
    score: finalScore,
    criteriaScores,
    contributions,
    explanation,
  }
}

function buildContributionRows(
  scores: { location: number; budget: number; propertyType: number; bedrooms: number; amenities: number },
  details: { locDetail: string; budgetDetail: string; typeDetail: string; bedDetail: string; amenDetail: string }
): CriterionContribution[] {
  const statusFor = (pct: number): CriterionContribution['status'] =>
    pct >= 85 ? 'matched' : pct >= 45 ? 'partial' : 'unmatched'

  const rows: CriterionContribution[] = [
    {
      key: 'location',
      label: 'Location match',
      earnedPoints: Math.round(DEFAULT_MCDM_WEIGHTS.location * scores.location),
      maxPoints: Math.round(DEFAULT_MCDM_WEIGHTS.location * 100),
      weightPercent: 30,
      percentScore: scores.location,
      status: statusFor(scores.location),
      detail: details.locDetail,
    },
    {
      key: 'budget',
      label: 'Budget match',
      earnedPoints: Math.round(DEFAULT_MCDM_WEIGHTS.budget * scores.budget),
      maxPoints: Math.round(DEFAULT_MCDM_WEIGHTS.budget * 100),
      weightPercent: 30,
      percentScore: scores.budget,
      status: statusFor(scores.budget),
      detail: details.budgetDetail,
    },
    {
      key: 'propertyType',
      label: 'Property type match',
      earnedPoints: Math.round(DEFAULT_MCDM_WEIGHTS.propertyType * scores.propertyType),
      maxPoints: Math.round(DEFAULT_MCDM_WEIGHTS.propertyType * 100),
      weightPercent: 15,
      percentScore: scores.propertyType,
      status: statusFor(scores.propertyType),
      detail: details.typeDetail,
    },
    {
      key: 'bedrooms',
      label: 'Bedrooms match',
      earnedPoints: Math.round(DEFAULT_MCDM_WEIGHTS.bedrooms * scores.bedrooms),
      maxPoints: Math.round(DEFAULT_MCDM_WEIGHTS.bedrooms * 100),
      weightPercent: 15,
      percentScore: scores.bedrooms,
      status: statusFor(scores.bedrooms),
      detail: details.bedDetail,
    },
    {
      key: 'amenities',
      label: 'Amenities match',
      earnedPoints: Math.round(DEFAULT_MCDM_WEIGHTS.amenities * scores.amenities),
      maxPoints: Math.round(DEFAULT_MCDM_WEIGHTS.amenities * 100),
      weightPercent: 10,
      percentScore: scores.amenities,
      status: statusFor(scores.amenities),
      detail: details.amenDetail,
    },
  ]

  return rows
}
