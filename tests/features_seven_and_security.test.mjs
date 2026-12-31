import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { DEFAULT_MCDM_WEIGHTS } from '../src/lib/algorithms/mcdmRecommendation.ts'
import {
  computeExplainableWsmMatch,
  hasMeaningfulMatchPreferences,
  normalizePreferencesFromQueryAndFilters,
} from '../src/lib/algorithms/explainableMatch.ts'
import { matchesSavedSearchCriteria } from '../src/lib/alerts/savedSearchAlerts.ts'

const LAND_PLOT_MADURAI = {
  id: '00000000-0000-0000-0000-000000000101',
  title: 'Prime Residential Plot in Anna Nagar Madurai',
  listing_type: 'sale',
  category: 'land',
  sub_category: 'Residential Plot',
  city: 'Madurai',
  locality: 'Anna Nagar',
  state: 'Tamil Nadu',
  price: 2400000,
  bedrooms: null,
  amenities: ['Corner Plot', 'Road Access', 'Water Supply'],
}

const HOUSE_RENT_OOTY = {
  id: '00000000-0000-0000-0000-000000000102',
  title: 'Misty Hills 3BHK Independent House',
  listing_type: 'rent',
  category: 'residential',
  sub_category: 'Independent House',
  city: 'Ooty',
  locality: 'Charring Cross',
  state: 'Tamil Nadu',
  price: 18000,
  bedrooms: 3,
  amenities: ['Parking', 'Garden', 'Power Backup'],
}

const HOUSE_MISSING_SPECS = {
  id: '00000000-0000-0000-0000-000000000103',
  title: 'Budget Independent House',
  listing_type: 'rent',
  category: 'residential',
  sub_category: 'Independent House',
  city: 'Madurai',
  locality: 'KK Nagar',
  state: 'Tamil Nadu',
  price: 14000,
  bedrooms: undefined,
  amenities: [],
}

test('Features 3 & 6: WSM weights preserve 30/30/15/15/10 and never fabricate score without preferences', () => {
  assert.deepEqual(DEFAULT_MCDM_WEIGHTS, {
    location: 0.3,
    budget: 0.3,
    propertyType: 0.15,
    bedrooms: 0.15,
    amenities: 0.1,
  })
  const weightSum =
    DEFAULT_MCDM_WEIGHTS.location +
    DEFAULT_MCDM_WEIGHTS.budget +
    DEFAULT_MCDM_WEIGHTS.propertyType +
    DEFAULT_MCDM_WEIGHTS.bedrooms +
    DEFAULT_MCDM_WEIGHTS.amenities
  assert.equal(Math.round(weightSum * 100), 100)

  assert.equal(hasMeaningfulMatchPreferences({}), false)
  assert.equal(hasMeaningfulMatchPreferences({ q: '   ' }), false)

  const emptyResult = computeExplainableWsmMatch(LAND_PLOT_MADURAI, {})
  assert.equal(emptyResult.hasMeaningfulPreferences, false)
  assert.equal(emptyResult.score, 0)
})

test('Features 3 & 6: Match percentage never overrides strict category or transaction-type filters', () => {
  const landPrefs = normalizePreferencesFromQueryAndFilters({
    category: 'land',
    listing_type: 'sale',
    city: 'Ooty',
    max_price: 5000000,
  })

  // Even if location & budget look compatible, residential house must NOT score for land search
  const mismatch = computeExplainableWsmMatch(HOUSE_RENT_OOTY, landPrefs)
  assert.equal(mismatch.hasMeaningfulPreferences, true)
  assert.equal(mismatch.isStrictFilterMatch, false)
  assert.equal(mismatch.score, 0)

  // Matching Madurai land plot within 30L budget scores strongly with exact criterion points
  const maduraiPrefs = normalizePreferencesFromQueryAndFilters({
    q: 'Buy land in Madurai under 30 lakh',
  })
  const exactLand = computeExplainableWsmMatch(LAND_PLOT_MADURAI, maduraiPrefs)
  assert.equal(exactLand.isStrictFilterMatch, true)
  assert.ok(exactLand.score >= 85, `Expected high WSM match score, got ${exactLand.score}`)

  const totalEarned = exactLand.contributions.reduce((acc, c) => acc + c.earnedPoints, 0)
  const totalMax = exactLand.contributions.reduce((acc, c) => acc + c.maxPoints, 0)
  assert.equal(totalMax, 100)
  assert.ok(totalEarned >= 80 && totalEarned <= 100)

  // Missing bedrooms must NOT be treated as a confirmed bedroom match
  const bedPrefs = normalizePreferencesFromQueryAndFilters({
    category: 'residential',
    sub_category: 'Independent House',
    listing_type: 'rent',
    city: 'Madurai',
    bedrooms: 3,
    max_price: 20000,
  })
  const missingBedMatch = computeExplainableWsmMatch(HOUSE_MISSING_SPECS, bedPrefs)
  const bedRow = missingBedMatch.contributions.find((c) => c.key === 'bedrooms')
  assert.ok(bedRow)
  assert.equal(bedRow.earnedPoints, 0)
  assert.equal(bedRow.percentScore, 0)
})

test('Feature 2: Saved search criteria matcher enforces strict AND filters for property alerts', () => {
  const savedCriteria = {
    category: 'land',
    listing_type: 'sale',
    city: 'Madurai',
    max_price: 3000000,
  }

  assert.equal(
    matchesSavedSearchCriteria(
      {
        id: 'p1',
        owner_id: 'owner-1',
        title: 'Anna Nagar Residential Plot',
        category: 'land',
        sub_category: 'Residential Plot',
        listing_type: 'sale',
        price: 2500000,
        city: 'Madurai',
        locality: 'Anna Nagar',
        status: 'published',
      },
      savedCriteria
    ),
    true
  )

  // Non-published (draft/under_review) property must never alert
  assert.equal(
    matchesSavedSearchCriteria(
      {
        id: 'p1-draft',
        owner_id: 'owner-1',
        title: 'Draft Plot Madurai',
        category: 'land',
        sub_category: 'Residential Plot',
        listing_type: 'sale',
        price: 2500000,
        city: 'Madurai',
        status: 'under_review',
      },
      savedCriteria
    ),
    false
  )

  // Wrong category (Independent House instead of Land) must not alert
  assert.equal(
    matchesSavedSearchCriteria(
      {
        id: 'p2',
        owner_id: 'owner-1',
        title: 'Anna Nagar House',
        category: 'residential',
        sub_category: 'Independent House',
        listing_type: 'sale',
        price: 2500000,
        city: 'Madurai',
        status: 'published',
      },
      savedCriteria
    ),
    false
  )

  // Over budget must not alert
  assert.equal(
    matchesSavedSearchCriteria(
      {
        id: 'p3',
        owner_id: 'owner-1',
        title: 'Expensive Plot Madurai',
        category: 'land',
        sub_category: 'Residential Plot',
        listing_type: 'sale',
        price: 4500000,
        city: 'Madurai',
        status: 'published',
      },
      savedCriteria
    ),
    false
  )

  // Wrong transaction type must not alert
  assert.equal(
    matchesSavedSearchCriteria(
      {
        id: 'p4',
        owner_id: 'owner-1',
        title: 'Lease Land Madurai',
        category: 'land',
        sub_category: 'Commercial Land',
        listing_type: 'lease',
        price: 200000,
        city: 'Madurai',
        status: 'published',
      },
      savedCriteria
    ),
    false
  )
})

test('Features 1, 4, 5, 7 & Security: Route guards, compare limit, share privacy, and zero Demo customer labels', () => {
  const compareProvider = fs.readFileSync(
    path.join(process.cwd(), 'src/components/providers/CompareProvider.tsx'),
    'utf8'
  )
  const compareModal = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ui/CompareModal.tsx'),
    'utf8'
  )
  const shareControl = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ui/SharePropertyControl.tsx'),
    'utf8'
  )
  const recentRoute = fs.readFileSync(
    path.join(process.cwd(), 'src/app/api/recently-viewed/route.ts'),
    'utf8'
  )
  const savedSearchRoute = fs.readFileSync(
    path.join(process.cwd(), 'src/app/api/saved-searches/route.ts'),
    'utf8'
  )
  const alertService = fs.readFileSync(
    path.join(process.cwd(), 'src/lib/alerts/savedSearchAlerts.ts'),
    'utf8'
  )
  const migration10 = fs.readFileSync(
    path.join(process.cwd(), 'supabase/migrations/10_saved_search_alerts_and_recent_views.sql'),
    'utf8'
  )
  const propertyCard = fs.readFileSync(
    path.join(process.cwd(), 'src/components/ui/PropertyCard.tsx'),
    'utf8'
  )

  // Feature 1: 2-4 comparison limit, visible card CTA, dock actions & Not specified handling
  assert.match(compareProvider, /MAX_COMPARE_ITEMS\s*=\s*4/)
  assert.match(compareProvider, /You can compare up to \$\{MAX_COMPARE_ITEMS\} properties at a time/)
  assert.match(compareProvider, /Compare Side-by-Side/)
  assert.match(compareProvider, /Full View/)
  assert.match(compareProvider, /Clear All/)
  assert.match(compareModal, /Not specified/)
  assert.match(compareModal, /PropertyComparisonTable/)
  assert.match(propertyCard, /<Layers\b/)
  assert.match(propertyCard, /Added to Compare/)
  assert.match(propertyCard, /View Details/)

  // Feature 5: Public share link only, no owner PII or contact leak
  assert.match(shareControl, /navigator\.share/)
  assert.match(shareControl, /wa\.me/)
  assert.doesNotMatch(shareControl, /owner_email|owner_phone|phone_number/)

  // Feature 4 & Feature 2: Strict auth & viewer/user scoping + duplicate prevention
  assert.match(recentRoute, /requireAuth/)
  assert.match(recentRoute, /viewer_id/)
  assert.match(savedSearchRoute, /requireAuth/)
  assert.match(alertService, /saved_search_alerts/)
  assert.match(alertService, /owner_id/)
  assert.match(migration10, /UNIQUE\s*\(\s*saved_search_id\s*,\s*property_id\s*,\s*alert_kind\s*\)/i)
  assert.match(migration10, /ENABLE ROW LEVEL SECURITY/i)

  // No visible Demo labels on customer property card
  assert.doesNotMatch(propertyCard, />Demo<|Demo Listing|Demo Property|Sample Listing/)
})
