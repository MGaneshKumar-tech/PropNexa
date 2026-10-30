import { NextResponse } from 'next/server'

interface SuitabilityRequestBody {
  monthly_income?: number
  proposed_price?: number
  tenure_months?: number
  employment_type?: string
}

export async function POST(request: Request) {
  try {
    const body: SuitabilityRequestBody = await request.json()
    // Deterministic mathematical affordability scoring evaluating rent-to-income ratio
    const monthly_income = Number(body.monthly_income) || 100000
    const proposed_price = Number(body.proposed_price) || 30000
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
      status: 'success',
      suitability_score: score,
      risk_level: risk,
      rent_to_income_ratio_percent: Math.round(rentRatio * 10) / 10,
      evaluation_summary: status,
      human_review_recommended: rentRatio > 40.0,
      algorithm: 'Mathematical Rent-to-Income Affordability Ratio',
      explanation: [
        `Rent burden is ${Math.round(rentRatio * 10) / 10}% of declared monthly income.`,
        'Evaluation complies with fair housing standards by assessing financial ratio metrics only.',
        'Objective deterministic scoring without external ML or paid APIs.',
      ],
    })
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Invalid request payload'
    return NextResponse.json({ error: errorMsg }, { status: 400 })
  }
}

