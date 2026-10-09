import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const mlServerUrl = process.env.NEXT_PUBLIC_ML_SERVICE_URL || 'http://127.0.0.1:8000'

    const res = await fetch(`${mlServerUrl}/predict-rent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    if (!res.ok) {
      // Fallback calculation if Python FastAPI server is not actively running
      const { area_sqft = 1000, bedrooms = 2, city = 'Chennai' } = body
      const baseRent = area_sqft * 24
      const minRent = Math.round(baseRent * 0.94)
      const maxRent = Math.round(baseRent * 1.06)

      return NextResponse.json({
        status: 'fallback',
        estimated_rent_min: minRent,
        estimated_rent_max: maxRent,
        confidence_score: 0.85,
        explanatory_factors: [
          `Fallback rent calculation applied for ${city}`,
          `Estimated base rate for ${area_sqft} Sq.Ft and ${bedrooms} BHK`,
        ],
      })
    }

    const data = await res.json()
    return NextResponse.json(data)
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to contact ML server', details: error?.message },
      { status: 500 }
    )
  }
}
