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

