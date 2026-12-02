import { NextRequest, NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { fetchAdminProfilesList } from '@/lib/security/profileAccess.ts'

export async function GET() {
  try {
    const authResult = await requireAuth(['admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const { profiles, error } = await fetchAdminProfilesList(supabase)

    if (error) {
      return NextResponse.json({ error }, { status: 500 })
    }

    // If service role is configured, enrich with Auth suspension/verification status
    const bannedMap = new Map<string, { banned: boolean; confirmed: boolean }>()
    if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
      try {
        const adminClient = await createAdminClient()
        const { data: authUsersData } = await adminClient.auth.admin.listUsers({ perPage: 200 })
        for (const u of authUsersData?.users || []) {
          const bannedUntil = (u as unknown as { banned_until?: string | null }).banned_until
          const isBanned = Boolean(bannedUntil && new Date(bannedUntil) > new Date())
          bannedMap.set(u.id, {
            banned: isBanned,
            confirmed: Boolean(u.email_confirmed_at),
          })
        }
      } catch {
        // Non-blocking if auth admin API is unreachable
      }
    }

    const enriched = (profiles || []).map((p) => {
      const authInfo = bannedMap.get(p.id)
      return {
        ...p,
        account_status: authInfo?.banned ? 'suspended' : 'active',
        email_confirmed: authInfo?.confirmed ?? true,
      }
    })

    return NextResponse.json({
      success: true,
      users: enriched,
      counts: {
        total: enriched.length,
        customers: enriched.filter((u) => u.role === 'customer').length,
        owners: enriched.filter((u) => u.role === 'owner').length,
        admins: enriched.filter((u) => u.role === 'admin').length,
      },
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to list users'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authResult = await requireAuth(['admin'])
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const body = await request.json().catch(() => ({}))
    const { user_id, action } = body

    if (!user_id || !['suspend', 'activate'].includes(action)) {
      return NextResponse.json(
        { error: 'Valid user_id and action ("suspend" or "activate") are required.' },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    const { profiles: allAdminProfiles, error: profListErr } = await fetchAdminProfilesList(supabase)
    const targetProfile = allAdminProfiles.find((p) => p.id === user_id) || null

    if (profListErr || !targetProfile) {
      return NextResponse.json({ error: 'Target user not found.' }, { status: 404 })
    }

    if (targetProfile.role === 'admin' || targetProfile.id === authResult.context.user.id) {
      return NextResponse.json(
        { error: 'The single platform administrator account cannot be suspended or modified here.' },
        { status: 403 }
      )
    }

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
      return NextResponse.json(
        {
          error:
            'SUPABASE_SERVICE_ROLE_KEY is not configured in server environment. Add it to .env.local to enable Auth account suspension.',
        },
        { status: 503 }
      )
    }

    const adminClient = await createAdminClient()
    const banDuration = action === 'suspend' ? '876000h' : 'none'
    const { error: authUpdateErr } = await adminClient.auth.admin.updateUserById(user_id, {
      ban_duration: banDuration,
    })

    if (authUpdateErr) {
      return NextResponse.json({ error: authUpdateErr.message }, { status: 500 })
    }

    await supabase.from('audit_logs').insert({
      user_id: authResult.context.user.id,
      action: action === 'suspend' ? 'USER_ACCOUNT_SUSPENDED' : 'USER_ACCOUNT_ACTIVATED',
      entity_type: 'profile',
      entity_id: user_id,
      metadata: {
        target_email: targetProfile.email,
        target_role: targetProfile.role,
      },
    })

    await supabase.from('notifications').insert({
      user_id,
      title: action === 'suspend' ? 'Account Suspended' : 'Account Reactivated',
      message:
        action === 'suspend'
          ? 'Your account access was temporarily suspended by platform administration.'
          : 'Your account access has been restored by platform administration.',
      type: 'admin_action',
      link: '/settings',
    })

    return NextResponse.json({
      success: true,
      user_id,
      account_status: action === 'suspend' ? 'suspended' : 'active',
      message: `Account ${targetProfile.email} has been ${action === 'suspend' ? 'suspended' : 'reactivated'}.`,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Account moderation failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
