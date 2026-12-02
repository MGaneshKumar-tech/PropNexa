/**
 * PropNexa Multi-Criteria Decision-Making (MCDM) Recommendation Engine
 * Implements the Weighted Sum Model (WSM) for property ranking.
 *
 * Default Criteria Weights:
 * - Location: 30% (0.30)
 * - Budget: 30% (0.30)
 * - Property Type: 15% (0.15)
 * - Bedrooms: 15% (0.15)
 * - Amenities: 10% (0.10)
 * Total = 100% (1.00)
 */

export interface MCDMWeights {
  location: number
  budget: number
  propertyType: number
  bedrooms: number
  amenities: number
}

export const DEFAULT_MCDM_WEIGHTS: MCDMWeights = {
  location: 0.30,
  budget: 0.30,
  propertyType: 0.15,
  bedrooms: 0.15,
  amenities: 0.10,
}

export interface CustomerRequirement {
  id?: string
  transaction_type: 'sale' | 'rent' | 'lease'
  category: 'residential' | 'commercial' | 'land' | 'other'
  property_type?: string
  city: string
  locality?: string
  min_budget?: number
  max_budget: number
  flexible_budget?: boolean
  bedrooms?: number
  bathrooms?: number
  min_area_sqft?: number
  amenities?: string[]
  mandatory_flags?: {
    location?: boolean
    budget?: boolean
    bedrooms?: boolean
    property_type?: boolean
    amenities?: boolean
  }
}

export interface PropertyListing {
  id: string
  title: string
  description?: string
  category: string
  sub_category?: string
  listing_type: 'sale' | 'rent' | 'lease'
  price: number
  security_deposit?: number | null
  area_sqft?: number | null
  bedrooms?: number | null
  bathrooms?: number | null

  address?: string
  city: string
  locality?: string
  state?: string
  pincode?: string
  amenities: string[] | any
  status: string
  expires_at?: string | null
  image_url?: string
  owner_id?: string
}

export interface RecommendationBreakdown {
  property: PropertyListing
  score: number // 0 to 100
  isEligible: boolean
  criteriaScores: {
    location: number
    budget: number
    propertyType: number
    bedrooms: number
    amenities: number
  }
  matchedCriteria: string[]
  partiallyMatchedCriteria: string[]
  unmatchedCriteria: string[]
  explanation: string
}

/**
 * Normalizes string comparison (case-insensitive, trimmed)
 */
function normalizeString(str?: string | null): string {
  return (str || '').trim().toLowerCase()
}

/**
 * 1. Location Scoring Function (0 - 100)
 * - Exact locality match in same city: 100
 * - Same city, partial/unspecified locality: 65
 * - Same city, different locality: 50
 * - Different city: 0
 */
export function scoreLocation(
  propCity: string,
  propLocality: string | undefined,
  reqCity: string,
  reqLocality: string | undefined
): number {
  const normPropCity = normalizeString(propCity)
  const normReqCity = normalizeString(reqCity)

  if (normPropCity !== normReqCity) {
    return 0
  }

  const normPropLoc = normalizeString(propLocality)
  const normReqLoc = normalizeString(reqLocality)

  if (!normReqLoc || !normPropLoc) {
    return 65 // Same city, generic locality match
  }

  if (normPropLoc === normReqLoc) {
    return 100 // Exact locality match
  }

  if (normPropLoc.includes(normReqLoc) || normReqLoc.includes(normPropLoc)) {
    return 85 // Partial locality substring match
  }

  return 50 // Same city, different locality
}

/**
 * 2. Budget Scoring Function (0 - 100)
 * - Within budget: 100
 * - If above budget:
 *   - Flexible budget allowed: Graduated score penalty (drops to 0 if > 50% over budget)
 *   - Strict budget: 0
 */
export function scoreBudget(
  price: number,
  minBudget: number = 0,
  maxBudget: number,
  flexible: boolean = false
): number {
  if (price <= 0 || maxBudget <= 0) return 0

  if (price <= maxBudget) {
    if (minBudget > 0 && price < minBudget) {
      // Below min budget, slight partial score
      const diffRatio = (minBudget - price) / minBudget
      return Math.max(70, Math.round(100 - diffRatio * 30))
    }
    return 100
  }

  // Price exceeds max budget
  if (!flexible) {
    return 0
  }

  const excessRatio = (price - maxBudget) / maxBudget
  if (excessRatio >= 0.5) {
    return 0 // More than 50% over budget
  }

  // Linear decay from 100 down to 0 at 50% over budget
  return Math.max(0, Math.round(100 - excessRatio * 200))
}

/**
 * 3. Property Type Scoring Function (0 - 100)
 * - Exact sub-category match: 100
 * - Same category, different sub-category: 50
 * - Different category: 0
 */
export function scorePropertyType(
  propCategory: string,
  propSubCategory: string = '',
  reqCategory: string,
  reqPropertyType?: string
): number {
  const normPropCat = normalizeString(propCategory)
  const normReqCat = normalizeString(reqCategory)

  if (normPropCat !== normReqCat) {
    return 0
  }

  const normPropSub = normalizeString(propSubCategory || '')
  const normReqType = normalizeString(reqPropertyType)

  if (!normReqType || normPropSub === normReqType) {
    return 100
  }

  if (normPropSub.includes(normReqType) || normReqType.includes(normPropSub)) {
    return 80
  }

  return 50 // Compatible within same category
}

/**
 * 4. Bedroom Scoring Function (0 - 100)
 * - Exact match: 100
 * - Difference of 1 BHK: 70
 * - Difference of 2 BHK: 40
 * - Difference of > 2 BHK: 10
 */
export function scoreBedrooms(propBedrooms?: number | null, reqBedrooms: number = 0): number {
  if (propBedrooms === null || propBedrooms === undefined) return 0
  if (reqBedrooms === 0 && propBedrooms === 0) return 100

  const diff = Math.abs(propBedrooms - reqBedrooms)
  if (diff === 0) return 100
  if (diff === 1) return 70
  if (diff === 2) return 40
  return 10
}

/**
 * 5. Amenities Scoring Function (0 - 100)
 * - Percentage of requested amenities available in the property
 * - If no amenities requested: 100
 */
export function scoreAmenities(propAmenities: string[], reqAmenities?: string[]): number {
  if (!reqAmenities || reqAmenities.length === 0) {
    return 100
  }

  const normalizedPropAmenities = (Array.isArray(propAmenities) ? propAmenities : [])
    .map((a) => normalizeString(a))
    .filter(Boolean)
  const propSet = new Set(normalizedPropAmenities)

  const normalizedReq = reqAmenities.map((a) => normalizeString(a)).filter(Boolean)
  if (normalizedReq.length === 0) return 100

  let matchedCount = 0
  for (const reqAmenity of normalizedReq) {
    if (
      propSet.has(reqAmenity) ||
      normalizedPropAmenities.some((p) => p.includes(reqAmenity) || reqAmenity.includes(p))
    ) {
      matchedCount++
    }
  }

  return Math.round((matchedCount / normalizedReq.length) * 100)
}

/**
 * Evaluates a single property against a customer requirement using the Weighted Sum Model (WSM).
 */
export function evaluatePropertyMatch(
  property: PropertyListing,
  requirement: CustomerRequirement,
  weights: MCDMWeights = DEFAULT_MCDM_WEIGHTS
): RecommendationBreakdown {
  // Check Mandatory Invariants:
  // 1. Transaction Type must match exactly (Rent vs Sale vs Lease)
  // 2. Category must match (Residential vs Commercial vs Land)
  // 3. Strict budget constraint (if flexible_budget is false, price cannot exceed max_budget)
  // 4. Property must be active ('published') and not expired
  const normPropListing = normalizeString(property.listing_type)
  const normReqListing = normalizeString(requirement.transaction_type)
  const normPropCat = normalizeString(property.category)
  const normReqCat = normalizeString(requirement.category)

  const isExpired = property.expires_at ? new Date(property.expires_at) < new Date() : false
  const isAvailable = property.status === 'published' && !isExpired

  // Compute individual criterion scores
  const locScore = scoreLocation(
    property.city,
    property.locality,
    requirement.city,
    requirement.locality
  )

  const budgetScore = scoreBudget(
    property.price,
    requirement.min_budget,
    requirement.max_budget,
    requirement.flexible_budget
  )

  const typeScore = scorePropertyType(
    property.category,
    property.sub_category,
    requirement.category,
    requirement.property_type
  )

  const hasBedrooms = property.bedrooms !== null && property.bedrooms !== undefined
  const bedScore = scoreBedrooms(property.bedrooms, requirement.bedrooms)

  let parsedAmenities: string[] = []
  if (Array.isArray(property.amenities)) {
    parsedAmenities = property.amenities
  } else if (typeof property.amenities === 'string') {
    try {
      const parsed = JSON.parse(property.amenities || '[]')
      parsedAmenities = Array.isArray(parsed) ? parsed : []
    } catch {
      parsedAmenities = property.amenities.split(',').map((s) => s.trim()).filter(Boolean)
    }
  }

  const amenScore = scoreAmenities(parsedAmenities, requirement.amenities)

  const flags = requirement.mandatory_flags || {}
  const minLocThreshold = normalizeString(requirement.locality) ? 85 : 65
  const locationPass = !flags.location || locScore >= minLocThreshold
  const budgetPass = !flags.budget || property.price <= requirement.max_budget
  const typePass =
    !flags.property_type || !normalizeString(requirement.property_type) || typeScore >= 80
  const bedroomsPass =
    !flags.bedrooms ||
    !requirement.bedrooms ||
    requirement.bedrooms <= 0 ||
    (hasBedrooms && Number(property.bedrooms) >= requirement.bedrooms)
  const amenitiesPass =
    !flags.amenities ||
    !requirement.amenities ||
    requirement.amenities.length === 0 ||
    amenScore === 100
  const areaPass =
    !requirement.min_area_sqft ||
    requirement.min_area_sqft <= 0 ||
    (property.area_sqft !== null &&
      property.area_sqft !== undefined &&
      property.area_sqft >= requirement.min_area_sqft)

  const isMandatoryMatch =
    isAvailable &&
    normPropListing === normReqListing &&
    normPropCat === normReqCat &&
    (requirement.flexible_budget || property.price <= requirement.max_budget) &&
    locationPass &&
    budgetPass &&
    typePass &&
    bedroomsPass &&
    amenitiesPass &&
    areaPass

  // Weighted Sum Model (WSM) calculation:
  // Final Score = Sum of (Criterion Weight * Criterion Score)
  const rawScore =
    weights.location * locScore +
    weights.budget * budgetScore +
    weights.propertyType * typeScore +
    weights.bedrooms * bedScore +
    weights.amenities * amenScore

  const finalScore = isMandatoryMatch ? Math.min(100, Math.max(0, Math.round(rawScore))) : 0

  // Categorize criteria
  const matched: string[] = []
  const partial: string[] = []
  const unmatched: string[] = []

  const criteriaMap = [
    { name: 'Location', score: locScore },
    { name: 'Budget', score: budgetScore },
    { name: 'Property Type', score: typeScore },
    { name: hasBedrooms ? 'Bedrooms' : 'Bedrooms (Not provided)', score: bedScore },
    { name: 'Amenities', score: amenScore },
  ]

  criteriaMap.forEach((c) => {
    if (c.score >= 85) matched.push(c.name)
    else if (c.score >= 40) partial.push(c.name)
    else unmatched.push(c.name)
  })

  // Generate transparent human-readable explanation
  let explanation = ''
  if (!isMandatoryMatch) {
    if (!isAvailable) explanation = 'Listing is currently paused, inactive, or expired.'
    else if (normPropListing !== normReqListing)
      explanation = `Listing type (${property.listing_type}) does not match required (${requirement.transaction_type}).`
    else if (normPropCat !== normReqCat)
      explanation = `Property category (${property.category}) does not match requested (${requirement.category}).`
    else if (!locationPass)
      explanation = `Location (${property.city}${property.locality ? `, ${property.locality}` : ''}) does not satisfy mandatory location filter.`
    else if (!bedroomsPass)
      explanation = hasBedrooms
        ? `Property has ${property.bedrooms} bedroom(s), below mandatory minimum of ${requirement.bedrooms}.`
        : 'Bedroom count is not provided on this listing and cannot satisfy a mandatory bedroom requirement.'
    else if (!areaPass)
      explanation =
        property.area_sqft == null
          ? 'Floor area is not provided on this listing and cannot satisfy the minimum area constraint.'
          : `Property area (${property.area_sqft} sq.ft) is below minimum required (${requirement.min_area_sqft} sq.ft).`
    else if (!typePass)
      explanation = `Property type (${property.sub_category || property.category}) does not match mandatory type (${requirement.property_type}).`
    else if (!amenitiesPass)
      explanation = 'Listing does not include all mandatory requested amenities.'
    else explanation = `Property price exceeds strict budget limit of ₹${requirement.max_budget.toLocaleString()}.`
  } else {
    const highlights: string[] = []
    if (locScore >= 85) highlights.push('exact location alignment')
    if (budgetScore === 100) highlights.push('comfortably within budget')
    if (typeScore === 100) highlights.push('matching property configuration')
    if (hasBedrooms && bedScore === 100) highlights.push('exact bedroom match')
    if (amenScore >= 80) highlights.push('high amenity overlap')

    explanation = highlights.length > 0
      ? `Strong recommendation (${finalScore}%) based on ${highlights.join(', ')}.`
      : `Moderate match (${finalScore}%). Minor variance observed in ${unmatched.concat(partial).join(', ')}.`
  }

  return {
    property,
    score: finalScore,
    isEligible: isMandatoryMatch && finalScore > 0,
    criteriaScores: {
      location: locScore,
      budget: budgetScore,
      propertyType: typeScore,
      bedrooms: bedScore,
      amenities: amenScore,
    },
    matchedCriteria: matched,
    partiallyMatchedCriteria: partial,
    unmatchedCriteria: unmatched,
    explanation,
  }
}

/**
 * Evaluates and ranks a collection of properties for a customer requirement.
 * Sorts eligible properties in descending order of matching score.
 */
export function rankRecommendations(
  properties: PropertyListing[],
  requirement: CustomerRequirement,
  weights: MCDMWeights = DEFAULT_MCDM_WEIGHTS
): RecommendationBreakdown[] {
  const evaluations = properties.map((prop) => evaluatePropertyMatch(prop, requirement, weights))

  return evaluations
    .filter((e) => e.isEligible)
    .sort((a, b) => b.score - a.score)
}
