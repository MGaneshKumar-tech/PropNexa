import test from 'node:test'
import assert from 'node:assert/strict'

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

function evaluatePublicPropertyTransparency(property, offers = [], interactions = {}) {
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

  // 4. Accurate unique customer interest calculation
  const convUsers = interactions.conversations || []
  const activeOfferUsers = (interactions.offers || [])
    .filter((o) => ['pending', 'countered', 'accepted'].includes(o.status))
    .map((o) => o.customer_id)
  const activeVisitUsers = (interactions.visits || [])
    .filter((v) => ['pending', 'confirmed', 'rescheduled', 'completed'].includes(v.status))
    .map((v) => v.customer_id)
  const savedUsers = interactions.saved_properties || []

  const uniqueInterestSet = new Set([
    ...convUsers,
    ...activeOfferUsers,
    ...activeVisitUsers,
    ...savedUsers,
  ])

  // 5. Filter active, consented offers
  const eligibleOffers = offers
    .filter((o) => ['pending', 'countered'].includes(o.status) && o.is_anonymous_consented === true)
    .sort((a, b) => b.offer_amount - a.offer_amount)

  const anonymousOffers = eligibleOffers.map((o, idx) => ({
    rank: idx + 1,
    label: generateAnonymousLabel(idx),
    amount: o.offer_amount,
    created_at: o.created_at || '2026-11-01T10:00:00Z',
  }))

  const highestOffer = anonymousOffers.length > 0 ? anonymousOffers[0].amount : null

  return {
    enabled: true,
    interest_count: uniqueInterestSet.size,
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

test('Offer Transparency: Returns enabled with empty offers when enabled but no offers exist', () => {
  const prop = { id: 'p-1', status: 'published', show_offers_and_interests: true }
  const result = evaluatePublicPropertyTransparency(prop, [], { saved_properties: ['user-1', 'user-2'] })
  assert.equal(result.enabled, true)
  assert.equal(result.active_offers_count, 0)
  assert.equal(result.highest_offer, null)
  assert.deepEqual(result.offers, [])
  assert.equal(result.interest_count, 2)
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

test('Offer Transparency: Interest count ignores cancelled visits and rejected offers', () => {
  const prop = { id: 'p-1', status: 'published', show_offers_and_interests: true }
  const interactions = {
    conversations: ['cust-1', 'cust-2'],
    offers: [
      { customer_id: 'cust-3', status: 'pending' },
      { customer_id: 'cust-4', status: 'withdrawn' }, // Excluded!
    ],
    visits: [
      { customer_id: 'cust-5', status: 'confirmed' },
      { customer_id: 'cust-6', status: 'cancelled' }, // Excluded!
    ],
    saved_properties: ['cust-1', 'cust-7'], // cust-1 is distinct
  }

  const result = evaluatePublicPropertyTransparency(prop, [], interactions)
  // Expected distinct active: cust-1, cust-2, cust-3, cust-5, cust-7 = 5
  assert.equal(result.interest_count, 5)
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
function evaluateAdminBootstrap({ existingAdminCount, requestedEmail, providedSecret, requiredSecret, targetProfileExists }) {
  if (!requiredSecret) {
    return { status: 403, error: 'Admin bootstrap is locked. Please configure ADMIN_BOOTSTRAP_SECRET in .env.local.' }
  }
  if (!providedSecret || providedSecret !== requiredSecret) {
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

test('Admin Bootstrap: Allows first admin creation when count is zero and secret matches', () => {
  const result = evaluateAdminBootstrap({
    existingAdminCount: 0,
    requestedEmail: 'admin@propnexa.com',
    targetProfileExists: true,
    requiredSecret: 'my-secret',
    providedSecret: 'my-secret',
  })
  assert.equal(result.status, 200)
  assert.equal(result.success, true)
})

test('Admin Bootstrap: Locks endpoint if no secret is configured on server', () => {
  const result = evaluateAdminBootstrap({
    existingAdminCount: 0,
    requestedEmail: 'admin@propnexa.com',
    targetProfileExists: true,
    requiredSecret: null,
    providedSecret: 'something',
  })
  assert.equal(result.status, 403)
  assert.match(result.error, /locked/)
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





