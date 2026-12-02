import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { fetchAdminProfilesList } from '@/lib/security/profileAccess.ts'

export async function GET() {
  try {
    const authResult = await requireAuth(['admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const [{ data: logs, error }, { profiles }] = await Promise.all([
      supabase
        .from('audit_logs')
        .select('id, user_id, action, entity_type, entity_id, metadata, created_at, profiles:user_id(full_name)')
        .order('created_at', { ascending: false })
        .limit(100),
      fetchAdminProfilesList(supabase),
    ])

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const profMap = new Map(profiles.map((p) => [p.id, p]))

    const enrichedLogs = (logs || []).map((log: any) => {
      const actor = log.user_id ? profMap.get(log.user_id) : undefined
      const fallbackActor = Array.isArray(log.profiles) ? log.profiles[0] : log.profiles
      return {
        ...log,
        profiles: actor
          ? { full_name: actor.full_name, email: actor.email, role: actor.role }
          : fallbackActor || null,
      }
    })

    return NextResponse.json({ success: true, logs: enrichedLogs })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch audit logs'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
