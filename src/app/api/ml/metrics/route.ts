import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export async function GET() {
  try {
    const mlServerUrl = process.env.NEXT_PUBLIC_ML_SERVICE_URL || 'http://127.0.0.1:8000'

    // Try fetching live from python service
    try {
      const rentRes = await fetch(`${mlServerUrl}/metrics/rent`, { signal: AbortSignal.timeout(3500) })
      const maintRes = await fetch(`${mlServerUrl}/metrics/maintenance`, { signal: AbortSignal.timeout(3500) })
      if (rentRes.ok && maintRes.ok) {
        const rentMetrics = await rentRes.json()
        const maintMetrics = await maintRes.json()
        return NextResponse.json({
          source: 'live_ml_service',
          rent: rentMetrics,
          maintenance: maintMetrics,
        })
      }
    } catch {
      // microservice might be offline; fall back to local JSON files
    }

    // Read directly from disk
    const rentPath = path.join(process.cwd(), 'ml_service', 'models', 'rent_evaluation_metrics.json')
    const maintPath = path.join(process.cwd(), 'ml_service', 'models', 'maintenance_evaluation_metrics.json')

    const rentMetrics = fs.existsSync(rentPath) ? JSON.parse(fs.readFileSync(rentPath, 'utf8')) : null
    const maintMetrics = fs.existsSync(maintPath) ? JSON.parse(fs.readFileSync(maintPath, 'utf8')) : null

    return NextResponse.json({
      source: 'filesystem_cache',
      rent: rentMetrics,
      maintenance: maintMetrics,
    })
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Failed to load metrics'
    return NextResponse.json({ error: errorMsg }, { status: 500 })
  }
}
