import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchOwnProfile } from '@/lib/security/profileAccess.ts'
import { checkRateLimit } from '@/lib/security/rateLimit.ts'

export async function POST(request: NextRequest) {
  try {
    const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
    const rate = checkRateLimit(clientIp, 'auth-admin-login', { limit: 10, windowMs: 60 * 1000 })
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many authentication attempts. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      )
    }

    const body = await request.json().catch(() => null)
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    const redirectPath = typeof body?.redirect === 'string' ? body.redirect : null

    if (!email || !password) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (authError || !authData.user || !authData.session) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 })
    }

    const profile = await fetchOwnProfile(supabase, authData.user.id)
    if (!profile || profile.role !== 'admin') {
      await supabase.auth.signOut()
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 })
    }

    const safeTarget =
      redirectPath && redirectPath.startsWith('/admin') && redirectPath !== '/admin/login'
        ? redirectPath
        : '/admin'

    return NextResponse.json({
      success: true,
      role: 'admin',
      redirectTo: safeTarget,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Administrator authentication failed.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
