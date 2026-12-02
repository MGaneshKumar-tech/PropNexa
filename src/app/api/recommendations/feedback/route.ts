import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const body = await request.json()
    const customerId = authResult.context.user.id

    const { property_id, recommendation_score, is_relevant, unmatched_reason, feedback_notes } = body

    if (!property_id || typeof is_relevant !== 'boolean') {
      return NextResponse.json(
        { error: 'Invalid feedback data: property_id and is_relevant boolean are required.' },
        { status: 400 }
      )
    }

    // Insert into recommendation_feedback table
    const { data: newFeedback, error: insertErr } = await supabase
      .from('recommendation_feedback')
      .insert({
        customer_id: customerId,
        property_id,
        recommendation_score: Number(recommendation_score) || null,
        is_relevant,
        unmatched_reason: is_relevant ? null : (unmatched_reason || 'other'),
        feedback_notes: feedback_notes ? String(feedback_notes).trim() : null,
      })
      .select()
      .single()

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: 'Recommendation feedback recorded successfully.',
      feedback: newFeedback,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Feedback recording failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const role = authResult.context.profile.role

    // Admin view: Aggregated quality metrics
    if (role === 'admin') {
      const { data: allFeedback, error: fetchErr } = await supabase
        .from('recommendation_feedback')
        .select('*, properties(title)')
        .order('created_at', { ascending: false })

      if (fetchErr) {
        return NextResponse.json({ error: fetchErr.message }, { status: 500 })
      }

      const rows = allFeedback || []
      const totalFeedback = rows.length
      const relevantCount = rows.filter((r) => r.is_relevant).length
      const notRelevantCount = totalFeedback - relevantCount
      const relevantRatio = totalFeedback > 0 ? Math.round((relevantCount / totalFeedback) * 100) : 0

      const reasonsBreakdown: Record<string, number> = {
        location_unsuitable: 0,
        price_too_high: 0,
        property_type_unsuitable: 0,
        facilities_missing: 0,
        other: 0,
      }

      rows.forEach((r) => {
        if (!r.is_relevant && r.unmatched_reason) {
          reasonsBreakdown[r.unmatched_reason] = (reasonsBreakdown[r.unmatched_reason] || 0) + 1
        }
      })

      return NextResponse.json({
        success: true,
        analytics: {
          totalEvaluations: totalFeedback,
          relevantCount,
          notRelevantCount,
          relevanceRate: relevantRatio,
          reasonsBreakdown,
          recentFeedback: rows.slice(0, 50),
        },
        summary: {
          total_feedback: totalFeedback,
          relevant_count: relevantCount,
          not_relevant_count: notRelevantCount,
          relevant_percentage: relevantRatio,
          reasons_breakdown: reasonsBreakdown,
        },
        recent_feedback: rows.slice(0, 50),
      })
    }

    // Customer view: Fetch own feedback history
    const { data: myFeedback, error: myFeedbackErr } = await supabase
      .from('recommendation_feedback')
      .select('*')
      .eq('customer_id', authResult.context.user.id)
      .order('created_at', { ascending: false })

    if (myFeedbackErr) {
      return NextResponse.json({ error: myFeedbackErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, feedback: myFeedback || [] })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve feedback'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
