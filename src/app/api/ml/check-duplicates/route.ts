import { NextResponse } from 'next/server'

interface DuplicateRequestBody {
  id?: string
  title: string
  locality?: string
  city?: string
  address?: string
  description: string
  area_sqft?: number
  price?: number
}

export async function POST(request: Request) {
  let body: Partial<DuplicateRequestBody> = {}
  try {
    body = await request.json()
    const mlServerUrl = process.env.NEXT_PUBLIC_ML_SERVICE_URL || 'http://127.0.0.1:8000'

    const res = await fetch(`${mlServerUrl}/check-duplicates`, {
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
    // Transparent fallback
    return NextResponse.json({
      status: 'fallback',
      is_duplicate_suspected: false,
      similarity_score: 0.0,
      matched_listing_id: null,
      confidence: 0.70,
      is_fallback: true,
      service_status: errorMsg,
      reasons: ['Python ML duplicate engine offline; bypassed duplicate check for manual admin review.'],
      action_recommendation: 'Proceed to publish queue with pending review',
    })
  }
}
