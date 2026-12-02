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

// Financial affordability helper check removed with obsolete tenant application workflow.
// Keep deterministic fallback rent estimation verification below.
test('ML Fallback Resilience: Generates bounded intervals when service offline', () => {
  const result = simulateRentFallback(1200, 2, 'Chennai')
  assert.equal(result.status, 'fallback')
  assert.equal(result.is_fallback, true)
  assert.ok(result.estimated_rent_min > 0)
  assert.ok(result.estimated_rent_max >= result.estimated_rent_min)
  assert.equal(result.explanatory_factors.length, 2)
})
