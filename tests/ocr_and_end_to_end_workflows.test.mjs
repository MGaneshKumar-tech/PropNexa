import test from 'node:test'
import assert from 'node:assert/strict'
import zlib from 'zlib'
import {
  extractDocumentFromBytes,
  compareExtractedFieldsWithListing,
  OCR_LEGAL_DISCLAIMER,
  MAX_OCR_FILE_SIZE_BYTES,
} from '../src/lib/ocr/documentAnalyzer.ts'

// Helper to synthesize a real digital PDF containing a FlateDecode text stream
function buildDigitalPdf(textLines) {
  const escaped = textLines.map((l) => `(${l.replace(/[()\\]/g, '\\$&')}) Tj T*`).join('\n')
  const streamContent = `BT\n/F1 12 Tf\n72 720 Td\n14 TL\n${escaped}\nET`
  const compressed = zlib.deflateSync(Buffer.from(streamContent, 'latin1'))
  const header = '%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n'
  const obj3Head = `3 0 obj << /Length ${compressed.length} /Filter /FlateDecode >>\nstream\n`
  const obj3Tail = '\nendstream\nendobj\n%%EOF'
  return Buffer.concat([
    Buffer.from(header, 'latin1'),
    Buffer.from(obj3Head, 'latin1'),
    compressed,
    Buffer.from(obj3Tail, 'latin1'),
  ])
}

test('OCR Analysis: Extracts survey number, owner name, and district from digital Patta PDF', () => {
  const pdfBytes = buildDigitalPdf([
    'TAMIL NADU REVENUE DEPARTMENT - PATTA CHITTA',
    'Patta No: 1842',
    'Survey No: 412/3B',
    'Pattadhar Name: Ganesh Kumar',
    'Village: Adyar District: Chennai',
  ])

  const extraction = extractDocumentFromBytes(new Uint8Array(pdfBytes), 'patta_adyar.pdf', 'patta')
  assert.equal(extraction.status, 'success')
  assert.equal(extraction.extracted_fields.document_type, 'patta')
  assert.equal(extraction.extracted_fields.extracted_survey_number, '412/3B')
  assert.equal(extraction.extracted_fields.extracted_patta_number, '1842')
  assert.match(extraction.extracted_fields.extracted_owner || '', /Ganesh Kumar/i)
  assert.equal(extraction.extracted_fields.extracted_district, 'Chennai')
  assert.equal(extraction.legal_disclaimer, OCR_LEGAL_DISCLAIMER)

  const report = compareExtractedFieldsWithListing(extraction, {
    owner_name: 'Ganesh Kumar',
    address: '14 Gandhi Nagar, Adyar, Chennai',
    city: 'Chennai',
    locality: 'Adyar',
    survey_number: '412/3B',
  })

  assert.equal(report.consistency.status, 'consistent')
  assert.equal(report.consistency.discrepancies.length, 0)
  assert.ok(report.consistency.overall_consistency_score >= 90)
  assert.doesNotMatch(report.consistency.verdict_message, /legally verified|authentic/i)
})

test('OCR Analysis: Flags potential inconsistency when owner name and survey number mismatch', () => {
  const pdfBytes = buildDigitalPdf([
    'REGISTERED SALE DEED',
    'Survey No: 998/1A',
    'Owner Name: Sundaram Pillai',
    'District: Coimbatore',
  ])

  const extraction = extractDocumentFromBytes(new Uint8Array(pdfBytes), 'sale_deed.pdf', 'sale_deed')
  assert.equal(extraction.status, 'success')

  const report = compareExtractedFieldsWithListing(extraction, {
    owner_name: 'Ramesh Babu',
    address: 'Anna Nagar, Chennai',
    city: 'Chennai',
    survey_number: '412/3B',
  })

  assert.equal(report.consistency.status, 'inconsistency_detected')
  assert.ok(report.consistency.discrepancies.length >= 2)
  assert.match(report.consistency.verdict_message, /inconsistency/i)
  assert.match(report.consistency.recommended_action, /Manual review recommended/i)
})

test('OCR Error Handling: Gracefully rejects empty files, oversized files, encrypted PDFs, and unsupported extensions', () => {
  const emptyRes = extractDocumentFromBytes(new Uint8Array(0), 'empty.pdf')
  assert.equal(emptyRes.status, 'error')
  assert.equal(emptyRes.error_code, 'EMPTY_FILE')

  const bigBuffer = new Uint8Array(MAX_OCR_FILE_SIZE_BYTES + 10)
  const bigRes = extractDocumentFromBytes(bigBuffer, 'huge.pdf')
  assert.equal(bigRes.status, 'error')
  assert.equal(bigRes.error_code, 'FILE_TOO_LARGE')

  const unsupportedRes = extractDocumentFromBytes(new Uint8Array([1, 2, 3]), 'script.exe')
  assert.equal(unsupportedRes.status, 'error')
  assert.equal(unsupportedRes.error_code, 'UNSUPPORTED_FORMAT')

  const encryptedBytes = Buffer.from('%PDF-1.4\n1 0 obj << /Encrypt 2 0 R >> endobj\n%%EOF', 'latin1')
  const encryptedRes = extractDocumentFromBytes(new Uint8Array(encryptedBytes), 'locked.pdf')
  assert.equal(encryptedRes.status, 'error')
  assert.equal(encryptedRes.error_code, 'ENCRYPTED_PDF')
})

test('OCR Error Handling: Routes raster image deeds to manual review without crashing', () => {
  // Valid minimal PNG header
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
  const imgRes = extractDocumentFromBytes(pngBytes, 'patta_scan.png', 'patta')
  assert.equal(imgRes.status, 'warning')
  assert.equal(imgRes.error_code, 'IMAGE_REQUIRES_MANUAL_REVIEW')
  assert.equal(imgRes.legal_disclaimer, OCR_LEGAL_DISCLAIMER)
})
