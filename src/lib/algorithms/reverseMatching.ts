/**
 * PropNexa Reverse Property Matching Engine
 * Reuses the MCDM Weighted Sum Model to match an owner's property against active customer requirements.
 */

import {
  evaluatePropertyMatch,
  DEFAULT_MCDM_WEIGHTS,
} from './mcdmRecommendation.ts'
import type {
  PropertyListing,
  CustomerRequirement,
  MCDMWeights,
} from './mcdmRecommendation.ts'


export interface ReverseMatchResult {
  requirement: CustomerRequirement
  score: number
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
 * Evaluates an owner's property against a list of customer requirements.
 * Reuses the same MCDM scoring functions without duplicating business logic.
 * Returns customer requirements sorted by matching score descending.
 */
export function rankMatchingRequirements(
  property: PropertyListing,
  requirements: CustomerRequirement[],
  weights: MCDMWeights = DEFAULT_MCDM_WEIGHTS
): ReverseMatchResult[] {
  const matches: ReverseMatchResult[] = []

  for (const req of requirements) {
    const evaluation = evaluatePropertyMatch(property, req, weights)

    if (evaluation.isEligible && evaluation.score > 0) {
      matches.push({
        requirement: req,
        score: evaluation.score,
        isEligible: evaluation.isEligible,
        criteriaScores: evaluation.criteriaScores,
        matchedCriteria: evaluation.matchedCriteria,
        partiallyMatchedCriteria: evaluation.partiallyMatchedCriteria,
        unmatchedCriteria: evaluation.unmatchedCriteria,
        explanation: evaluation.explanation,
      })
    }
  }

  return matches.sort((a, b) => b.score - a.score)
}
