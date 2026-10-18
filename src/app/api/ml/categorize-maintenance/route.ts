import { NextResponse } from 'next/server'

interface MaintenanceRequestBody {
  description?: string
}

export async function POST(request: Request) {
  let body: MaintenanceRequestBody = {}
  try {
    body = await request.json()
    const mlServerUrl = process.env.NEXT_PUBLIC_ML_SERVICE_URL || 'http://127.0.0.1:8000'

    const res = await fetch(`${mlServerUrl}/categorize-maintenance`, {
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
    const errorMsg = error instanceof Error ? error.message : 'Service unreachable'
    // Transparent deterministic fallback NLP heuristic if Python server is offline
    const desc = (body.description || '').toLowerCase()
    let category = 'other'
    let priority = 'medium'

    if (desc.match(/leak|water|pipe|tap|drain|sink/)) {
      category = 'plumbing'
      priority = desc.includes('leak') || desc.includes('burst') ? 'high' : 'medium'
    } else if (desc.match(/spark|power|switch|wire|light/)) {
      category = 'electrical'
      priority = desc.includes('spark') ? 'urgent' : 'high'
    } else if (desc.match(/ac|cooling|heater|geyser/)) {
      category = 'hvac'
      priority = 'medium'
    } else if (desc.match(/door|wall|crack|paint|lock/)) {
      category = 'structural'
      priority = 'low'
    }

    return NextResponse.json({
      status: 'fallback',
      category,
      suggested_priority: priority,
      extracted_keywords: desc.split(' ').filter((w: string) => w.length > 4).slice(0, 5),
      is_fallback: true,
      service_status: errorMsg,
      explanation: 'Model status: Python ML engine offline; running rule-based keyword triage',
    })
  }
}
