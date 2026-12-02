import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import {
  extractDocumentFromBytes,
  compareExtractedFieldsWithListing,
  ListingComparisonInput,
} from '@/lib/ocr/documentAnalyzer.ts'

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(['owner', 'admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const contentType = request.headers.get('content-type') || ''

    // Mode 1: Multipart File Upload Analysis (used during listing creation / pre-check)
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      const file = formData.get('file')
      const docTypeHint = String(formData.get('document_type') || '')
      const listingJson = String(formData.get('listing_data') || '{}')

      if (!file || !(file instanceof File)) {
        return NextResponse.json({ error: 'A valid document file is required.' }, { status: 400 })
      }

      let listingData: ListingComparisonInput = {}
      try {
        listingData = JSON.parse(listingJson)
      } catch {
        listingData = {}
      }

      if (!listingData.owner_name) {
        listingData.owner_name = authResult.context.profile.full_name
      }

      const arrayBuffer = await file.arrayBuffer()
      const bytes = new Uint8Array(arrayBuffer)
      const extraction = extractDocumentFromBytes(bytes, file.name, docTypeHint)
      const report = compareExtractedFieldsWithListing(extraction, listingData)

      return NextResponse.json({
        success: extraction.status !== 'error',
        ...report,
      })
    }

    // Mode 2: Stored Property Document Inspection (used in Admin Moderation & Owner Review)
    const body = await request.json().catch(() => ({}))
    const { document_id, property_id, listing_data } = body

    if (!document_id && !property_id) {
      return NextResponse.json(
        { error: 'Either multipart file upload or document_id / property_id is required.' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const hasServiceRole = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim())
    const storageClient = hasServiceRole ? await createAdminClient() : supabase

    // Fetch document record
    let docQuery = supabase.from('property_documents').select('*')
    if (document_id) {
      docQuery = docQuery.eq('id', document_id)
    } else {
      docQuery = docQuery.eq('property_id', property_id)
    }

    const { data: docs, error: docErr } = await docQuery.limit(1)
    if (docErr || !docs || docs.length === 0) {
      return NextResponse.json(
        { error: 'No uploaded property document found for OCR analysis.' },
        { status: 404 }
      )
    }

    const doc = docs[0]
    if (
      authResult.context.profile.role !== 'admin' &&
      doc.owner_id !== authResult.context.user.id
    ) {
      return NextResponse.json({ error: 'Forbidden: Unauthorized document access.' }, { status: 403 })
    }

    // Fetch property metadata + owner name for cross-referencing
    const { data: prop } = await supabase
      .from('properties')
      .select('title, address, city, locality, profiles:owner_id(full_name)')
      .eq('id', doc.property_id)
      .maybeSingle()

    const rawProfiles = prop?.profiles as unknown as
      | { full_name?: string }
      | Array<{ full_name?: string }>
      | null
      | undefined
    const profObj = Array.isArray(rawProfiles) ? rawProfiles[0] : rawProfiles

    const comparisonData: ListingComparisonInput = {
      title: prop?.title,
      address: prop?.address,
      city: prop?.city,
      locality: prop?.locality,
      owner_name: profObj?.full_name || '',
      ...(listing_data || {}),
    }

    // Download private document bytes from Supabase Storage
    const { data: downloadedBlob, error: downloadErr } = await storageClient.storage
      .from('ownership-documents')
      .download(doc.document_url)

    if (downloadErr || !downloadedBlob) {
      return NextResponse.json(
        {
          success: false,
          error: downloadErr?.message || 'Unable to download stored document from private storage.',
        },
        { status: 500 }
      )
    }

    const bytes = new Uint8Array(await downloadedBlob.arrayBuffer())
    const filename = doc.document_url.split('/').pop() || `${doc.document_type}.pdf`
    const extraction = extractDocumentFromBytes(bytes, filename, doc.document_type)
    const report = compareExtractedFieldsWithListing(extraction, comparisonData)

    return NextResponse.json({
      success: extraction.status !== 'error',
      document_id: doc.id,
      document_type: doc.document_type,
      ...report,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Document OCR analysis failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
