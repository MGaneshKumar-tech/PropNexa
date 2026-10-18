import { NextResponse } from 'next/server'

interface SuitabilityRequestBody {
  monthly_income?: number
  proposed_price?: number
  tenure_months?: number
  employment_type?: string
}

export async function POST(request: Request) {
  let body: SuitabilityRequestBody = {}
  try {
    body = await request.json()
    const mlServerUrl = process.env.NEXT_PUBLIC_ML_SERVICE_URL || 'http://127.0.0.1:8000'

    const res = await fetch(`${mlServerUrl}/application-suitability`, {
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
    // Transparent deterministic fallback evaluating rent-to-income ratio
    const { monthly_income = 100000, proposed_price = 30000 } = body
    const rentRatio = monthly_income > 0 ? (proposed_price / monthly_income) * 100.0 : 0
    let score = 95.0
    let risk = 'low'
    let status = 'Strong Affordability'

    if (rentRatio > 30.0 && rentRatio <= 40.0) {
      score = 80.0
      risk = 'moderate'
      status = 'Acceptable Affordability'
    } else if (rentRatio > 40.0 && rentRatio <= 50.0) {
      score = 65.0
      risk = 'medium_high'
      status = 'Requires Guarantor / Manual Review'
    } else if (rentRatio > 50.0) {
      score = 45.0
      risk = 'high'
      status = 'High Rent Burden'
    }

    return NextResponse.json({
      status: 'fallback',
      suitability_score: score,
      risk_level: risk,
      rent_to_income_ratio_percent: Math.round(rentRatio * 10) / 10,
      evaluation_summary: status,
      human_review_recommended: rentRatio > 40.0,
      is_fallback: true,
      service_status: errorMsg,
      explanation: [
        `Rent burden is ${Math.round(rentRatio * 10) / 10}% of verified monthly income.`,
        'Evaluation complies with non-discrimination standards by assessing financial affordability only.',
        'Model status: Python ML engine offline; running rule-based affordability review',
      ],
    })
  }
}
