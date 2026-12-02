import test from 'node:test'
import assert from 'node:assert/strict'

// Import algorithms from source
import {
  scoreLocation,
  scoreBudget,
  scorePropertyType,
  scoreBedrooms,
  scoreAmenities,
  evaluatePropertyMatch,
  rankRecommendations,
  DEFAULT_MCDM_WEIGHTS,
} from '../src/lib/algorithms/mcdmRecommendation.ts'

import { rankMatchingRequirements } from '../src/lib/algorithms/reverseMatching.ts'

import {
  calculateJaccardSimilarity,
  compareProperties,
  findPotentialDuplicates,
} from '../src/lib/algorithms/similarityDetection.ts'

import {
  doIntervalsOverlap,
  checkBookingConflict,
  checkThreeHourOwnerBuffer,
} from '../src/lib/algorithms/intervalOverlap.ts'

// ==========================================
// 1. MCDM SCORING UNIT TESTS
// ==========================================

test('MCDM Location: Exact locality match awards 100 points', () => {
  const score = scoreLocation('Chennai', 'Adyar', 'Chennai', 'Adyar')
  assert.equal(score, 100)
})

test('MCDM Location: Same city with generic/missing locality awards partial 65 points', () => {
  const score = scoreLocation('Chennai', undefined, 'Chennai', 'Velachery')
  assert.equal(score, 65)
})

test('MCDM Location: Different city awards 0 points', () => {
  const score = scoreLocation('Bangalore', 'Indiranagar', 'Chennai', 'Adyar')
  assert.equal(score, 0)
})

test('MCDM Budget: Price strictly within budget awards 100 points', () => {
  const score = scoreBudget(25000, 15000, 30000, false)
  assert.equal(score, 100)
})

test('MCDM Budget: Price exceeding strict budget awards 0 points and blocks match', () => {
  const score = scoreBudget(35000, 15000, 30000, false)
  assert.equal(score, 0)
})

test('MCDM Budget: Price exceeding budget with flexible flag awards graduated partial score', () => {
  // 10% over budget (33000 vs 30000 max) -> 100 - (0.1 * 200) = 80
  const score = scoreBudget(33000, 15000, 30000, true)
  assert.equal(score, 80)
})

test('MCDM Budget: Price > 50% over budget awards 0 even when flexible', () => {
  const score = scoreBudget(50000, 15000, 30000, true)
  assert.equal(score, 0)
})

test('MCDM Property Type: Exact match awards 100, same category awards 50, different category awards 0', () => {
  assert.equal(scorePropertyType('residential', 'Apartment', 'residential', 'Apartment'), 100)
  assert.equal(scorePropertyType('residential', 'Villa', 'residential', 'Apartment'), 50)
  assert.equal(scorePropertyType('commercial', 'Office', 'residential', 'Apartment'), 0)
})

test('MCDM Bedrooms: Exact awards 100, 1-bed diff awards 70, 2-bed diff awards 40', () => {
  assert.equal(scoreBedrooms(3, 3), 100)
  assert.equal(scoreBedrooms(2, 3), 70)
  assert.equal(scoreBedrooms(1, 3), 40)
  assert.equal(scoreBedrooms(0, 0), 100)
})

test('MCDM Amenities: Empty requirements yield 100, partial match scales correctly', () => {
  assert.equal(scoreAmenities(['Gym', 'Pool', 'Parking'], []), 100)
  assert.equal(scoreAmenities(['Gym', 'Parking'], ['Gym', 'Pool']), 50)
  assert.equal(scoreAmenities(['Gym', 'Pool'], ['Gym', 'Pool']), 100)
})

// ==========================================
// 2. FULL RECOMMENDATION & RANKING TESTS
// ==========================================

test('MCDM Full Pipeline: Perfect match calculates 100% score with positive explanation', () => {
  const requirement = {
    transaction_type: 'rent',
    category: 'residential',
    property_type: 'Apartment',
    city: 'Chennai',
    locality: 'Adyar',
    max_budget: 45000,
    flexible_budget: false,
    bedrooms: 3,
    amenities: ['Gym', 'Power Backup'],
  }

  const property = {
    id: 'p1',
    title: 'Adyar Luxury 3BHK',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    price: 45000,
    area_sqft: 1800,
    bedrooms: 3,
    bathrooms: 3,
    city: 'Chennai',
    locality: 'Adyar',
    amenities: ['Gym', 'Power Backup', 'Security'],
    status: 'published',
  }

  const evalResult = evaluatePropertyMatch(property, requirement)
  assert.equal(evalResult.isEligible, true)
  assert.equal(evalResult.score, 100)
  assert.ok(evalResult.explanation.includes('Strong recommendation'))
})

test('MCDM Mandatory Filter: Property with mismatched transaction type is marked ineligible', () => {
  const requirement = {
    transaction_type: 'rent',
    category: 'residential',
    city: 'Chennai',
    max_budget: 50000,
  }

  const saleProperty = {
    id: 'p2',
    title: 'Sale Villa',
    category: 'residential',
    sub_category: 'Villa',
    listing_type: 'sale',
    price: 9500000,
    area_sqft: 2500,
    bedrooms: 3,
    bathrooms: 3,
    city: 'Chennai',
    amenities: [],
    status: 'published',
  }

  const evalResult = evaluatePropertyMatch(saleProperty, requirement)
  assert.equal(evalResult.isEligible, false)
  assert.equal(evalResult.score, 0)
  assert.ok(evalResult.explanation.includes('does not match required'))
})

test('MCDM Ranking: Sorts multiple properties strictly by score descending', () => {
  const requirement = {
    transaction_type: 'rent',
    category: 'residential',
    property_type: 'Apartment',
    city: 'Bangalore',
    locality: 'Indiranagar',
    max_budget: 40000,
    flexible_budget: false,
    bedrooms: 2,
    amenities: ['Gym'],
  }

  const properties = [
    {
      id: 'p-lower',
      title: 'Whitefield 2BHK',
      category: 'residential',
      sub_category: 'Apartment',
      listing_type: 'rent',
      price: 35000,
      area_sqft: 1200,
      bedrooms: 2,
      bathrooms: 2,
      city: 'Bangalore',
      locality: 'Whitefield', // Different locality -> 50 for loc
      amenities: [], // 0 for amenities
      status: 'published',
    },
    {
      id: 'p-top',
      title: 'Indiranagar 2BHK',
      category: 'residential',
      sub_category: 'Apartment',
      listing_type: 'rent',
      price: 38000,
      area_sqft: 1300,
      bedrooms: 2,
      bathrooms: 2,
      city: 'Bangalore',
      locality: 'Indiranagar', // Exact locality -> 100
      amenities: ['Gym'], // Exact amenities -> 100
      status: 'published',
    },
  ]

  const ranked = rankRecommendations(properties, requirement)
  assert.equal(ranked.length, 2)
  assert.equal(ranked[0].property.id, 'p-top')
  assert.ok(ranked[0].score > ranked[1].score)
})

test('MCDM Missing Attributes & Mandatory Flags: Missing bedrooms never score as confirmed match and fail mandatory check', () => {
  assert.equal(scoreBedrooms(null, 2), 0)
  assert.equal(scoreBedrooms(undefined, 0), 0)

  const requirement = {
    transaction_type: 'rent',
    category: 'residential',
    property_type: 'Apartment',
    city: 'Chennai',
    locality: 'Adyar',
    max_budget: 45000,
    bedrooms: 2,
    min_area_sqft: 900,
    amenities: ['Parking'],
    mandatory_flags: { bedrooms: true, location: true, amenities: true },
  }

  const missingSpecsProperty = {
    id: 'p-missing-specs',
    title: 'Adyar Flat Missing Specs',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    price: 35000,
    area_sqft: null,
    bedrooms: null,
    city: 'Chennai',
    locality: 'Adyar',
    amenities: ['Parking'],
    status: 'published',
  }

  const evalMissing = evaluatePropertyMatch(missingSpecsProperty, requirement)
  assert.equal(evalMissing.criteriaScores.bedrooms, 0)
  assert.equal(evalMissing.isEligible, false)
  assert.ok(!evalMissing.matchedCriteria.includes('Bedrooms'))

  // With non-mandatory bedroom & no min_area_sqft, listing is eligible but Bedrooms stays unmatched
  const relaxedReq = {
    ...requirement,
    min_area_sqft: 0,
    mandatory_flags: { bedrooms: false, location: true, amenities: true },
  }
  const evalRelaxed = evaluatePropertyMatch(missingSpecsProperty, relaxedReq)
  assert.equal(evalRelaxed.isEligible, true)
  assert.equal(evalRelaxed.criteriaScores.bedrooms, 0)
  assert.ok(evalRelaxed.unmatchedCriteria.includes('Bedrooms (Not provided)'))
})

// ==========================================
// 3. REVERSE MATCHING TESTS
// ==========================================

test('Reverse Matching: Identifies matching customer requirements for owner property', () => {
  const ownerProperty = {
    id: 'prop-owner-1',
    title: '3BHK Apartment in OMR',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    price: 32000,
    area_sqft: 1500,
    bedrooms: 3,
    bathrooms: 3,
    city: 'Chennai',
    locality: 'OMR',
    amenities: ['Lift', 'Power Backup'],
    status: 'published',
  }

  const requirements = [
    {
      id: 'req-1',
      transaction_type: 'rent',
      category: 'residential',
      property_type: 'Apartment',
      city: 'Chennai',
      locality: 'OMR',
      max_budget: 35000,
      bedrooms: 3,
      amenities: ['Lift'],
    },
    {
      id: 'req-2',
      transaction_type: 'sale', // Incompatible: sale vs rent
      category: 'residential',
      city: 'Chennai',
      max_budget: 8000000,
    },
  ]

  const matched = rankMatchingRequirements(ownerProperty, requirements)
  assert.equal(matched.length, 1)
  assert.equal(matched[0].requirement.id, 'req-1')
  assert.ok(matched[0].score >= 90)
})

// ==========================================
// 4. SIMILARITY & DUPLICATE DETECTION TESTS
// ==========================================

test('Jaccard Similarity: Handles empty and identical sets accurately', () => {
  assert.equal(calculateJaccardSimilarity([], []), 1.0)
  assert.equal(calculateJaccardSimilarity(['Gym'], []), 0.0)
  assert.equal(calculateJaccardSimilarity(['Gym', 'Pool'], ['Pool', 'Gym']), 1.0)
  assert.equal(calculateJaccardSimilarity(['Gym', 'Pool'], ['Gym', 'Spa']), 1 / 3)
})

test('Similarity Detection: Flags near-identical listings as possible duplicates', () => {
  const listingA = {
    id: 'a1',
    title: 'Sunny 2BHK in Koramangala',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    price: 30000,
    area_sqft: 1200,
    bedrooms: 2,
    bathrooms: 2,
    city: 'Bangalore',
    locality: 'Koramangala',
    amenities: ['Gym', 'Security'],
    status: 'published',
  }

  const listingB = {
    id: 'b1',
    title: 'Koramangala 2BHK Flat',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    price: 30500,
    area_sqft: 1200,
    bedrooms: 2,
    bathrooms: 2,
    city: 'Bangalore',
    locality: 'Koramangala',
    amenities: ['Gym', 'Security'],
    status: 'published',
  }

  const comparison = compareProperties(listingA, listingB)
  assert.ok(comparison.overallSimilarity >= 85)
  assert.equal(comparison.isPossibleDuplicate, true)
  assert.ok(comparison.summary.includes('possible duplicate'))
})

test('Similarity Detection: Clearly separates disparate listings in different locations', () => {
  const listingA = {
    id: 'a1',
    title: 'Flat in Chennai',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    price: 25000,
    area_sqft: 1000,
    bedrooms: 2,
    bathrooms: 2,
    city: 'Chennai',
    locality: 'T Nagar',
    amenities: ['Lift'],
    status: 'published',
  }

  const listingB = {
    id: 'b2',
    title: 'Commercial Office in Mumbai',
    category: 'commercial',
    sub_category: 'Office',
    listing_type: 'sale',
    price: 15000000,
    area_sqft: 4000,
    bedrooms: 0,
    bathrooms: 2,
    city: 'Mumbai',
    locality: 'Bandra',
    amenities: ['Parking'],
    status: 'published',
  }

  const comparison = compareProperties(listingA, listingB)
  assert.ok(comparison.overallSimilarity < 40)
  assert.equal(comparison.isPossibleDuplicate, false)
})

// ==========================================
// 5. INTERVAL OVERLAP DETECTION TESTS
// ==========================================

test('Interval Overlap: Detects overlapping appointments (StartA < EndB AND StartB < EndA)', () => {
  // Appointment A: 10:00 to 11:00
  const apptA = {
    startTime: '2026-11-01T10:00:00.000Z',
    endTime: '2026-11-01T11:00:00.000Z',
  }

  // Appointment B: 10:30 to 11:30 (overlaps by 30 mins)
  const apptB = {
    startTime: '2026-11-01T10:30:00.000Z',
    endTime: '2026-11-01T11:30:00.000Z',
  }

  assert.equal(doIntervalsOverlap(apptA, apptB), true)
  assert.equal(doIntervalsOverlap(apptB, apptA), true)

  const conflictCheck = checkBookingConflict(apptB, [apptA])
  assert.equal(conflictCheck.hasConflict, true)
  assert.ok(conflictCheck.message.includes('Schedule conflict'))
})

test('Interval Overlap: Allows contiguous non-overlapping appointments (10:00-11:00 and 11:00-12:00)', () => {
  const apptA = {
    startTime: '2026-11-01T10:00:00.000Z',
    endTime: '2026-11-01T11:00:00.000Z',
  }

  const apptB = {
    startTime: '2026-11-01T11:00:00.000Z',
    endTime: '2026-11-01T12:00:00.000Z',
  }

  // Contiguous boundary is NOT an overlap (StartA < EndB [10 < 12] BUT StartB < EndA [11 < 11 is FALSE])
  assert.equal(doIntervalsOverlap(apptA, apptB), false)

  const conflictCheck = checkBookingConflict(apptB, [apptA])
  assert.equal(conflictCheck.hasConflict, false)
})

test('Interval Overlap: Rejects inverted time where start >= end', () => {
  const invalid = {
    startTime: '2026-11-01T12:00:00.000Z',
    endTime: '2026-11-01T11:00:00.000Z',
  }

  const conflictCheck = checkBookingConflict(invalid, [])
  assert.equal(conflictCheck.hasConflict, true)
  assert.ok(conflictCheck.message.includes('earlier than'))
})

// ==========================================
// 6. THREE-HOUR OWNER VISIT SCHEDULING BUFFER TESTS
// ==========================================

// Base reference: 2026-11-01 10:00 AM IST (04:30:00 UTC)
const APPT_10_00_AM_IST = '2026-11-01T04:30:00.000Z'
const APPT_11_00_AM_IST = '2026-11-01T05:30:00.000Z' // 1 hr diff
const APPT_12_00_PM_IST = '2026-11-01T06:30:00.000Z' // 2 hr diff
const APPT_12_59_PM_IST = '2026-11-01T07:29:00.000Z' // 2 hr 59 min diff (179 min)
const APPT_01_00_PM_IST = '2026-11-01T07:30:00.000Z' // Exactly 3 hr diff (180 min)
const APPT_04_00_PM_IST = '2026-11-01T10:30:00.000Z' // 6 hr diff

// Next day: 2026-11-02 10:00 AM IST
const APPT_NEXT_DAY_10_00_AM_IST = '2026-11-02T04:30:00.000Z'

test('3-Hour Buffer Rule 1: Customer A books 10:00 AM; Customer B tries 11:00 AM -> REJECT (1 hr diff)', () => {
  const existing = [{ id: 'appt-1', startTime: APPT_10_00_AM_IST, propertyId: 'prop-1' }]
  const result = checkThreeHourOwnerBuffer(APPT_11_00_AM_IST, existing)
  assert.equal(result.hasBufferConflict, true)
  assert.equal(result.timeDifferenceMinutes, 60)
  assert.ok(result.message.includes('Three-hour buffer conflict'))
})

test('3-Hour Buffer Rule 2: Customer A books 10:00 AM; Customer B tries 12:00 PM -> REJECT (2 hr diff)', () => {
  const existing = [{ id: 'appt-1', startTime: APPT_10_00_AM_IST, propertyId: 'prop-1' }]
  const result = checkThreeHourOwnerBuffer(APPT_12_00_PM_IST, existing)
  assert.equal(result.hasBufferConflict, true)
  assert.equal(result.timeDifferenceMinutes, 120)
})

test('3-Hour Buffer Rule 3: Customer A books 10:00 AM; Customer B tries 12:59 PM -> REJECT (179 mins < 180 mins)', () => {
  const existing = [{ id: 'appt-1', startTime: APPT_10_00_AM_IST, propertyId: 'prop-1' }]
  const result = checkThreeHourOwnerBuffer(APPT_12_59_PM_IST, existing)
  assert.equal(result.hasBufferConflict, true)
  assert.equal(result.timeDifferenceMinutes, 179)
})

test('3-Hour Buffer Rule 4: Customer A books 10:00 AM; Customer B tries 1:00 PM -> ALLOW (Exactly 180 mins)', () => {
  const existing = [{ id: 'appt-1', startTime: APPT_10_00_AM_IST, propertyId: 'prop-1' }]
  const result = checkThreeHourOwnerBuffer(APPT_01_00_PM_IST, existing)
  assert.equal(result.hasBufferConflict, false)
  assert.ok(result.message.includes('satisfies the three-hour'))
})

test('3-Hour Buffer Rule 5: Same owner, different calendar dates at 10:00 AM -> ALLOW', () => {
  const existing = [{ id: 'appt-1', startTime: APPT_10_00_AM_IST, propertyId: 'prop-1' }]
  const result = checkThreeHourOwnerBuffer(APPT_NEXT_DAY_10_00_AM_IST, existing)
  assert.equal(result.hasBufferConflict, false)
})

test('3-Hour Buffer Rule 6: Two different owners have appointments at 10:00 AM -> ALLOW (Owner isolation)', () => {
  // Owner 2 checks their own list of appointments (which is empty)
  const owner2Existing = []
  const result = checkThreeHourOwnerBuffer(APPT_10_00_AM_IST, owner2Existing)
  assert.equal(result.hasBufferConflict, false)
})

test('3-Hour Buffer Rule 7: Owner has two DIFFERENT properties; appointments too close together -> REJECT', () => {
  // Appointment at Property A at 10:00 AM; customer tries to book Property B at 11:30 AM
  const existing = [{ id: 'appt-prop-a', startTime: APPT_10_00_AM_IST, propertyId: 'prop-a' }]
  const bookingAtPropB = '2026-11-01T06:00:00.000Z' // 11:30 AM IST (90 mins later)
  const result = checkThreeHourOwnerBuffer(bookingAtPropB, existing)
  assert.equal(result.hasBufferConflict, true)
  assert.equal(result.timeDifferenceMinutes, 90)
})

test('3-Hour Buffer Rule 8: Cancelled booking releases slot -> ALLOW', () => {
  // In API and DB queries, cancelled bookings are filtered out (status NOT IN ('cancelled', 'rejected'))
  const activeBookings = [] // cancelled booking excluded
  const result = checkThreeHourOwnerBuffer(APPT_10_00_AM_IST, activeBookings)
  assert.equal(result.hasBufferConflict, false)
})

test('3-Hour Buffer Rule 9: Rescheduling ignores self-appointment ID when checking conflict', () => {
  // Updating existing appointment appt-1 from 10:00 AM to 10:00 AM (e.g. updating notes)
  const existing = [{ id: 'appt-1', startTime: APPT_10_00_AM_IST, propertyId: 'prop-1' }]
  const result = checkThreeHourOwnerBuffer(APPT_10_00_AM_IST, existing, 'appt-1')
  assert.equal(result.hasBufferConflict, false)
})

test('3-Hour Buffer Rule 10: 181 minutes apart -> ALLOW', () => {
  const APPT_01_01_PM_IST = '2026-11-01T07:31:00.000Z' // 1:01 PM IST (181 mins after 10:00 AM IST)
  const existing = [{ id: 'appt-1', startTime: APPT_10_00_AM_IST, propertyId: 'prop-1' }]
  const result = checkThreeHourOwnerBuffer(APPT_01_01_PM_IST, existing)
  assert.equal(result.hasBufferConflict, false)
  assert.ok(result.message.includes('satisfies the three-hour'))
})

test('3-Hour Buffer Rule 11: Rescheduled appointment still blocks conflicting bookings within 180 minutes', () => {
  // Rescheduled appointment at 10:00 AM IST remains an active slot holder; new booking at 12:00 PM IST -> REJECT
  const activeWithRescheduled = [
    { id: 'appt-resched-1', startTime: APPT_10_00_AM_IST, propertyId: 'prop-1', status: 'rescheduled' },
  ].filter((b) => ['pending', 'confirmed', 'rescheduled'].includes(b.status))

  const conflict = checkThreeHourOwnerBuffer(APPT_12_00_PM_IST, activeWithRescheduled)
  assert.equal(conflict.hasBufferConflict, true)

  // Moving an appointment to collide with another existing appointment -> REJECT
  const twoBookings = [
    { id: 'appt-a', startTime: APPT_10_00_AM_IST, propertyId: 'prop-1' },
    { id: 'appt-b', startTime: APPT_04_00_PM_IST, propertyId: 'prop-2' },
  ]
  const moveConflict = checkThreeHourOwnerBuffer(APPT_11_00_AM_IST, twoBookings, 'appt-b')
  assert.equal(moveConflict.hasBufferConflict, true)
})

test('3-Hour Buffer Rule 12: Concurrent booking attempts serialized per owner reject second conflicting booking', () => {
  const ownerBookings = []
  function trySerializedBook(ownerId, booking) {
    const bufferRes = checkThreeHourOwnerBuffer(booking.startTime, ownerBookings)
    if (bufferRes.hasBufferConflict) return { accepted: false, status: 409 }
    const overlapRes = checkBookingConflict(
      { startTime: booking.startTime, endTime: booking.endTime },
      ownerBookings.filter((b) => b.propertyId === booking.propertyId)
    )
    if (overlapRes.hasConflict) return { accepted: false, status: 409 }
    ownerBookings.push(booking)
    return { accepted: true, status: 200 }
  }

  const first = trySerializedBook('owner-1', {
    id: 'b-1',
    propertyId: 'prop-1',
    startTime: APPT_10_00_AM_IST,
    endTime: '2026-11-01T05:00:00.000Z',
  })
  const second = trySerializedBook('owner-1', {
    id: 'b-2',
    propertyId: 'prop-2',
    startTime: APPT_12_00_PM_IST,
    endTime: '2026-11-01T07:00:00.000Z',
  })

  assert.equal(first.accepted, true)
  assert.equal(second.accepted, false)
  assert.equal(second.status, 409)
  assert.equal(ownerBookings.length, 1)
})

