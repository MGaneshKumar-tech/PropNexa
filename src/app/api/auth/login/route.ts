import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchOwnProfile } from '@/lib/security/profileAccess.ts'
import { checkRateLimit } from '@/lib/security/rateLimit.ts'
import { isSupabaseConnectionError, buildSafeApiErrorPayload } from '@/lib/utils/supabaseError.ts'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function isSafeRoleRedirect(path: string | null | undefined, role: 'customer' | 'owner'): string | null {
  if (!path || !path.startsWith('/') || path.startsWith('//')) return null
  if (path.startsWith('/admin') || path.startsWith('/login') || path.startsWith('/register')) return null
  if (role === 'customer' && path.startsWith('/owner')) return null
  if (role === 'owner' && path.startsWith('/customer')) return null
  return path
}

export async function POST(request: NextRequest) {
  try {
    const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
    const rate = checkRateLimit(clientIp, 'auth-login', { limit: 25, windowMs: 60 * 1000 })
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Please wait ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      )
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid login payload.' }, { status: 400 })
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const portal = body.portal === 'owner' ? 'owner' : body.portal === 'customer' ? 'customer' : null
    const redirectPath = typeof body.redirect === 'string' ? body.redirect : null

    if (!EMAIL_REGEX.test(email) || !password) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 400 })
    }
    if (!portal) {
      return NextResponse.json({ error: 'Please choose Customer or Property Owner portal.' }, { status: 400 })
    }

    const supabase = await createClient()

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (authError) {
      if (isSupabaseConnectionError(authError)) {
        return NextResponse.json(
          {
            error:
              'Authentication service is temporarily unreachable. Please confirm the Supabase project is active and retry.',
            code: 'SUPABASE_UNREACHABLE',
          },
          { status: 503 }
        )
      }
      const msg = authError.message || ''
      if (msg.includes('Email not confirmed')) {
        return NextResponse.json(
          {
            error:
              'This account email is not confirmed in Supabase Auth yet. Confirm it via the email link or disable "Confirm email" and mark existing accounts confirmed in Supabase Dashboard.',
            code: 'EMAIL_NOT_CONFIRMED',
            email,
          },
          { status: 403 }
        )
      }
      if (msg.toLowerCase().includes('invalid api key') || msg.includes('apikey')) {
        return NextResponse.json(
          { error: 'Supabase configuration error. Verify NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 })
    }

    if (!authData.user || !authData.session) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 })
    }

    // Trusted DB role from public.profiles via SECURITY DEFINER RPC
    const profile = await fetchOwnProfile(supabase, authData.user.id)

    if (!profile) {
      await supabase.auth.signOut()
      return NextResponse.json(
        { error: 'User profile record was not found. Please contact support or register a new account.' },
        { status: 403 }
      )
    }

    // Strict portal match: never redirect across roles, never leak actual role
    if (profile.role !== portal) {
      await supabase.auth.signOut()
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 })
    }

    const targetPath =
      isSafeRoleRedirect(redirectPath, portal) || (portal === 'owner' ? '/owner' : '/customer')

    return NextResponse.json({
      success: true,
      role: portal,
      redirectTo: targetPath,
    })
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Authentication service failed.')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
  }
}
