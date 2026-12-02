import { z } from 'zod'

/**
 * PropNexa System-Wide Validation Schemas (Zod)
 * Validates all domain inputs on client and server to prevent invalid states, injection, and corruption.
 */

// 1. AUTHENTICATION & PROFILES
export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
})

export const registerSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  phone: z.string().trim().regex(/^[0-9+() -]{7,20}$/, 'Invalid phone number format').optional().or(z.literal('')),
  role: z.enum(['customer', 'owner']).default('customer'),
})

// 2. PROPERTY LISTING
export const propertySchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(150, 'Title is too long'),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(5000),
  category: z.enum(['residential', 'commercial', 'land', 'other']),
  sub_category: z.string().trim().min(2, 'Sub-category is required'),
  listing_type: z.enum(['sale', 'rent', 'lease']),
  price: z.number().positive('Price must be greater than zero'),
  security_deposit: z.number().nonnegative('Security deposit cannot be negative').optional().nullable(),
  area_sqft: z.number().int().positive('Area must be a positive integer').optional().nullable(),
  carpet_area: z.number().int().positive('Carpet area must be a positive integer').optional().nullable(),
  bedrooms: z.number().int().min(0, 'Bedrooms cannot be negative').optional().nullable(),
  bathrooms: z.number().int().min(0, 'Bathrooms cannot be negative').optional().nullable(),
  balconies: z.number().int().min(0).optional().nullable(),
  floor_number: z.number().int().min(0).optional().nullable(),
  total_floors: z.number().int().positive().optional().nullable(),
  furnishing: z.enum(['unfurnished', 'semi-furnished', 'fully-furnished']).optional().nullable(),
  parking: z.string().trim().max(100).optional().nullable(),
  building_age: z.string().trim().max(100).optional().nullable(),
  landmark: z.string().trim().max(200).optional().nullable(),
  monthly_maintenance: z.number().nonnegative().optional().nullable(),
  is_negotiable: z.boolean().optional().default(false),
  lease_duration: z.string().trim().max(100).optional().nullable(),
  address: z.string().trim().min(5, 'Address is required'),
  city: z.string().trim().min(2, 'City is required'),
  locality: z.string().trim().optional().or(z.literal('')),
  state: z.string().trim().min(2, 'State is required'),
  pincode: z.string().trim().regex(/^[0-9]{5,10}$/, 'Invalid postal code format'),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  amenities: z.array(z.string().trim()).default([]),
  verification_stage: z.enum(['identity_checked', 'evidence_submitted']).optional(),
  status: z.enum(['draft', 'published', 'paused', 'under_review', 'rejected', 'archived', 'sold', 'rented', 'leased', 'expired']).default('draft'),
  expires_at: z.string().datetime().optional().nullable(),
})

// 3. PROPERTY REQUIREMENTS (MCDM PREFERENCES)
export const propertyRequirementSchema = z.object({
  title: z.string().trim().optional().default('Search Preferences'),
  transaction_type: z.enum(['sale', 'rent', 'lease']),
  category: z.enum(['residential', 'commercial', 'land', 'other']),
  property_type: z.string().trim().optional().or(z.literal('')),
  city: z.string().trim().min(2, 'City is required'),
  locality: z.string().trim().optional().or(z.literal('')),
  min_budget: z.number().nonnegative('Minimum budget cannot be negative').default(0),
  max_budget: z.number().positive('Maximum budget must be greater than zero'),
  flexible_budget: z.boolean().default(false),
  bedrooms: z.number().int().min(0).default(0),
  bathrooms: z.number().int().min(0).default(0),
  min_area_sqft: z.number().int().nonnegative().default(0),
  amenities: z.array(z.string().trim()).default([]),
  is_active: z.boolean().default(true),
}).refine((data) => data.max_budget >= data.min_budget, {
  message: 'Maximum budget must be greater than or equal to minimum budget',
  path: ['max_budget'],
})

// 4. SAVED SEARCH
export const savedSearchSchema = z.object({
  name: z.string().trim().min(2, 'Search name is required'),
  criteria: z.record(z.string(), z.any()),
  notify_on_match: z.boolean().default(true),
})

// 5. ENQUIRIES & CHAT MESSAGES
export const enquirySchema = z.object({
  property_id: z.string().uuid('Invalid property ID'),
  recipient_id: z.string().uuid('Invalid recipient ID'),
  message: z.string().trim().min(5, 'Message must be at least 5 characters').max(2000),
  contact_phone: z.string().trim().optional().or(z.literal('')),
})

export const chatMessageSchema = z.object({
  conversation_id: z.string().uuid('Invalid conversation ID'),
  content: z.string().trim().min(1, 'Message cannot be empty').max(3000),
})

// 6. OFFERS & COUNTEROFFERS
export const offerSchema = z.object({
  property_id: z.string().uuid('Invalid property ID'),
  owner_id: z.string().uuid('Invalid owner ID').optional(),
  offer_amount: z.number().positive('Offer amount must be greater than zero'),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  is_anonymous_consented: z.boolean().default(false),
})

export const counterOfferSchema = z.object({
  offer_id: z.string().uuid('Invalid offer ID'),
  counter_amount: z.number().positive('Counter offer must be greater than zero'),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
})

// 7. VISIT SLOTS & BOOKINGS
export const visitSlotSchema = z.object({
  property_id: z.string().uuid('Invalid property ID'),
  start_time: z.string().datetime('Invalid start time format'),
  end_time: z.string().datetime('Invalid end time format'),
  is_available: z.boolean().default(true),
}).refine((data) => new Date(data.end_time) > new Date(data.start_time), {
  message: 'End time must be after start time',
  path: ['end_time'],
})

export const visitBookingSchema = z.object({
  property_id: z.string().uuid('Invalid property ID'),
  owner_id: z.string().uuid('Invalid owner ID').optional(),
  slot_id: z.string().uuid().optional().nullable(),
  start_time: z.string().datetime('Invalid start time format'),
  end_time: z.string().datetime('Invalid end time format'),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
}).refine((data) => new Date(data.end_time) > new Date(data.start_time), {
  message: 'Visit end time must be strictly after start time',
  path: ['end_time'],
})

// 8. PROPERTY REPORTS
export const propertyReportSchema = z.object({
  property_id: z.string().uuid('Invalid property ID'),
  reason: z.enum([
    'incorrect_info',
    'unavailable_property',
    'duplicate_listing',
    'inappropriate_content',
    'fraud_concern',
    'other',
  ]),
  description: z.string().trim().min(10, 'Please provide more details regarding your report (at least 10 characters)').max(2000),
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type PropertyInput = z.infer<typeof propertySchema>
export type PropertyRequirementInput = z.infer<typeof propertyRequirementSchema>
export type OfferInput = z.infer<typeof offerSchema>
export type CounterOfferInput = z.infer<typeof counterOfferSchema>
export type VisitSlotInput = z.infer<typeof visitSlotSchema>
export type VisitBookingInput = z.infer<typeof visitBookingSchema>
export type PropertyReportInput = z.infer<typeof propertyReportSchema>
