import test from 'node:test'
import assert from 'node:assert/strict'
import { propertySchema } from '../src/lib/validation/schemas.ts'

// Property listing validation schema checker
function validatePropertyCreationInput(input) {
  const errors = []
  if (!input.title || input.title.trim().length < 5) {
    errors.push('Title must be at least 5 characters')
  }
  if (!input.city || input.city.trim().length < 2) {
    errors.push('Valid city is required')
  }
  if (!input.area_sqft || input.area_sqft <= 0) {
    errors.push('Area in Sq.Ft must be positive')
  }
  if (!input.price || input.price <= 0) {
    errors.push('Price must be greater than zero')
  }
  const allowedCategories = ['residential', 'commercial', 'plots_land']
  if (!input.category || !allowedCategories.includes(input.category.toLowerCase())) {
    errors.push(`Category must be one of: ${allowedCategories.join(', ')}`)
  }
  const allowedTransactions = ['sale', 'rent', 'lease']
  if (!input.transaction_type || !allowedTransactions.includes(input.transaction_type.toLowerCase())) {
    errors.push(`Transaction type must be one of: ${allowedTransactions.join(', ')}`)
  }
  return { valid: errors.length === 0, errors }
}

test('API Validation: Rejects missing title or short title', () => {
  const res = validatePropertyCreationInput({ title: 'Hi', city: 'Chennai', area_sqft: 1200, price: 25000, category: 'residential', transaction_type: 'rent' })
  assert.equal(res.valid, false)
  assert.ok(res.errors.includes('Title must be at least 5 characters'))
})

test('API Validation: Rejects negative or zero area_sqft', () => {
  const res = validatePropertyCreationInput({ title: '2 BHK Luxury Apartment', city: 'Chennai', area_sqft: -100, price: 25000, category: 'residential', transaction_type: 'rent' })
  assert.equal(res.valid, false)
  assert.ok(res.errors.includes('Area in Sq.Ft must be positive'))
})

test('API Validation: Rejects invalid property categories', () => {
  const res = validatePropertyCreationInput({ title: '2 BHK Luxury Apartment', city: 'Chennai', area_sqft: 1200, price: 25000, category: 'unknown_category', transaction_type: 'rent' })
  assert.equal(res.valid, false)
  assert.ok(res.errors.some(e => e.includes('Category must be one of')))
})

test('API Validation: Accepts valid residential rental listing payload', () => {
  const res = validatePropertyCreationInput({
    title: '2 BHK Luxury Apartment in OMR',
    city: 'Chennai',
    area_sqft: 1250,
    price: 32000,
    category: 'residential',
    transaction_type: 'rent'
  })
  assert.equal(res.valid, true)
  assert.equal(res.errors.length, 0)
})

test('API Validation: Accepts valid commercial lease listing payload', () => {
  const res = validatePropertyCreationInput({
    title: 'IT Office Space in Whitefield',
    city: 'Bangalore',
    area_sqft: 4500,
    price: 225000,
    category: 'commercial',
    transaction_type: 'lease'
  })
  assert.equal(res.valid, true)
  assert.equal(res.errors.length, 0)
})

test('Zod propertySchema: Allows null/omitted optional specs while still rejecting negative/zero area_sqft', () => {
  const validMinimal = propertySchema.safeParse({
    title: 'Spacious Independent Residence',
    description: 'Clean well-ventilated home near schools and transit.',
    category: 'residential',
    sub_category: 'Independent House',
    listing_type: 'rent',
    price: 22000,
    address: '12 Anna Nagar Main Road',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600040',
    area_sqft: null,
    bedrooms: null,
    bathrooms: null,
    security_deposit: null,
    status: 'published',
  })
  assert.equal(validMinimal.success, true)

  const invalidArea = propertySchema.safeParse({
    title: 'Spacious Independent Residence',
    description: 'Clean well-ventilated home near schools and transit.',
    category: 'residential',
    sub_category: 'Independent House',
    listing_type: 'rent',
    price: 22000,
    address: '12 Anna Nagar Main Road',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600040',
    area_sqft: -50,
    status: 'draft',
  })
  assert.equal(invalidArea.success, false)
})
