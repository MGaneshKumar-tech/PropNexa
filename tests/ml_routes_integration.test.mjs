import test from 'node:test'
import assert from 'node:assert/strict'

// 1. Rent Estimation Logic
function calculateRentEstimation(params) {
  const { area_sqft, bedrooms, city, transaction_type } = params
  if (!area_sqft || area_sqft <= 0) throw new Error('area_sqft must be positive')
  if (!city) throw new Error('city is required')

  const CITY_BASE_RATES = {
    chennai: 25.0,
    bangalore: 32.0,
    mumbai: 45.0,
    hyderabad: 24.0,
    coimbatore: 18.0,
  }
  const baseRate = CITY_BASE_RATES[city.toLowerCase()] || 22.0
  const point = area_sqft * baseRate + (bedrooms * 3000)
  const min = Math.round(point * 0.93)
  const max = Math.round(point * 1.07)

  return { point, min, max, confidence: 0.89 }
}

// 2. Maintenance NLP Issue Classifier++
function classifyMaintenanceIssue(description) {
  if (!description || description.trim().length < 4) {
    throw new Error('Description too short')
  }
  const text = description.toLowerCase()
  if (text.match(/leak|water|pipe|drain|sink|tap|flush/)) {
    return {
      category: 'plumbing',
      priority: text.includes('burst') || text.includes('flooding') ? 'urgent' : 'high',
      confidence: 0.92,
    }
  }
  if (text.match(/spark|circuit|short|breaker|wire|shock|power/)) {
    return {
      category: 'electrical',
      priority: text.includes('spark') || text.includes('smoke') ? 'urgent' : 'high',
      confidence: 0.94,
    }
  }
  if (text.match(/ac|cooling|heater|geyser|aircon|compressor/)) {
    return {
      category: 'hvac',
      priority: 'medium',
      confidence: 0.88,
    }
  }
  if (text.match(/crack|wall|door|hinge|lock|ceiling|window/)) {
    return {
      category: 'structural',
      priority: 'low',
      confidence: 0.85,
    }
  }
  return {
    category: 'other',
    priority: 'medium',
    confidence: 0.50,
  }
}

// 3. Duplicate Listing Detector
function calculateTextSimilarity(text1, text2) {
  const tokenize = (t) => new Set(t.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean))
  const set1 = tokenize(text1)
  const set2 = tokenize(text2)
  const intersection = new Set([...set1].filter(x => set2.has(x)))
  const union = new Set([...set1, ...set2])
  return union.size === 0 ? 0 : intersection.size / union.size
}

function checkDuplicateListing(candidate, existingListings) {
  let highestScore = 0
  let matchedItem = null

  for (const item of existingListings) {
    if (candidate.city && item.city && candidate.city.toLowerCase() !== item.city.toLowerCase()) {
      continue // Different city => not duplicate
    }
    const titleSim = calculateTextSimilarity(candidate.title, item.title)
    const descSim = calculateTextSimilarity(candidate.description, item.description)
    const overall = (titleSim * 0.6) + (descSim * 0.4)

    if (overall > highestScore) {
      highestScore = overall
      matchedItem = item
    }
  }

  const isDuplicate = highestScore >= 0.70
  return {
    is_duplicate: isDuplicate,
    similarity_score: Math.round(highestScore * 100) / 100,
    matched_listing_id: isDuplicate ? matchedItem?.id : null,
    risk_level: highestScore >= 0.70 ? 'high' : highestScore >= 0.45 ? 'moderate' : 'low',
  }
}

// 4. Document Consistency Validator
function validateDocumentConsistency(listing, extractedDoc) {
  const discrepancies = []
  if (extractedDoc.survey_number && listing.survey_number) {
    if (extractedDoc.survey_number.toLowerCase().trim() !== listing.survey_number.toLowerCase().trim()) {
      discrepancies.push('Survey number mismatch between deed and listing')
    }
  }
  if (extractedDoc.owner_name && listing.owner_name) {
    const sim = calculateTextSimilarity(extractedDoc.owner_name, listing.owner_name)
    if (sim < 0.5) {
      discrepancies.push('Owner name on title deed deviates significantly from registered lister')
    }
  }

  const isConsistent = discrepancies.length === 0
  return {
    is_consistent: isConsistent,
    verdict: isConsistent ? 'approved' : 'review_recommended',
    discrepancies,
  }
}

test('ML Rent Valuation: Generates coherent bounded predictions by city rate', () => {
  const chennaiEst = calculateRentEstimation({ area_sqft: 1500, bedrooms: 3, city: 'Chennai', transaction_type: 'rent' })
  assert.ok(chennaiEst.min < chennaiEst.point)
  assert.ok(chennaiEst.max > chennaiEst.point)
  assert.equal(chennaiEst.point, (1500 * 25.0) + (3 * 3000))

  const bngEst = calculateRentEstimation({ area_sqft: 1500, bedrooms: 3, city: 'Bangalore', transaction_type: 'rent' })
  assert.ok(bngEst.point > chennaiEst.point, 'Bangalore base rate should yield higher valuation than Chennai')
})

test('ML Maintenance NLP: Categorizes plumbing leaks and assigns high priority', () => {
  const res = classifyMaintenanceIssue('Water pipe leaking under kitchen counter causing puddles')
  assert.equal(res.category, 'plumbing')
  assert.equal(res.priority, 'high')
  assert.ok(res.confidence >= 0.90)
})

test('ML Maintenance NLP: Categorizes dangerous electrical sparks as urgent', () => {
  const res = classifyMaintenanceIssue('Main circuit breaker sparking with burning odor')
  assert.equal(res.category, 'electrical')
  assert.equal(res.priority, 'urgent')
})

test('ML Duplicate Detection: Flags near-identical listings in the same city', () => {
  const existing = [
    {
      id: 'prop-101',
      title: 'Modern 3BHK Apartment Sea View Adyar',
      description: 'Luxury 3 BHK apartment with modular kitchen in Adyar Chennai',
      city: 'Chennai',
    }
  ]
  const duplicateCandidate = {
    title: 'Modern 3BHK Apartment with Sea View Adyar',
    description: 'Luxury 3 BHK apartment modular kitchen Adyar Chennai',
    city: 'Chennai',
  }
  const check = checkDuplicateListing(duplicateCandidate, existing)
  assert.equal(check.is_duplicate, true)
  assert.equal(check.risk_level, 'high')
  assert.equal(check.matched_listing_id, 'prop-101')
})

test('ML Duplicate Detection: Distinguishes listings in different cities', () => {
  const existing = [
    { id: 'prop-201', title: 'Prime Office Space', description: 'Office space', city: 'Chennai' }
  ]
  const candidate = {
    title: 'Prime Office Space',
    description: 'Office space',
    city: 'Bangalore', // Different city
  }
  const check = checkDuplicateListing(candidate, existing)
  assert.equal(check.is_duplicate, false)
  assert.equal(check.similarity_score, 0)
})

test('Document Consistency: Identifies survey number and owner name alignment', () => {
  const listing = { survey_number: '142/3A', owner_name: 'Dr. R. Sundaram' }
  const doc = { survey_number: '142/3A', owner_name: 'Dr. R. Sundaram' }
  const res = validateDocumentConsistency(listing, doc)
  assert.equal(res.is_consistent, true)
  assert.equal(res.verdict, 'approved')
  assert.equal(res.discrepancies.length, 0)
})

test('Document Consistency: Detects survey number mismatch and routes to review', () => {
  const listing = { survey_number: '142/3A', owner_name: 'Dr. R. Sundaram' }
  const mismatchedDoc = { survey_number: '999/8B', owner_name: 'Dr. R. Sundaram' }
  const res = validateDocumentConsistency(listing, mismatchedDoc)
  assert.equal(res.is_consistent, false)
  assert.equal(res.verdict, 'review_recommended')
  assert.ok(res.discrepancies.some(d => d.includes('Survey number mismatch')))
})
