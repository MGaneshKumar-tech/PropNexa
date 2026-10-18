import { NextResponse } from 'next/server'

interface DocumentValidationRequestBody {
  listing_data: Record<string, unknown>
  extracted_doc: Record<string, unknown>
}

export async function POST(request: Request) {
  let body: Partial<DocumentValidationRequestBody> = {}
  try {
    body = await request.json()
    const mlServerUrl = process.env.NEXT_PUBLIC_ML_SERVICE_URL || 'http://127.0.0.1:8000'

    const res = await fetch(`${mlServerUrl}/verify-document-consistency`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3500),
    })

    if (!res.ok) {
      throw new Error(`ML microservice returned HTTP ${res.status}`)
    }

    const data = await res.json()
    return NextResponse.json(data)
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'ML service unreachable'
    return NextResponse.json({
      status: 'fallback',
      verdict: 'review_recommended',
      overall_consistency_score: 0.60,
      is_fallback: true,
      service_status: errorMsg,
      checklist: [
        { field: 'service', status: 'fallback', detail: 'ML microservice offline; assigned to admin manual verification queue' }
      ],
      discrepancies: [],
      recommended_action: 'Manual administrative review required before publishing',
    })
  }
}
