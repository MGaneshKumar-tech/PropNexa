import test from 'node:test'
import assert from 'node:assert/strict'

// Transparent fallback emulator for when microservice is offline
function simulateRentFallback(areaSqft, bedrooms, city) {
  const baseRate = 24.0
  const calculatedRent = areaSqft * baseRate + (bedrooms * 2500)
  return {
    status: 'fallback',
    estimated_rent_min: Math.round(calculatedRent * 0.94),
    estimated_rent_max: Math.round(calculatedRent * 1.06),
    confidence_score: 0.85,
    is_fallback: true,
    explanatory_factors: [
      `Advisory fallback estimate applied for ${city}`,
      `Calculated based on municipal area rate for ${areaSqft} Sq.Ft`,
    ]
  }
}

// Financial affordability model test
function evaluateTenantAffordability(income, rent) {
  if (income <= 0) throw new Error('Income must be positive')
  const ratio = (rent / income) * 100.0
  let risk = 'low'
  let reviewRequired = false

  if (ratio <= 30.0) {
    risk = 'low'
  } else if (ratio <= 40.0) {
    risk = 'moderate'
  } else if (ratio <= 50.0) {
    risk = 'medium_high'
    reviewRequired = true
  } else {
    risk = 'high'
    reviewRequired = true
  }

  return {
    ratio: Math.round(ratio * 10) / 10,
    risk,
    reviewRequired,
    disposableIncome: income - rent
  }
}

test('ML Fallback Resilience: Generates bounded intervals when service offline', () => {
  const result = simulateRentFallback(1200, 2, 'Chennai')
  assert.equal(result.status, 'fallback')
  assert.equal(result.is_fallback, true)
  assert.ok(result.estimated_rent_min > 0)
  assert.ok(result.estimated_rent_max >= result.estimated_rent_min)
  assert.equal(result.explanatory_factors.length, 2)
})

test('Applicant Suitability: Low rent burden (<= 30%) qualifies as low risk with no manual review', () => {
  const result = evaluateTenantAffordability(100000, 25000)
  assert.equal(result.ratio, 25.0)
  assert.equal(result.risk, 'low')
  assert.equal(result.reviewRequired, false)
  assert.equal(result.disposableIncome, 75000)
})

test('Applicant Suitability: High rent burden (> 40%) triggers mandatory human review flag', () => {
  const result = evaluateTenantAffordability(60000, 30000) // 50%
  assert.equal(result.ratio, 50.0)
  assert.equal(result.risk, 'medium_high')
  assert.equal(result.reviewRequired, true)
})

test('Applicant Suitability: Extreme rent burden (> 50%) is flagged as high risk', () => {
  const result = evaluateTenantAffordability(40000, 26000) // 65%
  assert.equal(result.ratio, 65.0)
  assert.equal(result.risk, 'high')
  assert.equal(result.reviewRequired, true)
})
