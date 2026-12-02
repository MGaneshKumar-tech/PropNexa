/**
 * PropNexa OCR Document Text Extraction & Consistency Analysis Engine
 *
 * Strictly administrative document assistance only:
 * - Extracts digital text from PDFs and inspects image evidence metadata.
 * - Parses key Indian real-estate deed fields (Patta, EC, Sale Deed, Survey No, Owner Name, District/Locality).
 * - Compares extracted fields against manually entered listing data using normalized Levenshtein distance.
 * - Flags missing fields or potential inconsistencies for manual review.
 *
 * CRITICAL DISCLAIMER:
 * OCR extracts document text and highlights possible inconsistencies. It NEVER verifies legal ownership,
 * establishes document authenticity, or guarantees legal title clearance.
 */

import zlib from 'zlib'

export const ALLOWED_OCR_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'] as const
export const MAX_OCR_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB (Matches Supabase bucket limit)

export const OCR_LEGAL_DISCLAIMER =
  'OCR extracts document text and highlights possible inconsistencies for manual review only. It does not certify document authenticity, legal ownership, or property verification.'

export interface ExtractedDocumentFields {
  document_type: 'patta' | 'ec' | 'sale_deed' | 'tax_receipt' | 'other'
  extracted_survey_number?: string
  extracted_patta_number?: string
  extracted_owner?: string
  extracted_district?: string
  extracted_locality?: string
}

export interface DocumentExtractionResult {
  status: 'success' | 'warning' | 'error'
  error_code?: string
  message: string
  filename: string
  file_type: string
  char_count: number
  raw_text_snippet: string
  extracted_fields: ExtractedDocumentFields
  legal_disclaimer: string
}

export interface ConsistencyChecklistItem {
  field: string
  status: 'match' | 'partial_match' | 'mismatch' | 'missing' | 'manual_review'
  detail: string
}

export interface DocumentAnalysisReport {
  extraction: DocumentExtractionResult
  consistency: {
    status: 'consistent' | 'inconsistency_detected' | 'manual_review_recommended'
    overall_consistency_score: number
    verdict_message: string
    checklist: ConsistencyChecklistItem[]
    discrepancies: string[]
    recommended_action: string
  }
  legal_disclaimer: string
}

export interface ListingComparisonInput {
  title?: string
  owner_name?: string
  address?: string
  city?: string
  locality?: string
  survey_number?: string
}

const KNOWN_CITIES = [
  'chennai',
  'kancheepuram',
  'tiruvallur',
  'coimbatore',
  'bangalore',
  'bengaluru',
  'mumbai',
  'hyderabad',
  'madurai',
  'salem',
  'trichy',
  'sivakasi',
  'virudhunagar',
  'hosur',
  'erode',
  'vellore',
  'tirunelveli',
]

export function levenshteinRatio(s1: string, s2: string): number {
  const a = (s1 || '').toLowerCase().trim()
  const b = (s2 || '').toLowerCase().trim()
  if (a === b && a.length > 0) return 1.0
  if (!a || !b) return 0.0

  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))

  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
    }
  }

  return Math.max(0, 1 - dp[m][n] / Math.max(m, n))
}

function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.')
  return idx >= 0 ? filename.slice(idx).toLowerCase() : ''
}

function decodePdfLiteralStrings(rawContent: string): string[] {
  const chunks: string[] = []
  const literalRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|'|")/g
  let match: RegExpExecArray | null
  while ((match = literalRegex.exec(rawContent)) !== null) {
    const cleaned = match[1]
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, ' ')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\')
    if (cleaned.trim()) chunks.push(cleaned)
  }

  // Also parse TJ arrays like [(Survey ) -12 (No. 412/3B)] TJ
  const tjArrayRegex = /\[([\s\S]*?)\]\s*TJ/g
  while ((match = tjArrayRegex.exec(rawContent)) !== null) {
    const inner = match[1]
    const innerParts: string[] = []
    const strPartRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g
    let pMatch: RegExpExecArray | null
    while ((pMatch = strPartRegex.exec(inner)) !== null) {
      innerParts.push(
        pMatch[1]
          .replace(/\\\(/g, '(')
          .replace(/\\\)/g, ')')
          .replace(/\\\\/g, '\\')
      )
    }
    const joined = innerParts.join('')
    if (joined.trim()) chunks.push(joined)
  }

  return chunks
}

/**
 * Extracts digital text from PDF bytes using zlib FlateDecode stream decompression + PDF text operators.
 * Returns empty string for scanned bitmap PDFs with no digital text layer.
 */
export function extractTextFromPdfBuffer(buffer: Buffer): { text: string; encrypted: boolean } {
  const latin1 = buffer.toString('latin1')

  if (latin1.includes('/Encrypt')) {
    return { text: '', encrypted: true }
  }

  const collected: string[] = []

  // 1. Direct uncompressed text operators
  collected.push(...decodePdfLiteralStrings(latin1))

  // 2. Decompress FlateDecode streams
  const streamRegex = /stream(?:\r\n|\n|\r)([\s\S]*?)endstream/g
  let sMatch: RegExpExecArray | null
  while ((sMatch = streamRegex.exec(latin1)) !== null) {
    const rawStream = sMatch[1]
    const candidates = [
      Buffer.from(rawStream, 'latin1'),
      Buffer.from(rawStream.replace(/(?:\r\n|\n|\r)$/, ''), 'latin1'),
    ]
    for (const streamBytes of candidates) {
      let decoded = false
      try {
        const inflated = zlib.inflateSync(streamBytes).toString('latin1')
        collected.push(...decodePdfLiteralStrings(inflated))
        decoded = true
      } catch {
        try {
          const inflatedRaw = zlib.inflateRawSync(streamBytes).toString('latin1')
          collected.push(...decodePdfLiteralStrings(inflatedRaw))
          decoded = true
        } catch {
          // Try trimmed candidate or skip non-FlateDecode binary stream
        }
      }
      if (decoded) break
    }
  }

  const normalized = collected
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()

  // Fallback for plain-text PDFs / UTF-8 test fixtures without BT/ET operators
  if (!normalized && !latin1.startsWith('%PDF-')) {
    const utf8Text = buffer.toString('utf8').replace(/[^\x20-\x7E\n\r\t]/g, ' ').trim()
    return { text: utf8Text, encrypted: false }
  }

  return { text: normalized, encrypted: false }
}

/**
 * Parses Indian real-estate deed attributes from extracted text.
 */
export function parseDeedFields(text: string, hintType?: string): ExtractedDocumentFields {
  const lower = text.toLowerCase()

  let docType: ExtractedDocumentFields['document_type'] = 'other'
  if (lower.includes('encumbrance') || lower.includes('sub-registrar') || hintType === 'ec') {
    docType = 'ec'
  } else if (lower.includes('patta') || lower.includes('chitta') || lower.includes('pattadhar') || hintType === 'patta') {
    docType = 'patta'
  } else if (lower.includes('sale deed') || lower.includes('conveyance') || lower.includes('vendor') || hintType === 'sale_deed') {
    docType = 'sale_deed'
  } else if (lower.includes('property tax') || lower.includes('tax receipt') || hintType === 'tax_receipt') {
    docType = 'tax_receipt'
  }

  // Extract Survey Number (e.g. Survey No. 412/3B, S.No: 102/1A)
  let extractedSurvey: string | undefined
  const surveyPatterns = [
    /(?:survey\s*(?:no|number)?|s\.?\s*no\.?|r\.?\s*s\.?\s*no\.?|sf\.?\s*no\.?)[\s.:#-]*([0-9]+(?:\/[0-9]+[a-zA-Z0-9]*)?)/i,
  ]
  for (const pat of surveyPatterns) {
    const m = text.match(pat)
    if (m?.[1]) {
      extractedSurvey = m[1].trim()
      break
    }
  }

  // Extract Patta Number
  let extractedPatta: string | undefined
  const pattaMatch = text.match(/(?:patta\s*(?:no\.?|number))[\s.:#-]*([0-9][0-9a-zA-Z\/-]{0,19})/i)
  if (pattaMatch?.[1]) {
    extractedPatta = pattaMatch[1].trim()
  }

  // Extract Owner / Pattadhar Name
  let extractedOwner: string | undefined
  const ownerPatterns = [
    /(?:pattadhar(?:\s*name)?|owner\s*name|registered\s*owner|purchaser|holder\s*name|name\s*of\s*owner)[\s.:-]+([a-zA-Z][a-zA-Z\s.]{2,45}?)(?=\s*(?:survey|s\.?no|patta|district|taluk|village|address|pin|door|$|\n|,|;))/i,
    /\b(?:thiru|tmt|shri|dr|mr|mrs|ms)\.?\s+([a-zA-Z][a-zA-Z\s.]{2,38}?)(?=\s*(?:survey|s\.?no|patta|district|taluk|village|son of|s\/o|w\/o|d\/o|$|\n|,|;))/i,
  ]
  for (const pat of ownerPatterns) {
    const m = text.match(pat)
    if (m?.[1]) {
      extractedOwner = m[1].trim()
      break
    }
  }

  // Extract District / City
  let extractedDistrict: string | undefined
  for (const city of KNOWN_CITIES) {
    if (lower.includes(city)) {
      extractedDistrict = city.charAt(0).toUpperCase() + city.slice(1)
      break
    }
  }

  // Extract Locality / Village
  let extractedLocality: string | undefined
  const locMatch = text.match(/(?:village|locality|taluk|ward|nagar|area)[\s.:-]+([a-zA-Z0-9\s-]{3,35}?)(?=\s*(?:district|city|taluk|pin|state|$|\n|,|;))/i)
  if (locMatch?.[1]) {
    extractedLocality = locMatch[1].trim()
  }

  return {
    document_type: docType,
    extracted_survey_number: extractedSurvey,
    extracted_patta_number: extractedPatta,
    extracted_owner: extractedOwner,
    extracted_district: extractedDistrict,
    extracted_locality: extractedLocality,
  }
}

/**
 * Validates and extracts text & structured fields from uploaded document bytes.
 */
export function extractDocumentFromBytes(
  fileBytes: Uint8Array,
  filename: string,
  hintDocType?: string
): DocumentExtractionResult {
  const safeName = (filename || 'document').trim()
  const ext = getFileExtension(safeName)

  if (!fileBytes || fileBytes.length === 0) {
    return {
      status: 'error',
      error_code: 'EMPTY_FILE',
      message: 'Uploaded file is empty (0 bytes). Please upload a valid Patta, EC, or Sale Deed.',
      filename: safeName,
      file_type: ext || 'unknown',
      char_count: 0,
      raw_text_snippet: '',
      extracted_fields: { document_type: 'other' },
      legal_disclaimer: OCR_LEGAL_DISCLAIMER,
    }
  }

  if (fileBytes.length > MAX_OCR_FILE_SIZE_BYTES) {
    return {
      status: 'error',
      error_code: 'FILE_TOO_LARGE',
      message: 'File exceeds the 5 MB document analysis limit.',
      filename: safeName,
      file_type: ext || 'unknown',
      char_count: 0,
      raw_text_snippet: '',
      extracted_fields: { document_type: 'other' },
      legal_disclaimer: OCR_LEGAL_DISCLAIMER,
    }
  }

  if (!ALLOWED_OCR_EXTENSIONS.includes(ext as (typeof ALLOWED_OCR_EXTENSIONS)[number])) {
    return {
      status: 'error',
      error_code: 'UNSUPPORTED_FORMAT',
      message: `Unsupported file format '${ext || 'unknown'}'. Allowed formats: PDF, PNG, JPG, JPEG, WEBP.`,
      filename: safeName,
      file_type: ext || 'unknown',
      char_count: 0,
      raw_text_snippet: '',
      extracted_fields: { document_type: 'other' },
      legal_disclaimer: OCR_LEGAL_DISCLAIMER,
    }
  }

  const buffer = Buffer.from(fileBytes)

  if (ext === '.pdf') {
    const isPdfHeader = buffer.subarray(0, 5).toString('latin1') === '%PDF-'
    const isPlainTextFixture = buffer.toString('utf8', 0, Math.min(200, buffer.length)).trim().length > 0 && !buffer.includes(0x00)

    if (!isPdfHeader && !isPlainTextFixture) {
      return {
        status: 'error',
        error_code: 'CORRUPT_PDF',
        message: 'Unreadable or corrupted PDF file header. Manual review recommended.',
        filename: safeName,
        file_type: 'pdf',
        char_count: 0,
        raw_text_snippet: '',
        extracted_fields: { document_type: 'other' },
        legal_disclaimer: OCR_LEGAL_DISCLAIMER,
      }
    }

    const { text, encrypted } = extractTextFromPdfBuffer(buffer)

    if (encrypted) {
      return {
        status: 'error',
        error_code: 'ENCRYPTED_PDF',
        message: 'PDF is password-protected or encrypted. Please upload an unencrypted deed for text extraction.',
        filename: safeName,
        file_type: 'pdf',
        char_count: 0,
        raw_text_snippet: '',
        extracted_fields: { document_type: 'other' },
        legal_disclaimer: OCR_LEGAL_DISCLAIMER,
      }
    }

    if (!text) {
      return {
        status: 'warning',
        error_code: 'NO_EXTRACTABLE_TEXT',
        message: 'PDF appears to contain scanned bitmap pages without a digital text layer. Manual review recommended.',
        filename: safeName,
        file_type: 'scanned_pdf',
        char_count: 0,
        raw_text_snippet: '',
        extracted_fields: {
          document_type:
            hintDocType === 'patta' || hintDocType === 'ec' || hintDocType === 'sale_deed' || hintDocType === 'tax_receipt'
              ? hintDocType
              : 'other',
        },
        legal_disclaimer: OCR_LEGAL_DISCLAIMER,
      }
    }

    const fields = parseDeedFields(text, hintDocType)
    return {
      status: 'success',
      message: 'Information extracted successfully.',
      filename: safeName,
      file_type: 'digital_pdf',
      char_count: text.length,
      raw_text_snippet: text.slice(0, 1200),
      extracted_fields: fields,
      legal_disclaimer: OCR_LEGAL_DISCLAIMER,
    }
  }

  // Image file inspection (.png, .jpg, .jpeg, .webp)
  const isPng = buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  const isJpg = buffer[0] === 0xff && buffer[1] === 0xd8
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'

  if (!isPng && !isJpg && !isWebp) {
    return {
      status: 'error',
      error_code: 'UNREADABLE_IMAGE',
      message: 'Image file signature does not match a valid PNG, JPEG, or WEBP document. Manual review recommended.',
      filename: safeName,
      file_type: ext,
      char_count: 0,
      raw_text_snippet: '',
      extracted_fields: { document_type: 'other' },
      legal_disclaimer: OCR_LEGAL_DISCLAIMER,
    }
  }

  return {
    status: 'warning',
    error_code: 'IMAGE_REQUIRES_MANUAL_REVIEW',
    message:
      'Image document received. Embedded text layer is not present in raster images; manual review recommended alongside owner-entered details.',
    filename: safeName,
    file_type: ext.replace('.', ''),
    char_count: 0,
    raw_text_snippet: '',
    extracted_fields: {
      document_type:
        hintDocType === 'patta' || hintDocType === 'ec' || hintDocType === 'sale_deed' || hintDocType === 'tax_receipt'
          ? hintDocType
          : 'other',
    },
    legal_disclaimer: OCR_LEGAL_DISCLAIMER,
  }
}

/**
 * Compares extracted OCR fields against manually entered listing data and produces a deterministic report.
 */
export function compareExtractedFieldsWithListing(
  extraction: DocumentExtractionResult,
  listing: ListingComparisonInput
): DocumentAnalysisReport {
  const checklist: ConsistencyChecklistItem[] = []
  const discrepancies: string[] = []
  const weights: number[] = []

  if (extraction.status === 'error') {
    return {
      extraction,
      consistency: {
        status: 'manual_review_recommended',
        overall_consistency_score: 0,
        verdict_message: 'Document could not be parsed automatically. Manual review recommended.',
        checklist: [
          {
            field: 'document_readability',
            status: 'manual_review',
            detail: extraction.message,
          },
        ],
        discrepancies: [extraction.message],
        recommended_action: 'Manual review recommended before publishing listing.',
      },
      legal_disclaimer: OCR_LEGAL_DISCLAIMER,
    }
  }

  const fields = extraction.extracted_fields

  // 1. Owner Name Check
  const listedOwner = (listing.owner_name || '').trim()
  const docOwner = (fields.extracted_owner || '').trim()
  if (listedOwner && docOwner) {
    const ratio = levenshteinRatio(listedOwner, docOwner)
    weights.push(ratio)
    if (ratio >= 0.8) {
      checklist.push({
        field: 'Owner Name',
        status: 'match',
        detail: `Extracted owner "${docOwner}" aligns with listing owner "${listedOwner}" (${Math.round(ratio * 100)}% similarity).`,
      })
    } else if (ratio >= 0.55) {
      checklist.push({
        field: 'Owner Name',
        status: 'partial_match',
        detail: `Minor variation detected: document shows "${docOwner}" vs listing "${listedOwner}".`,
      })
      discrepancies.push(`Potential owner name variation: document states "${docOwner}", listing states "${listedOwner}".`)
    } else {
      checklist.push({
        field: 'Owner Name',
        status: 'mismatch',
        detail: `Potential inconsistency detected: document states "${docOwner}", listing states "${listedOwner}".`,
      })
      discrepancies.push(`Owner name mismatch: document states "${docOwner}", listing states "${listedOwner}".`)
    }
  } else {
    checklist.push({
      field: 'Owner Name',
      status: 'missing',
      detail: docOwner
        ? `Extracted "${docOwner}"; listing owner name not provided for comparison.`
        : 'Owner name could not be automatically identified in document text.',
    })
  }

  // 2. Survey Number Check
  const listedSurvey = (listing.survey_number || '').trim().toLowerCase().replace(/[\s\-_/]/g, '')
  const docSurvey = (fields.extracted_survey_number || '').trim().toLowerCase().replace(/[\s\-_/]/g, '')
  if (listedSurvey && docSurvey) {
    if (listedSurvey === docSurvey) {
      weights.push(1.0)
      checklist.push({
        field: 'Survey Number',
        status: 'match',
        detail: `Survey number "${fields.extracted_survey_number}" matches listing entry.`,
      })
    } else {
      weights.push(0.0)
      checklist.push({
        field: 'Survey Number',
        status: 'mismatch',
        detail: `Potential inconsistency detected: document states "${fields.extracted_survey_number}" vs listing "${listing.survey_number}".`,
      })
      discrepancies.push(
        `Survey number mismatch: document states "${fields.extracted_survey_number}", listing states "${listing.survey_number}".`
      )
    }
  } else if (docSurvey || listedSurvey) {
    checklist.push({
      field: 'Survey Number',
      status: 'missing',
      detail: docSurvey
        ? `Extracted survey number "${fields.extracted_survey_number}" (not entered in listing metadata).`
        : 'Survey number not detected in extracted document text.',
    })
  }

  // 3. Location / City / Locality Check
  const listedLocationText = `${listing.address || ''} ${listing.locality || ''} ${listing.city || ''}`.toLowerCase()
  const docDistrict = (fields.extracted_district || '').toLowerCase()
  const docLocality = (fields.extracted_locality || '').toLowerCase()

  if (docDistrict || docLocality) {
    const districtHit = docDistrict ? listedLocationText.includes(docDistrict) : false
    const localityHit = docLocality ? listedLocationText.includes(docLocality) : false

    if (districtHit || localityHit) {
      weights.push(1.0)
      checklist.push({
        field: 'Location / District',
        status: 'match',
        detail: `Document location (${[fields.extracted_locality, fields.extracted_district].filter(Boolean).join(', ')}) aligns with listing address.`,
      })
    } else {
      weights.push(0.2)
      checklist.push({
        field: 'Location / District',
        status: 'mismatch',
        detail: `Potential inconsistency detected: document mentions "${fields.extracted_district || fields.extracted_locality}", which was not found in listing location.`,
      })
      discrepancies.push(
        `Location inconsistency: document mentions "${fields.extracted_district || fields.extracted_locality}", while listing specifies "${listing.city || listing.address || 'unspecified'}".`
      )
    }
  } else {
    checklist.push({
      field: 'Location / District',
      status: 'missing',
      detail: 'District or locality could not be automatically identified in extracted text.',
    })
  }

  const avgScore = weights.length > 0 ? Math.round((weights.reduce((s, v) => s + v, 0) / weights.length) * 100) : 0
  const hasMismatch = checklist.some((c) => c.status === 'mismatch')
  const hasMatches = checklist.some((c) => c.status === 'match')

  let status: DocumentAnalysisReport['consistency']['status'] = 'manual_review_recommended'
  let verdictMessage = 'Manual review recommended. Automated extraction did not find enough comparable fields.'
  let recommendedAction = 'Manual review recommended by platform administrator.'

  if (hasMismatch) {
    status = 'inconsistency_detected'
    verdictMessage = 'Potential inconsistency detected between extracted document text and listing details.'
    recommendedAction = 'Manual review recommended: inspect highlighted field discrepancies before approval.'
  } else if (hasMatches && extraction.status === 'success') {
    status = 'consistent'
    verdictMessage = 'Information extracted successfully. Extracted fields align with listing details; manual review remains required.'
    recommendedAction = 'Information extracted successfully. Proceed with standard manual review.'
  }

  return {
    extraction,
    consistency: {
      status,
      overall_consistency_score: avgScore,
      verdict_message: verdictMessage,
      checklist,
      discrepancies,
      recommended_action: recommendedAction,
    },
    legal_disclaimer: OCR_LEGAL_DISCLAIMER,
  }
}
