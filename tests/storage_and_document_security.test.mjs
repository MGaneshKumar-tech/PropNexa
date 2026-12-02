import test from 'node:test'
import assert from 'node:assert/strict'

// Storage security and MIME validation rules
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10MB
const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp']
const ALLOWED_DOC_MIMES = ['application/pdf', 'image/jpeg', 'image/png']
const ALLOWED_DOC_EXTS = ['.pdf', '.png', '.jpg', '.jpeg']
const FORBIDDEN_EXTS = ['.exe', '.sh', '.bat', '.cmd', '.php', '.js', '.py']

function validateUploadPayload(file) {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: 'Document size exceeds 10MB maximum limit.' }
  }
  const ext = '.' + file.name.split('.').pop().toLowerCase()
  if (FORBIDDEN_EXTS.includes(ext)) {
    return { valid: false, error: `Executable or script extension ${ext} is strictly forbidden.` }
  }
  if (!ALLOWED_DOC_EXTS.includes(ext)) {
    return { valid: false, error: 'Invalid document format. Allowed formats: PDF, PNG, JPG.' }
  }
  if (file.type && !ALLOWED_DOC_MIMES.includes(file.type.toLowerCase())) {
    return { valid: false, error: 'Invalid document MIME type.' }
  }
  return { valid: true }
}

function generateSecureStoragePath(userId, entityId, fileName) {
  // Path traversal prevention: strip slashes and unsafe characters
  const safeFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_')
  return `${userId}/${entityId}/${Date.now()}_${safeFileName}`
}

function evaluateBucketPrivacy(bucketName) {
  const BUCKET_POLICIES = {
    'property-images': { public: true, description: 'Public property showcase photos' },
    'ownership-documents': { public: false, description: 'Private encrypted title deeds & Patta evidence' },
    'tenant-documents': { public: false, description: 'Legacy private document bucket preserved for DB policy compatibility' },
  }
  return BUCKET_POLICIES[bucketName] || { public: false, unknown: true }
}

test('Storage Security: Enforces 10MB file size ceiling', () => {
  const overSizeFile = { name: 'deed.pdf', size: 12 * 1024 * 1024, type: 'application/pdf' }
  const res = validateUploadPayload(overSizeFile)
  assert.equal(res.valid, false)
  assert.match(res.error, /exceeds 10MB/i)
})

test('Storage Security: Blocks executable files and scripts (.exe, .sh, .php)', () => {
  for (const ext of FORBIDDEN_EXTS) {
    const maliciousFile = { name: `exploit${ext}`, size: 1024, type: 'application/octet-stream' }
    const res = validateUploadPayload(maliciousFile)
    assert.equal(res.valid, false)
    assert.match(res.error, /forbidden|invalid/i)
  }
})

test('Storage Security: Accepts compliant PDF title deeds and PNG receipts', () => {
  const validPdf = { name: 'patta_2026.pdf', size: 1024 * 1024, type: 'application/pdf' }
  const validPng = { name: 'sale_deed.png', size: 2 * 1024 * 1024, type: 'image/png' }
  assert.equal(validateUploadPayload(validPdf).valid, true)
  assert.equal(validateUploadPayload(validPng).valid, true)
})

test('Storage Security: Enforces private bucket isolation for sensitive title & tenant documents', () => {
  const propImgPolicy = evaluateBucketPrivacy('property-images')
  assert.equal(propImgPolicy.public, true)

  const ownerDocPolicy = evaluateBucketPrivacy('ownership-documents')
  assert.equal(ownerDocPolicy.public, false, 'Ownership documents must never be public')

  const tenantDocPolicy = evaluateBucketPrivacy('tenant-documents')
  assert.equal(tenantDocPolicy.public, false, 'Tenant applicant documents must never be public')
})

test('Storage Security: Path sanitizer removes directory traversal payloads', () => {
  const dirtyName = '../../etc/passwd..sale_deed.pdf'
  const path = generateSecureStoragePath('user-123', 'prop-456', dirtyName)
  assert.ok(!path.includes('../'))
  assert.ok(path.startsWith('user-123/prop-456/'))
  assert.ok(path.endsWith('.pdf'))
})

