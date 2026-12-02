import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

// Simulation of Supabase Authorization Guard and Security Logic
function evaluateAdminRouteAccess(role) {
  if (!role || role !== 'admin') {
    return { allowed: false, redirect: '/login?error=UnauthorizedAccess' }
  }
  return { allowed: true }
}

function evaluateListingStateTransition(currentRole, targetStatus, targetVerificationStage) {
  // Owners cannot self-approve listings to published or approved
  if (currentRole === 'owner') {
    if (targetStatus === 'published' || targetVerificationStage === 'approved') {
      return {
        allowed: false,
        error: 'Security Violation: Owners cannot self-approve listings. Admin moderation required.'
      }
    }
  }
  if (currentRole === 'admin') {
    return { allowed: true }
  }
  return { allowed: false, error: 'Unauthorized role' }
}

function evaluateApplicationStateTransition(currentRole, targetStatus) {
  // Applicants (customers) cannot self-approve applications
  if (currentRole === 'customer') {
    if (targetStatus === 'approved') {
      return {
        allowed: false,
        error: 'Security Violation: Applicants cannot self-approve rental applications.'
      }
    }
  }
  // Property owners or platform admins can approve
  if (currentRole === 'owner' || currentRole === 'admin') {
    return { allowed: true }
  }
  return { allowed: false, error: 'Unauthorized role' }
}

// Simulation of Anti-Self-Application check
function evaluateApplicationSubmission(applicantId, propertyOwnerId) {
  if (applicantId && propertyOwnerId && applicantId === propertyOwnerId) {
    return {
      allowed: false,
      error: 'Security Violation: Property owners cannot submit applications to their own listings.',
    }
  }
  return { allowed: true }
}

// Simulation of Profile Role Escalation Guard
function evaluateProfileRoleUpdate(actingRole, currentTargetRole, requestedNewRole) {
  if (currentTargetRole !== requestedNewRole) {
    if (actingRole !== 'admin') {
      return {
        allowed: false,
        error: 'Security Violation: Users cannot alter their account privileges or role.',
      }
    }
  }
  return { allowed: true }
}

// Simulation of Registration Role Sanitization
function sanitizeRegistrationRole(requestedRole) {
  const clean = String(requestedRole || '').toLowerCase().trim()
  if (clean === 'owner') return 'owner'
  return 'customer' // Clamps 'admin', null, or malicious values to customer
}

// Simulation of Role-Aware Property Details Action Decisions
function resolvePropertyActions(currentUser, property) {
  const isOwner = Boolean(currentUser && property.owner_id && currentUser.id === property.owner_id)
  const isAdmin = currentUser?.role === 'admin'

  if (isOwner) {
    return {
      canEdit: true,
      canManageApplications: true,
      canApply: false,
      canContactOwner: false,
      mode: 'owner_controls',
    }
  }

  if (isAdmin) {
    return {
      canEdit: false,
      canManageApplications: false,
      canApply: false,
      canModerate: true,
      mode: 'admin_controls',
    }
  }

  // Customer / Visitor
  const isSale = property.listing_type === 'sale'
  return {
    canEdit: false,
    canManageApplications: false,
    canApply: !isSale, // Sale listings do NOT show rental application actions
    canInquire: true,
    mode: isSale ? 'sale_enquiry' : 'rental_application',
  }
}

test('Security & Role Permissions: Admin route guard enforces strict role=admin', () => {
  assert.equal(evaluateAdminRouteAccess(null).allowed, false)
  assert.equal(evaluateAdminRouteAccess('customer').allowed, false)
  assert.equal(evaluateAdminRouteAccess('owner').allowed, false)
  assert.equal(evaluateAdminRouteAccess('guest').allowed, false)
  assert.equal(evaluateAdminRouteAccess('admin').allowed, true)
})

test('Security & RLS: Owner cannot self-approve listing to published', () => {
  const result = evaluateListingStateTransition('owner', 'published', 'submitted')
  assert.equal(result.allowed, false)
  assert.match(result.error, /Owners cannot self-approve/i)
})

test('Security & RLS: Owner cannot self-approve verification stage to approved', () => {
  const result = evaluateListingStateTransition('owner', 'draft', 'approved')
  assert.equal(result.allowed, false)
  assert.match(result.error, /Owners cannot self-approve/i)
})

test('Security & RLS: Admin can transition listing to published and approved', () => {
  const result = evaluateListingStateTransition('admin', 'published', 'approved')
  assert.equal(result.allowed, true)
})

test('Security & RLS: Applicant cannot self-approve their own rental application', () => {
  const result = evaluateApplicationStateTransition('customer', 'approved')
  assert.equal(result.allowed, false)
  assert.match(result.error, /Applicants cannot self-approve/i)
})

test('Security & RLS: Property owner can approve incoming customer application', () => {
  const result = evaluateApplicationStateTransition('owner', 'approved')
  assert.equal(result.allowed, true)
})

test('Security & Anti-Fraud: Owner cannot submit rental/lease application to their own property', () => {
  const ownerId = 'user-owner-123'
  const blockedAttempt = evaluateApplicationSubmission(ownerId, ownerId)
  assert.equal(blockedAttempt.allowed, false)
  assert.match(blockedAttempt.error, /cannot submit applications to their own listings/i)

  const distinctCustomer = evaluateApplicationSubmission('user-customer-456', ownerId)
  assert.equal(distinctCustomer.allowed, true)
})

test('Security & Anti-Escalation: Users cannot self-promote to admin via profile update', () => {
  const customerAttempt = evaluateProfileRoleUpdate('customer', 'customer', 'admin')
  assert.equal(customerAttempt.allowed, false)
  assert.match(customerAttempt.error, /Users cannot alter their account privileges/i)

  const ownerAttempt = evaluateProfileRoleUpdate('owner', 'owner', 'admin')
  assert.equal(ownerAttempt.allowed, false)

  const adminAction = evaluateProfileRoleUpdate('admin', 'customer', 'owner')
  assert.equal(adminAction.allowed, true)
})

test('Security & Registration: Public registration strictly clamps admin requests to customer', () => {
  assert.equal(sanitizeRegistrationRole('admin'), 'customer')
  assert.equal(sanitizeRegistrationRole('ADMIN'), 'customer')
  assert.equal(sanitizeRegistrationRole('superuser'), 'customer')
  assert.equal(sanitizeRegistrationRole('owner'), 'owner')
  assert.equal(sanitizeRegistrationRole('customer'), 'customer')
  assert.equal(sanitizeRegistrationRole(null), 'customer')
})

test('Role-Aware Details: Owner viewing own property sees management actions, not apply button', () => {
  const ownerUser = { id: 'user-101', role: 'owner' }
  const ownProperty = { id: 'prop-1', owner_id: 'user-101', listing_type: 'rent' }

  const actions = resolvePropertyActions(ownerUser, ownProperty)
  assert.equal(actions.canEdit, true)
  assert.equal(actions.canManageApplications, true)
  assert.equal(actions.canApply, false)
  assert.equal(actions.canContactOwner, false)
  assert.equal(actions.mode, 'owner_controls')
})

test('Role-Aware Details: Sale listing hides rental application actions and shows seller contact', () => {
  const customerUser = { id: 'cust-202', role: 'customer' }
  const saleProperty = { id: 'prop-sale-1', owner_id: 'owner-999', listing_type: 'sale' }

  const actions = resolvePropertyActions(customerUser, saleProperty)
  assert.equal(actions.canApply, false)
  assert.equal(actions.canInquire, true)
  assert.equal(actions.mode, 'sale_enquiry')
})

test('Role-Aware Details: Eligible customer on rental listing sees rental application button', () => {
  const customerUser = { id: 'cust-202', role: 'customer' }
  const rentProperty = { id: 'prop-rent-1', owner_id: 'owner-999', listing_type: 'rent' }

  const actions = resolvePropertyActions(customerUser, rentProperty)
  assert.equal(actions.canApply, true)
  assert.equal(actions.canInquire, true)
  assert.equal(actions.mode, 'rental_application')
})

// ========================================================
// SIMULATION & VERIFICATION FOR MIGRATION 06 LOGIC
// ========================================================

function generateAnonymousLabel(idx) {
  if (idx < 26) {
    return `Customer ${String.fromCharCode(65 + idx)}`
  } else if (idx < 702) {
    const first = String.fromCharCode(64 + Math.floor(idx / 26))
    const second = String.fromCharCode(65 + (idx % 26))
    return `Customer ${first}${second}`
  }
  return `Customer ${idx + 1}`
}

function evaluatePublicPropertyTransparency(property, offers = []) {
  // 1. Nonexistent property
  if (!property) {
    return {
      enabled: false,
      message: 'Property listing not found.',
    }
  }

  // 2. Inactive, unapproved, draft, or expired listing
  const isExpired = property.expires_at ? new Date(property.expires_at) < new Date() : false
  if (property.status !== 'published' || isExpired) {
    return {
      enabled: false,
      message: 'Offer transparency is not active for this listing.',
    }
  }

  // 3. Owner visibility flag
  if (!property.show_offers_and_interests) {
    return {
      enabled: false,
      message: 'Owner has disabled public offer transparency for this listing.',
    }
  }

  // 4. Filter active, explicitly consented offers ONLY (never count conversations, visits, saved_properties, or unconsented offers)
  const eligibleConsentedOffers = offers.filter(
    (o) => ['pending', 'countered'].includes(o.status) && o.is_anonymous_consented === true
  )

  // 5. Aggregate to one highest eligible consented offer per unique customer_id
  const perCustomerMap = new Map()
  for (const offer of eligibleConsentedOffers) {
    const cid = offer.customer_id
    const createdAt = offer.created_at || '2026-11-01T10:00:00Z'
    const existing = perCustomerMap.get(cid)
    if (
      !existing ||
      offer.offer_amount > existing.offer_amount ||
      (offer.offer_amount === existing.offer_amount && createdAt < existing.created_at)
    ) {
      perCustomerMap.set(cid, {
        customer_id: cid,
        offer_amount: offer.offer_amount,
        created_at: createdAt,
      })
    }
  }

  const orderedDistinctOffers = Array.from(perCustomerMap.values()).sort((a, b) => {
    if (b.offer_amount !== a.offer_amount) return b.offer_amount - a.offer_amount
    if (a.created_at !== b.created_at) return a.created_at.localeCompare(b.created_at)
    return String(a.customer_id).localeCompare(String(b.customer_id))
  })

  const anonymousOffers = orderedDistinctOffers.map((o, idx) => ({
    rank: idx + 1,
    label: generateAnonymousLabel(idx),
    amount: o.offer_amount,
    created_at: o.created_at,
  }))

  const highestOffer = anonymousOffers.length > 0 ? anonymousOffers[0].amount : null

  return {
    enabled: true,
    interest_count: perCustomerMap.size,
    active_offers_count: anonymousOffers.length,
    highest_offer: highestOffer,
    highest_active_offer: highestOffer,
    offers: anonymousOffers,
    anonymous_offers: anonymousOffers,
  }
}

function evaluateAuthTriggerConflictHandling(existingProfile, newAuthMetadata) {
  // Simulates handle_new_user() trigger on auth.users INSERT
  const requestedRole = String(newAuthMetadata?.role || 'customer').toLowerCase().trim()
  const assignedRole = requestedRole === 'owner' ? 'owner' : 'customer'

  if (!existingProfile) {
    // New profile inserted
    return {
      id: newAuthMetadata.id,
      email: newAuthMetadata.email,
      full_name: newAuthMetadata.full_name || newAuthMetadata.email.split('@')[0],
      phone: newAuthMetadata.phone || null,
      role: assignedRole,
    }
  }

  // ON CONFLICT (id) DO UPDATE
  // Updates email, full_name, phone, but PRESERVES existing role!
  return {
    ...existingProfile,
    email: newAuthMetadata.email,
    full_name: newAuthMetadata.full_name || existingProfile.full_name,
    phone: newAuthMetadata.phone || existingProfile.phone,
    role: existingProfile.role, // Unchanged!
  }
}

test('Offer Transparency: Returns disabled when owner toggles show_offers_and_interests off', () => {
  const prop = { id: 'p-1', status: 'published', show_offers_and_interests: false }
  const result = evaluatePublicPropertyTransparency(prop, [{ offer_amount: 50000, is_anonymous_consented: true, status: 'pending' }])
  assert.equal(result.enabled, false)
  assert.match(result.message, /Owner has disabled/i)
  assert.equal(result.offers, undefined)
})

test('Offer Transparency: Returns enabled with empty offers when enabled but no consented offers exist', () => {
  const prop = { id: 'p-1', status: 'published', show_offers_and_interests: true }
  const result = evaluatePublicPropertyTransparency(prop, [])
  assert.equal(result.enabled, true)
  assert.equal(result.active_offers_count, 0)
  assert.equal(result.highest_offer, null)
  assert.deepEqual(result.offers, [])
  assert.equal(result.interest_count, 0)
})

test('Offer Transparency: Only active, consented offers are publicly shown', () => {
  const prop = { id: 'p-1', status: 'published', show_offers_and_interests: true }
  const offers = [
    { customer_id: 'c-1', customer_name: 'John Doe', offer_amount: 60000, status: 'pending', is_anonymous_consented: true },
    { customer_id: 'c-2', customer_name: 'Secret Buyer', offer_amount: 70000, status: 'pending', is_anonymous_consented: false }, // Private!
    { customer_id: 'c-3', customer_name: 'Jane Doe', offer_amount: 55000, status: 'rejected', is_anonymous_consented: true }, // Inactive!
    { customer_id: 'c-4', customer_name: 'Bob Smith', offer_amount: 65000, status: 'countered', is_anonymous_consented: true },
  ]

  const result = evaluatePublicPropertyTransparency(prop, offers)
  assert.equal(result.enabled, true)
  assert.equal(result.active_offers_count, 2) // Only 65000 and 60000
  assert.equal(result.highest_offer, 65000)

  // Verify privacy: Zero PII
  for (const offer of result.offers) {
    assert.equal(offer.customer_id, undefined)
    assert.equal(offer.customer_name, undefined)
    assert.match(offer.label, /^Customer [A-Z]+$/)
  }
})

test('Offer Transparency: Rejects inactive, draft, or expired properties', () => {
  const draftProp = { id: 'p-draft', status: 'draft', show_offers_and_interests: true }
  assert.equal(evaluatePublicPropertyTransparency(draftProp).enabled, false)

  const reviewProp = { id: 'p-review', status: 'under_review', show_offers_and_interests: true }
  assert.equal(evaluatePublicPropertyTransparency(reviewProp).enabled, false)

  const expiredProp = { id: 'p-exp', status: 'published', expires_at: '2020-01-01T00:00:00Z', show_offers_and_interests: true }
  assert.equal(evaluatePublicPropertyTransparency(expiredProp).enabled, false)
})

test('Offer Transparency: Rejects invalid or nonexistent property ID', () => {
  const result = evaluatePublicPropertyTransparency(null)
  assert.equal(result.enabled, false)
  assert.match(result.message, /not found/i)
})

test('Offer Transparency: Anonymous labels scale cleanly past 26 offers without bracket characters', () => {
  assert.equal(generateAnonymousLabel(0), 'Customer A')
  assert.equal(generateAnonymousLabel(25), 'Customer Z')
  assert.equal(generateAnonymousLabel(26), 'Customer AA')
  assert.equal(generateAnonymousLabel(27), 'Customer AB')
  assert.equal(generateAnonymousLabel(51), 'Customer AZ')
  assert.equal(generateAnonymousLabel(52), 'Customer BA')
})

test('Offer Transparency: Interest count uses consented eligible offers only and ignores unconsented or inactive offers', () => {
  const prop = { id: 'p-1', status: 'published', show_offers_and_interests: true }
  const offers = [
    { customer_id: 'cust-1', offer_amount: 50000, status: 'pending', is_anonymous_consented: true },
    { customer_id: 'cust-2', offer_amount: 55000, status: 'countered', is_anonymous_consented: true },
    { customer_id: 'cust-3', offer_amount: 60000, status: 'pending', is_anonymous_consented: false }, // No consent!
    { customer_id: 'cust-4', offer_amount: 62000, status: 'withdrawn', is_anonymous_consented: true }, // Inactive!
    { customer_id: 'cust-5', offer_amount: 64000, status: 'accepted', is_anonymous_consented: true }, // Excluded from pending/countered!
  ]

  const result = evaluatePublicPropertyTransparency(prop, offers)
  assert.equal(result.interest_count, 2)
  assert.equal(result.active_offers_count, 2)
  assert.equal(result.highest_offer, 55000)
})

test('Offer Transparency: Multiple consented offers from one customer aggregate to their single highest offer', () => {
  const prop = { id: 'p-1', status: 'published', show_offers_and_interests: true }
  const offers = [
    { customer_id: 'cust-1', offer_amount: 50000, status: 'pending', is_anonymous_consented: true, created_at: '2026-11-01T10:00:00Z' },
    { customer_id: 'cust-1', offer_amount: 58000, status: 'countered', is_anonymous_consented: true, created_at: '2026-11-02T10:00:00Z' },
    { customer_id: 'cust-2', offer_amount: 54000, status: 'pending', is_anonymous_consented: true, created_at: '2026-11-01T12:00:00Z' },
  ]

  const result = evaluatePublicPropertyTransparency(prop, offers)
  assert.equal(result.interest_count, 2)
  assert.equal(result.active_offers_count, 2)
  assert.equal(result.highest_offer, 58000)
  assert.deepEqual(
    result.offers.map((o) => ({ rank: o.rank, label: o.label, amount: o.amount })),
    [
      { rank: 1, label: 'Customer A', amount: 58000 },
      { rank: 2, label: 'Customer B', amount: 54000 },
    ]
  )
})

test('Auth Trigger: Conflict handling updates profile metadata without escalating or altering existing role', () => {
  const existingOwner = {
    id: 'user-owner-1',
    email: 'owner@propnexa.local',
    full_name: 'Original Owner Name',
    phone: '+919876543210',
    role: 'owner',
  }

  const incomingUpdate = {
    id: 'user-owner-1',
    email: 'newemail@propnexa.local',
    full_name: 'Updated Name',
    phone: '+919999999999',
    role: 'customer', // Attempted re-auth with customer role
  }

  const updatedProfile = evaluateAuthTriggerConflictHandling(existingOwner, incomingUpdate)
  assert.equal(updatedProfile.email, 'newemail@propnexa.local')
  assert.equal(updatedProfile.full_name, 'Updated Name')
  assert.equal(updatedProfile.phone, '+919999999999')
  assert.equal(updatedProfile.role, 'owner') // Preserved!
})

test('Auth Trigger: Customer versus owner role security clamps malicious roles', () => {
  const adminAttempt = evaluateAuthTriggerConflictHandling(null, {
    id: 'u-1',
    email: 'hacker@example.com',
    role: 'admin',
  })
  assert.equal(adminAttempt.role, 'customer')

  const ownerAttempt = evaluateAuthTriggerConflictHandling(null, {
    id: 'u-2',
    email: 'realowner@example.com',
    role: 'owner',
  })
  assert.equal(ownerAttempt.role, 'owner')

  const customerAttempt = evaluateAuthTriggerConflictHandling(null, {
    id: 'u-3',
    email: 'buyer@example.com',
    role: 'customer',
  })
  assert.equal(customerAttempt.role, 'customer')
})

// Simulation of Single Administrator Bootstrap
function evaluateAdminBootstrap({
  existingAdminCount,
  requestedEmail,
  providedSecret,
  requiredSecret,
  serviceRoleKey = 'srv-role-secret-example',
  targetProfileExists,
}) {
  if (!requiredSecret || !serviceRoleKey) {
    return {
      status: 403,
      error: 'Admin bootstrap is locked. Both ADMIN_BOOTSTRAP_SECRET and SUPABASE_SERVICE_ROLE_KEY are required.',
    }
  }
  if (!providedSecret || providedSecret === serviceRoleKey || providedSecret !== requiredSecret) {
    return { status: 401, error: 'Unauthorized: Invalid or missing admin bootstrap secret' }
  }
  if (existingAdminCount > 0) {
    return { status: 409, error: 'Administrator account already established. System enforces exactly one platform administrator.' }
  }
  if (!targetProfileExists) {
    return { status: 404, error: 'User not found in profiles' }
  }
  return { status: 200, success: true, newAdminEmail: requestedEmail }
}

test('Admin Bootstrap: Allows first admin creation when count is zero, service key present, and secret matches', () => {
  const result = evaluateAdminBootstrap({
    existingAdminCount: 0,
    requestedEmail: 'admin@propnexa.com',
    targetProfileExists: true,
    requiredSecret: 'my-secret',
    serviceRoleKey: 'srv-role-secret-example',
    providedSecret: 'my-secret',
  })
  assert.equal(result.status, 200)
  assert.equal(result.success, true)
})

test('Admin Bootstrap: Locks endpoint if ADMIN_BOOTSTRAP_SECRET or SUPABASE_SERVICE_ROLE_KEY is missing', () => {
  const noBootstrapSecret = evaluateAdminBootstrap({
    existingAdminCount: 0,
    requestedEmail: 'admin@propnexa.com',
    targetProfileExists: true,
    requiredSecret: null,
    serviceRoleKey: 'srv-role-secret-example',
    providedSecret: 'something',
  })
  assert.equal(noBootstrapSecret.status, 403)
  assert.match(noBootstrapSecret.error, /locked/)

  const noServiceRoleKey = evaluateAdminBootstrap({
    existingAdminCount: 0,
    requestedEmail: 'admin@propnexa.com',
    targetProfileExists: true,
    requiredSecret: 'my-secret',
    serviceRoleKey: null,
    providedSecret: 'my-secret',
  })
  assert.equal(noServiceRoleKey.status, 403)
  assert.match(noServiceRoleKey.error, /locked/)
})

test('Admin Bootstrap: Rejects unregistered target email before promotion', () => {
  const unregistered = evaluateAdminBootstrap({
    existingAdminCount: 0,
    requestedEmail: 'unregistered@propnexa.com',
    targetProfileExists: false,
    requiredSecret: 'my-secret',
    serviceRoleKey: 'srv-role-secret-example',
    providedSecret: 'my-secret',
  })
  assert.equal(unregistered.status, 404)
  assert.match(unregistered.error, /not found/)
})

test('Admin Bootstrap: Strictly blocks second admin creation even with valid secret', () => {
  const result = evaluateAdminBootstrap({
    existingAdminCount: 1,
    requestedEmail: 'secondadmin@propnexa.com',
    targetProfileExists: true,
    requiredSecret: 'my-secret',
    providedSecret: 'my-secret',
  })
  assert.equal(result.status, 409)
  assert.match(result.error, /already established/)
})

test('Admin Bootstrap: Rejects incorrect secret', () => {
  const badSecret = evaluateAdminBootstrap({
    existingAdminCount: 0,
    requestedEmail: 'admin@propnexa.com',
    providedSecret: 'wrong-secret',
    requiredSecret: 'correct-secret-123',
    targetProfileExists: true,
  })
  assert.equal(badSecret.status, 401)
  assert.match(badSecret.error, /Unauthorized/)
})

test('Admin Bootstrap: SUPABASE_SERVICE_ROLE_KEY is rejected as substitute when ADMIN_BOOTSTRAP_SECRET differs', () => {
  const adminSecret = 'dedicated-bootstrap-secret-999'
  const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy_service_role_token'
  
  // Attacker or user tries to pass service_role_key as the bootstrap secret
  const attempt = evaluateAdminBootstrap({
    existingAdminCount: 0,
    requestedEmail: 'admin@propnexa.com',
    providedSecret: serviceRoleKey,
    requiredSecret: adminSecret, // ADMIN_BOOTSTRAP_SECRET is strictly mandatory
    targetProfileExists: true,
  })
  assert.equal(attempt.status, 401)
  assert.match(attempt.error, /Unauthorized/)
})

// Notification Security Simulation
function simulateNotificationUpdate({ notificationOwnerId, requestUserId, markAll }) {
  if (markAll) {
    // Updates only rows WHERE user_id = requestUserId
    return { success: true, updatedCount: 1, targetOwner: requestUserId }
  }
  // Single notification update requires id and user_id match
  if (notificationOwnerId !== requestUserId) {
    return { success: false, status: 403, error: 'Unauthorized to modify another user notification' }
  }
  return { success: true, status: 200 }
}

test('Notification Security: User cannot mark another user notification as read', () => {
  const result = simulateNotificationUpdate({
    notificationOwnerId: 'user-alice-123',
    requestUserId: 'user-mallory-666',
    markAll: false
  })
  assert.equal(result.success, false)
  assert.equal(result.status, 403)
})

test('Notification Security: User can mark their own notification as read', () => {
  const result = simulateNotificationUpdate({
    notificationOwnerId: 'user-alice-123',
    requestUserId: 'user-alice-123',
    markAll: false
  })
  assert.equal(result.success, true)
  assert.equal(result.status, 200)
})

test('Offer Privacy: Customer can withdraw transparency consent without cancelling the offer', () => {
  const offer = {
    id: 'off-1',
    customer_id: 'cust-1',
    status: 'pending',
    is_anonymous_consented: true
  }

  // Customer requests action: 'withdraw_consent'
  function handleOfferConsentUpdate(currentOffer, requestingUserId, action, newConsentValue) {
    if (currentOffer.customer_id !== requestingUserId) {
      return { status: 403, error: 'Only submitting customer can modify consent' }
    }
    const updatedConsent = action === 'withdraw_consent' ? false : Boolean(newConsentValue)
    return {
      status: 200,
      offer: { ...currentOffer, is_anonymous_consented: updatedConsent }
    }
  }

  const result = handleOfferConsentUpdate(offer, 'cust-1', 'withdraw_consent', null)
  assert.equal(result.status, 200)
  assert.equal(result.offer.is_anonymous_consented, false)
  assert.equal(result.offer.status, 'pending') // Offer remains active, only public visibility removed
})

test('SQL Hardening: Migration 06 enforces consented-offer-only interest_count, per-customer aggregation, and exact signature lock', () => {
  const migrationSql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '06_offer_transparency_and_owner_editing.sql'),
    'utf8'
  )

  const rpcStart = migrationSql.indexOf('CREATE OR REPLACE FUNCTION public.get_public_property_transparency')
  const rpcEnd = migrationSql.indexOf('REVOKE ALL ON FUNCTION public.get_public_property_transparency')
  assert.ok(rpcStart !== -1 && rpcEnd > rpcStart)
  const rpcBody = migrationSql.slice(rpcStart, rpcEnd)

  assert.equal(rpcBody.includes('public.conversations'), false)
  assert.equal(rpcBody.includes('public.visit_bookings'), false)
  assert.equal(rpcBody.includes('public.saved_properties'), false)
  assert.equal(/\bo\.amount\b/.test(rpcBody), false)
  assert.match(rpcBody, /\bo\.offer_amount\b/)
  assert.match(rpcBody, /COUNT\(DISTINCT customer_id\)/)
  assert.match(rpcBody, /DISTINCT ON \(o\.customer_id\)/)
  assert.match(rpcBody, /is_anonymous_consented = TRUE/)
  assert.match(rpcBody, /'enabled',\s*TRUE/)
  assert.match(rpcBody, /'highest_active_offer'/)
  assert.match(rpcBody, /'anonymous_offers'/)
  assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS show_offers_and_interests BOOLEAN/)
  assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS is_demo BOOLEAN/)
  assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS is_anonymous_consented BOOLEAN/)
  assert.match(migrationSql, /CREATE UNIQUE INDEX IF NOT EXISTS idx_single_admin/)
  assert.match(migrationSql, /CREATE OR REPLACE FUNCTION public\.bootstrap_admin\(admin_email TEXT\)/)
  assert.match(migrationSql, /REVOKE EXECUTE ON FUNCTION public\.bootstrap_admin\(TEXT\) FROM anon, authenticated/)
  assert.match(migrationSql, /to_regprocedure\('public\.promote_user_to_admin\(text\)'\)/)
})

test('SQL Hardening: Migrations 02-05 enforce restricted search_path, idempotent RLS, storage policy preservation, and visit status rules', () => {
  const m02 = fs.readFileSync(path.join(process.cwd(), 'supabase', 'migrations', '02_security_rls_hardening.sql'), 'utf8')
  const m03 = fs.readFileSync(path.join(process.cwd(), 'supabase', 'migrations', '03_security_and_application_hardening.sql'), 'utf8')
  const m04 = fs.readFileSync(path.join(process.cwd(), 'supabase', 'migrations', '04_propnexa_mcdm_and_workflows.sql'), 'utf8')
  const m05 = fs.readFileSync(path.join(process.cwd(), 'supabase', 'migrations', '05_recommendation_feedback_and_three_hour_rule.sql'), 'utf8')

  assert.equal((m02.match(/SET search_path = public, pg_temp/g) || []).length >= 2, true)
  assert.match(m02, /CREATE POLICY "Admins read audit logs" ON public\.audit_logs/)
  assert.match(m02, /CREATE POLICY "Users insert audit logs" ON public\.audit_logs/)

  assert.equal((m03.match(/SET search_path = public, pg_temp/g) || []).length >= 5, true)
  assert.match(m03, /CREATE POLICY "Admins view ownership docs"/)
  assert.equal(/DROP POLICY/i.test(m03), false)
  assert.match(m03, /REVOKE EXECUTE ON FUNCTION public\.promote_user_to_admin\(TEXT\) FROM anon, authenticated/)

  const createPolicyCount04 = (m04.match(/CREATE POLICY\s+"/g) || []).length
  const dropPolicyCount04 = (m04.match(/DROP POLICY IF EXISTS\s+"/g) || []).length
  assert.equal(createPolicyCount04, 25)
  assert.equal(dropPolicyCount04, createPolicyCount04)
  assert.equal((m04.match(/SET search_path = public, pg_temp/g) || []).length >= 5, true)
  assert.match(m04, /offer_amount DECIMAL\(15, 2\) NOT NULL/)
  assert.match(m04, /CREATE OR REPLACE FUNCTION public\.protect_message_update\(\)/)
  assert.match(m04, /CREATE OR REPLACE FUNCTION public\.enforce_offer_update_permissions\(\)/)

  assert.match(m05, /status IN \('pending', 'confirmed', 'rescheduled'\)/)
  assert.match(m05, /pg_advisory_xact_lock/)
  assert.match(m05, /owner_id must match the actual property owner/)
})

test('Workflow RLS Simulation: Prevents unauthorized offer modifications across customer and owner roles', () => {
  function validateOfferUpdate(oldOffer, newOffer, actorId) {
    if (newOffer.property_id !== oldOffer.property_id || newOffer.customer_id !== oldOffer.customer_id || newOffer.owner_id !== oldOffer.owner_id) {
      return { allowed: false, error: 'Immutable identifiers' }
    }
    if (actorId === oldOffer.customer_id) {
      if (newOffer.counter_amount !== oldOffer.counter_amount || newOffer.expires_at !== oldOffer.expires_at) {
        return { allowed: false, error: 'Customers cannot modify owner-controlled fields' }
      }
      if (newOffer.offer_amount !== oldOffer.offer_amount) {
        return { allowed: false, error: 'Submitted offer_amount cannot be modified directly' }
      }
      if (newOffer.status !== oldOffer.status && newOffer.status !== 'withdrawn' && !(oldOffer.status === 'countered' && ['accepted', 'rejected'].includes(newOffer.status))) {
        return { allowed: false, error: 'Invalid customer status transition' }
      }
      return { allowed: true }
    }
    if (actorId === oldOffer.owner_id) {
      if (newOffer.offer_amount !== oldOffer.offer_amount || newOffer.is_anonymous_consented !== oldOffer.is_anonymous_consented) {
        return { allowed: false, error: 'Owners cannot alter customer offer_amount or transparency consent' }
      }
      return { allowed: true }
    }
    return { allowed: false, error: 'Unauthorized actor' }
  }

  const base = {
    property_id: 'p-1',
    customer_id: 'cust-1',
    owner_id: 'own-1',
    offer_amount: 50000,
    counter_amount: null,
    expires_at: null,
    status: 'pending',
    is_anonymous_consented: true,
  }

  assert.equal(validateOfferUpdate(base, { ...base, counter_amount: 45000 }, 'cust-1').allowed, false)
  assert.equal(validateOfferUpdate(base, { ...base, offer_amount: 10000 }, 'cust-1').allowed, false)
  assert.equal(validateOfferUpdate(base, { ...base, status: 'accepted' }, 'cust-1').allowed, false)
  assert.equal(validateOfferUpdate(base, { ...base, is_anonymous_consented: false }, 'cust-1').allowed, true)
  assert.equal(validateOfferUpdate(base, { ...base, is_anonymous_consented: false }, 'own-1').allowed, false)
  assert.equal(validateOfferUpdate(base, { ...base, status: 'countered', counter_amount: 52000 }, 'own-1').allowed, true)
})

test('Workflow RLS Simulation: Enforces conversation participant matching, message read-only updates, and booking owner validation', () => {
  const properties = new Map([['prop-1', { id: 'prop-1', owner_id: 'owner-1' }]])

  function canCreateConversation(conv, actorId) {
    const prop = properties.get(conv.property_id)
    if (!prop || conv.owner_id !== prop.owner_id || conv.customer_id === conv.owner_id) return false
    return actorId === conv.customer_id || actorId === conv.owner_id
  }

  function canSendMessage(conv, senderId, actorId) {
    return actorId === senderId && (conv.customer_id === actorId || conv.owner_id === actorId)
  }

  function canUpdateMessage(oldMsg, newMsg, actorId) {
    if (actorId === oldMsg.sender_id) return false
    if (newMsg.content !== oldMsg.content || newMsg.sender_id !== oldMsg.sender_id || newMsg.conversation_id !== oldMsg.conversation_id) return false
    return true
  }

  function canCreateBooking(booking, actorId) {
    const prop = properties.get(booking.property_id)
    return Boolean(prop && booking.customer_id === actorId && booking.owner_id === prop.owner_id && booking.owner_id !== actorId)
  }

  const validConv = { property_id: 'prop-1', customer_id: 'cust-1', owner_id: 'owner-1' }
  assert.equal(canCreateConversation(validConv, 'cust-1'), true)
  assert.equal(canCreateConversation({ property_id: 'prop-1', customer_id: 'cust-1', owner_id: 'fake-owner' }, 'cust-1'), false)
  assert.equal(canCreateConversation({ property_id: 'prop-1', customer_id: 'owner-1', owner_id: 'owner-1' }, 'owner-1'), false)

  assert.equal(canSendMessage(validConv, 'cust-1', 'cust-1'), true)
  assert.equal(canSendMessage(validConv, 'intruder-1', 'intruder-1'), false)

  const msg = { conversation_id: 'c-1', sender_id: 'cust-1', content: 'Hello', is_read: false }
  assert.equal(canUpdateMessage(msg, { ...msg, is_read: true }, 'owner-1'), true)
  assert.equal(canUpdateMessage(msg, { ...msg, is_read: true }, 'cust-1'), false)
  assert.equal(canUpdateMessage(msg, { ...msg, content: 'Tampered', is_read: true }, 'owner-1'), false)

  assert.equal(canCreateBooking({ property_id: 'prop-1', customer_id: 'cust-1', owner_id: 'owner-1' }, 'cust-1'), true)
  assert.equal(canCreateBooking({ property_id: 'prop-1', customer_id: 'cust-1', owner_id: 'wrong-owner' }, 'cust-1'), false)
  assert.equal(canCreateBooking({ property_id: 'prop-1', customer_id: 'owner-1', owner_id: 'owner-1' }, 'owner-1'), false)
})

test('Application Transition Security: Prevents OLD/NEW applicant_id and property_id manipulation while preserving withdrawal and owner review', () => {
  const m02 = fs.readFileSync(path.join(process.cwd(), 'supabase', 'migrations', '02_security_rls_hardening.sql'), 'utf8')
  assert.match(m02, /NEW\.property_id IS DISTINCT FROM OLD\.property_id/)
  assert.match(m02, /NEW\.applicant_id IS DISTINCT FROM OLD\.applicant_id/)
  assert.match(m02, /p\.id = OLD\.property_id AND p\.owner_id = auth\.uid\(\)/)
  assert.match(m02, /auth\.uid\(\) = OLD\.applicant_id AND NEW\.status = 'withdrawn'/)

  const propOwners = new Map([
    ['prop-target', 'owner-real'],
    ['prop-attacker', 'cust-1'],
  ])

  function simulateAppTransition(oldRow, newRow, actorId, actorRole = 'customer') {
    if (actorRole !== 'admin') {
      if (newRow.property_id !== oldRow.property_id || newRow.applicant_id !== oldRow.applicant_id) {
        return { allowed: false, error: 'Immutable applicant_id/property_id' }
      }
      const isOwner = propOwners.get(oldRow.property_id) === actorId
      if (!isOwner && newRow.status !== oldRow.status) {
        if (!(actorId === oldRow.applicant_id && newRow.status === 'withdrawn')) {
          return { allowed: false, error: 'Applicants may only withdraw' }
        }
      }
    }
    return { allowed: true }
  }

  const app = { property_id: 'prop-target', applicant_id: 'cust-1', status: 'submitted' }
  assert.equal(simulateAppTransition(app, { ...app, property_id: 'prop-attacker', status: 'approved' }, 'cust-1').allowed, false)
  assert.equal(simulateAppTransition(app, { ...app, applicant_id: 'cust-other', status: 'approved' }, 'cust-1').allowed, false)
  assert.equal(simulateAppTransition(app, { ...app, status: 'approved' }, 'cust-1').allowed, false)
  assert.equal(simulateAppTransition(app, { ...app, status: 'withdrawn' }, 'cust-1').allowed, true)
  assert.equal(simulateAppTransition(app, { ...app, status: 'approved' }, 'owner-real', 'owner').allowed, true)
  assert.equal(simulateAppTransition(app, { ...app, status: 'rejected' }, 'admin-1', 'admin').allowed, true)
})

test('SQL Hardening: Production verification script is strictly read-only', () => {
  const verifySql = fs.readFileSync(path.join(process.cwd(), 'supabase', 'verify_production_state.sql'), 'utf8')
  const nonCommentSql = verifySql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')

  assert.equal(/(?:^|;)\s*(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE)\b/im.test(nonCommentSql), false)
  assert.match(verifySql, /(admin_policy_exists|admin_can_select_ownership_documents)/)
})

test('SQL Hardening: Reset script restricts external FK guard to the 24 exact reset tables and checks exact promote_user_to_admin signature', () => {
  const resetSql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'reset_propnexa_data.sql'),
    'utf8'
  )

  const nonCommentSql = resetSql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')

  assert.match(resetSql, /parent_ns\.nspname = 'public'[\s\S]*parent_cls\.relname = ANY\(v_expected_tables\)/)
  assert.match(resetSql, /NOT \(child_ns\.nspname = 'public' AND child_cls\.relname = ANY\(v_expected_tables\)\)/)
  assert.match(resetSql, /to_regprocedure\('public\.promote_user_to_admin\(text\)'\)/)
  assert.match(resetSql, /idx_single_admin/)
  assert.match(resetSql, /bootstrap_admin\(TEXT\)/)
  assert.match(resetSql, /sanitized_email = '' OR POSITION\('@' IN sanitized_email\) = 0/)
  assert.equal(/DELETE\s+FROM\s+storage\.objects/i.test(nonCommentSql), false)
  assert.match(resetSql, /does NOT independently prove/i)
})

test('Migration 07 Profile Privacy: Enforces column-level PII protection and SECURITY DEFINER RPCs', () => {
  const m07 = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '07_profile_privacy_compatibility.sql'),
    'utf8'
  )

  assert.match(m07, /CREATE OR REPLACE FUNCTION public\.is_admin\(\)/)
  assert.match(m07, /CREATE OR REPLACE FUNCTION public\.has_any_role\(p_roles TEXT\[\]\)/)
  assert.match(m07, /CREATE OR REPLACE FUNCTION public\.is_admin_initialized\(\)/)
  assert.match(m07, /CREATE OR REPLACE FUNCTION public\.get_my_profile\(\)/)
  assert.match(m07, /CREATE OR REPLACE FUNCTION public\.update_my_profile\(/)
  assert.match(m07, /CREATE OR REPLACE FUNCTION public\.get_admin_profiles\(\)/)
  assert.match(m07, /REVOKE ALL ON public\.profiles FROM PUBLIC, anon, authenticated;/)
  assert.match(m07, /GRANT SELECT \(id, full_name, avatar_url\) ON public\.profiles TO anon, authenticated;/)
  assert.match(m07, /REVOKE EXECUTE ON FUNCTION public\.get_my_profile\(\) FROM anon;/)
  assert.match(m07, /REVOKE EXECUTE ON FUNCTION public\.get_admin_profiles\(\) FROM anon;/)
  assert.match(m07, /ON storage\.objects[\s\S]*public\.is_admin\(\)/)

  // Ensure PostgREST joins and client/API routes do not select restricted profile PII directly
  const checkedFiles = [
    'src/lib/security/authGuard.ts',
    'src/lib/supabase/middleware.ts',
    'src/app/auth/callback/route.ts',
    'src/components/layout/Header.tsx',
    'src/app/(auth)/login/page.tsx',
    'src/app/(dashboard)/settings/page.tsx',
    'src/app/(dashboard)/customer/page.tsx',
    'src/app/(dashboard)/owner/page.tsx',
    'src/app/(dashboard)/admin/page.tsx',
    'src/app/(dashboard)/admin/AdminDashboardClient.tsx',
    'src/app/(dashboard)/admin/login/page.tsx',
    'src/app/(public)/property/[id]/page.tsx',
    'src/app/api/offers/route.ts',
    'src/app/api/visits/route.ts',
    'src/app/api/reports/route.ts',
    'src/app/api/chat/route.ts',
    'src/app/api/admin/users/route.ts',
    'src/app/api/admin/audit-logs/route.ts',
    'src/app/api/admin/properties/route.ts',
    'src/app/api/analytics/admin/route.ts',
    'src/components/ui/PropertyChatModal.tsx',
  ]

  for (const relPath of checkedFiles) {
    const content = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8')
    assert.equal(
      /\.from\(['"]profiles['"]\)/.test(content),
      false,
      `${relPath} should use profileAccess RPC helpers instead of direct .from('profiles')`
    )
    assert.equal(
      /(customer|owner|sender|reporter):[a-z_]+\s*\([^)]*\b(email|phone|role)\b[^)]*\)/.test(content),
      false,
      `${relPath} should not join restricted profile columns directly`
    )
  }
})

test('Portal Auth & Separation: Public login excludes Admin, validates portal role strictly, and portals enforce server-side isolation', () => {
  const loginSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/(auth)/login/page.tsx'), 'utf8')
  const loginApiSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/api/auth/login/route.ts'), 'utf8')
  const registerApiSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/api/auth/register/route.ts'), 'utf8')
  const adminLoginApiSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/api/auth/admin-login/route.ts'), 'utf8')
  const homeSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/page.tsx'), 'utf8')
  const headerSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/layout/Header.tsx'), 'utf8')
  const ownerPageSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/(dashboard)/owner/page.tsx'), 'utf8')
  const customerLayoutSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/(dashboard)/customer/layout.tsx'), 'utf8')
  const ownerLayoutSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/(dashboard)/owner/layout.tsx'), 'utf8')
  const adminPageSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/(dashboard)/admin/page.tsx'), 'utf8')
  const middlewareSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/supabase/middleware.ts'), 'utf8')
  const visitsRouteSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/api/visits/route.ts'), 'utf8')

  // Public login strictly Customer / Property Owner only, rejects mismatched roles cleanly
  assert.equal(/setRole\(['"]admin['"]\)/.test(loginSrc), false)
  assert.equal(/>Admin</.test(loginSrc), false)
  assert.match(loginSrc, /\/api\/auth\/login/)
  assert.match(loginApiSrc, /profile\.role !== portal/)
  assert.match(loginApiSrc, /await supabase\.auth\.signOut\(\)/)
  assert.match(loginApiSrc, /Invalid email or password\./)

  // Public registration strictly permits customer or owner and verifies profile creation
  assert.match(registerApiSrc, /rawRole !== 'customer' && rawRole !== 'owner'/)
  assert.match(registerApiSrc, /fetchOwnProfile\(supabase, data\.user\.id\)/)

  // Public home removes admin portal sign-in card
  assert.equal(/Access Admin Console/.test(homeSrc), false)

  // Internal admin login verifies role === 'admin' strictly against database
  assert.match(adminLoginApiSrc, /profile\.role !== 'admin'/)
  assert.match(adminLoginApiSrc, /await supabase\.auth\.signOut\(\)/)

  // Owner header branch must not include customer-only navigation
  const ownerHeaderBranch = headerSrc.split("userRole === 'owner' ?")[1]?.split("userRole === 'customer' ?")[0] || ''
  assert.ok(ownerHeaderBranch.length > 50)
  assert.equal(ownerHeaderBranch.includes('Explore Properties'), false)
  assert.equal(ownerHeaderBranch.includes('Find My Ideal Property'), false)
  assert.equal(ownerPageSrc.includes('Explore Properties'), false)
  assert.equal(ownerPageSrc.includes('Find My Ideal Property'), false)

  // Server-side route guards on Customer, Owner, and Admin routes
  assert.match(customerLayoutSrc, /requireAuth\(\)/)
  assert.match(customerLayoutSrc, /role === 'owner'/)
  assert.match(ownerLayoutSrc, /requireAuth\(\)/)
  assert.match(ownerLayoutSrc, /role === 'customer'/)
  assert.match(adminPageSrc, /requireAuth\(\)/)
  assert.match(adminPageSrc, /role !== 'admin'/)

  // Middleware role isolation across /customer, /owner, /admin
  assert.match(middlewareSrc, /pathname\.startsWith\('\/customer'\) && userRole !== 'customer'/)
  assert.match(middlewareSrc, /pathname\.startsWith\('\/owner'\) && userRole !== 'owner'/)

  // Visits API verifies ownership for create_slot and customer role for bookings
  assert.match(visitsRouteSrc, /targetProp\.owner_id !== authResult\.context\.user\.id/)
  assert.match(visitsRouteSrc, /Only registered customers can book property visit appointments/)
})






