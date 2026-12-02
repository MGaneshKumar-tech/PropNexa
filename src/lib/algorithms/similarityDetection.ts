/**
 * PropNexa Property Similarity & Duplicate Detection Engine
 * Implements:
 * 1. Jaccard Similarity for comparing amenity sets: J(A, B) = |A ∩ B| / |A ∪ B|
 * 2. Weighted Attribute Similarity across location, price, category, area, bedrooms, and amenities.
 * 3. Possible duplicate detection with configurable threshold.
 */

import type { PropertyListing } from './mcdmRecommendation.ts'
export type { PropertyListing }

export interface SimilarityWeights {
  location: number
  price: number
  categoryType: number
  area: number
  bedrooms: number
  amenities: number
}

export const DEFAULT_SIMILARITY_WEIGHTS: SimilarityWeights = {
  location: 0.25,
  price: 0.25,
  categoryType: 0.20,
  area: 0.15,
  bedrooms: 0.05,
  amenities: 0.10,
}

export interface SimilarityComparisonResult {
  propertyAId: string
  propertyBId: string
  overallSimilarity: number // 0 to 100
  isPossibleDuplicate: boolean
  attributeScores: {
    location: number
    price: number
    categoryType: number
    area: number
    bedrooms: number
    amenities: number // Jaccard similarity percentage
  }
  jaccardAmenityScore: number
  summary: string
}

/**
 * Calculates Jaccard Similarity between two arrays of amenity strings:
 * J(A, B) = |A ∩ B| / |A ∪ B|
 * Handles empty sets safely.
 */
export function calculateJaccardSimilarity(amenitiesA: string[] = [], amenitiesB: string[] = []): number {
  const normA = new Set(
    (Array.isArray(amenitiesA) ? amenitiesA : []).map((item) => (item || '').trim().toLowerCase()).filter(Boolean)
  )
  const normB = new Set(
    (Array.isArray(amenitiesB) ? amenitiesB : []).map((item) => (item || '').trim().toLowerCase()).filter(Boolean)
  )

  if (normA.size === 0 && normB.size === 0) {
    return 1.0 // Both listings have empty amenity sets (identical state)
  }

  if (normA.size === 0 || normB.size === 0) {
    return 0.0 // One has amenities, the other has none
  }

  let intersectionCount = 0
  for (const item of normA) {
    if (normB.has(item)) {
      intersectionCount++
    }
  }

  const unionSize = new Set([...normA, ...normB]).size
  if (unionSize === 0) return 1.0

  return intersectionCount / unionSize
}

/**
 * Calculates normalized relative difference between two positive numbers:
 * Returns score from 0 to 100 (100 = identical, 0 = completely disparate)
 */
function calculateNormalizedNumericSimilarity(val1: number, val2: number): number {
  if (val1 <= 0 && val2 <= 0) return 100
  const maxVal = Math.max(val1, val2)
  if (maxVal <= 0) return 100

  const diff = Math.abs(val1 - val2)
  const similarityRatio = Math.max(0, 1 - diff / maxVal)
  return Math.round(similarityRatio * 100)
}

/**
 * Compares two properties using Weighted Attribute Similarity
 */
export function compareProperties(
  propA: PropertyListing,
  propB: PropertyListing,
  weights: SimilarityWeights = DEFAULT_SIMILARITY_WEIGHTS,
  duplicateThreshold: number = 85
): SimilarityComparisonResult {
  // 1. Location Similarity
  let locationScore = 0
  const cityA = (propA.city || '').trim().toLowerCase()
  const cityB = (propB.city || '').trim().toLowerCase()

  if (cityA && cityB && cityA === cityB) {
    const locA = (propA.locality || '').trim().toLowerCase()
    const locB = (propB.locality || '').trim().toLowerCase()

    if (locA && locB && (locA === locB || locA.includes(locB) || locB.includes(locA))) {
      locationScore = 100
    } else if (!locA || !locB) {
      locationScore = 75
    } else {
      locationScore = 40
    }
  }

  // 2. Price Similarity
  const priceScore = calculateNormalizedNumericSimilarity(propA.price, propB.price)

  // 3. Category & Type Similarity
  let categoryScore = 0
  const catA = (propA.category || '').trim().toLowerCase()
  const catB = (propB.category || '').trim().toLowerCase()
  const subA = (propA.sub_category || '').trim().toLowerCase()
  const subB = (propB.sub_category || '').trim().toLowerCase()

  if (catA === catB) {
    categoryScore = subA === subB ? 100 : 70
  }

  // 4. Area Similarity (missing area_sqft on either listing is never treated as a match)
  const areaScore =
    propA.area_sqft != null && propB.area_sqft != null
      ? calculateNormalizedNumericSimilarity(propA.area_sqft, propB.area_sqft)
      : 0

  // 5. Bedroom Similarity (missing bedrooms on either listing is never treated as a match)
  let bedroomScore = 0
  if (propA.bedrooms != null && propB.bedrooms != null) {
    const maxBeds = Math.max(propA.bedrooms, propB.bedrooms, 1)
    const bedDiff = Math.abs(propA.bedrooms - propB.bedrooms)
    bedroomScore = Math.round(Math.max(0, 1 - bedDiff / maxBeds) * 100)
  }

  // 6. Amenities Jaccard Similarity
  const parsedA = Array.isArray(propA.amenities)
    ? propA.amenities
    : typeof propA.amenities === 'string'
    ? JSON.parse(propA.amenities || '[]')
    : []
  const parsedB = Array.isArray(propB.amenities)
    ? propB.amenities
    : typeof propB.amenities === 'string'
    ? JSON.parse(propB.amenities || '[]')
    : []

  const jaccardCoeff = calculateJaccardSimilarity(parsedA, parsedB)
  const amenityScore = Math.round(jaccardCoeff * 100)

  // Weighted Sum Calculation
  const totalWeight =
    weights.location +
    weights.price +
    weights.categoryType +
    weights.area +
    weights.bedrooms +
    weights.amenities

  const rawSimilarity =
    (weights.location * locationScore +
      weights.price * priceScore +
      weights.categoryType * categoryScore +
      weights.area * areaScore +
      weights.bedrooms * bedroomScore +
      weights.amenities * amenityScore) /
    totalWeight

  const overallSimilarity = Math.min(100, Math.max(0, Math.round(rawSimilarity)))
  const isPossibleDuplicate = overallSimilarity >= duplicateThreshold

  let summary = ''
  if (isPossibleDuplicate) {
    summary = `High similarity (${overallSimilarity}%). Flagged as a possible duplicate listing for administrative review.`
  } else if (overallSimilarity >= 65) {
    summary = `Moderate attribute similarity (${overallSimilarity}%). Distinct properties in comparable market segment.`
  } else {
    summary = `Low similarity (${overallSimilarity}%). Clearly distinguishable property listings.`
  }

  return {
    propertyAId: propA.id,
    propertyBId: propB.id,
    overallSimilarity,
    isPossibleDuplicate,
    attributeScores: {
      location: locationScore,
      price: priceScore,
      categoryType: categoryScore,
      area: areaScore,
      bedrooms: bedroomScore,
      amenities: amenityScore,
    },
    jaccardAmenityScore: Math.round(jaccardCoeff * 100) / 100,
    summary,
  }
}

/**
 * Compares a newly submitted property against an existing collection of listings
 * to identify potential duplicates.
 */
export function findPotentialDuplicates(
  newProperty: PropertyListing,
  existingListings: PropertyListing[],
  threshold: number = 85
): SimilarityComparisonResult[] {
  const duplicates: SimilarityComparisonResult[] = []

  for (const existing of existingListings) {
    if (existing.id === newProperty.id) continue

    const result = compareProperties(newProperty, existing, DEFAULT_SIMILARITY_WEIGHTS, threshold)
    if (result.isPossibleDuplicate) {
      duplicates.push(result)
    }
  }

  return duplicates.sort((a, b) => b.overallSimilarity - a.overallSimilarity)
}
