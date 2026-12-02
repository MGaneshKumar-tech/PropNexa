import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { fetchAdminProfilesList } from '@/lib/security/profileAccess.ts'
import { propertyReportSchema } from '@/lib/validation/schemas.ts'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const userId = authResult.context.user.id
    const userRole = authResult.context.profile.role

    let query = supabase
      .from('property_reports')
      .select(`
        *,
        properties (id, title, city, status, owner_id),
        reporter:reporter_id (full_name)
      `)
      .order('created_at', { ascending: false })

    if (userRole !== 'admin') {
      // Non-admins see only their own submitted reports
      query = query.eq('reporter_id', userId)
    }

    const { data: reports, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    let enrichedReports = reports || []
    if (userRole === 'admin' && enrichedReports.length > 0) {
      const { profiles } = await fetchAdminProfilesList(supabase)
      const profMap = new Map(profiles.map((p) => [p.id, p]))
      enrichedReports = enrichedReports.map((r: any) => {
        const rep = profMap.get(r.reporter_id)
        return {
          ...r,
          reporter: {
            full_name: rep?.full_name || r.reporter?.full_name || 'User',
            email: rep?.email || '',
          },
        }
      })
    }

    return NextResponse.json({ success: true, reports: enrichedReports })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve reports'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const body = await request.json()

    const validation = propertyReportSchema.safeParse(body)
    if (!validation.success) {
      return NextResponse.json({ error: 'Invalid report data', details: validation.error.format() }, { status: 400 })
    }

    const reportData = validation.data
    const reporterId = authResult.context.user.id

    const { data: newReport, error: insertError } = await supabase
      .from('property_reports')
      .insert({
        property_id: reportData.property_id,
        reporter_id: reporterId,
        reason: reportData.reason,
        description: reportData.description,
        status: 'pending',
      })
      .select()
      .single()

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: 'Report submitted successfully. Our administrative moderation team will review this listing.',
      report: newReport,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to submit report'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authResult = await requireAuth(['admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const body = await request.json()
    const { report_id, status, admin_notes, property_action } = body

    if (!report_id || !status) {
      return NextResponse.json({ error: 'Report ID and status are required' }, { status: 400 })
    }

    const { data: updatedReport, error: updateErr } = await supabase
      .from('property_reports')
      .update({
        status,
        admin_notes: admin_notes || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', report_id)
      .select('*, properties(id, title)')
      .single()

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    // Optional admin action on property (e.g. pause or archive listing)
    if (property_action && updatedReport.property_id) {
      await supabase
        .from('properties')
        .update({ status: property_action, updated_at: new Date().toISOString() })
        .eq('id', updatedReport.property_id)
    }

    return NextResponse.json({ success: true, report: updatedReport })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to moderate report'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
