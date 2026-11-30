import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const userId = authResult.context.user.id

    const { data: notifications, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const unreadCount = (notifications || []).filter((n: any) => !n.is_read).length

    return NextResponse.json({
      success: true,
      notifications: notifications || [],
      unread_count: unreadCount,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve notifications'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const userId = authResult.context.user.id
    const body = await request.json().catch(() => ({}))
    const { id, mark_all_read } = body

    if (mark_all_read) {
      const { error: markErr } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false)

      if (markErr) {
        return NextResponse.json({ error: markErr.message }, { status: 500 })
      }

      return NextResponse.json({ success: true, message: 'All notifications marked as read' })
    }

    if (!id) {
      return NextResponse.json({ error: 'Notification ID or mark_all_read is required' }, { status: 400 })
    }

    const { data: updated, error: updateErr } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single()

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, notification: updated })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update notification'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
