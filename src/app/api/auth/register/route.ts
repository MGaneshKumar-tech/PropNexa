import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchOwnProfile } from '@/lib/security/profileAccess.ts'
import { checkRateLimit } from '@/lib/security/rateLimit.ts'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export async function POST(request: NextRequest) {
  try {
    const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
    const rate = checkRateLimit(clientIp, 'auth-register', { limit: 15, windowMs: 60 * 1000 })
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many registration attempts. Please try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      )
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid registration payload.' }, { status: 400 })
    }

    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : ''
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const rawRole = typeof body.role === 'string' ? body.role.trim().toLowerCase() : ''
    const acceptedTerms = Boolean(body.acceptedTerms)

    if (fullName.length < 2 || fullName.length > 120) {
      return NextResponse.json({ error: 'Please enter your full name (at least 2 characters).' }, { status: 400 })
    }
    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }
    if (phone.replace(/\D/g, '').length < 7) {
      return NextResponse.json({ error: 'Please enter a valid phone number.' }, { status: 400 })
    }
    if (password.length < 6 || password.length > 128) {
      return NextResponse.json({ error: 'Password must be between 6 and 128 characters.' }, { status: 400 })
    }
    if (!acceptedTerms) {
      return NextResponse.json({ error: 'You must agree to the Terms of Service and Privacy Policy.' }, { status: 400 })
    }

    // Strictly validate public role; public registration can never create admins
    if (rawRole !== 'customer' && rawRole !== 'owner') {
      return NextResponse.json({ error: 'Invalid account type selected.' }, { status: 400 })
    }
    const safeRole: 'customer' | 'owner' = rawRole

    const supabase = await createClient()
    const origin = new URL(request.url).origin

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${origin}/auth/callback`,
        data: {
          full_name: fullName,
          phone,
          role: safeRole,
        },
      },
    })

    if (error) {
      const msg = error.message || 'Registration failed.'
      const lower = msg.toLowerCase()
      if (lower.includes('already registered') || lower.includes('already exists')) {
        return NextResponse.json(
          { error: 'An account with this email address already exists. Please sign in instead.' },
          { status: 409 }
        )
      }
      if (lower.includes('rate limit') || error.status === 429) {
        return NextResponse.json(
          { error: 'Authentication email rate limit reached. Please wait a moment and try again.' },
          { status: 429 }
        )
      }
      if (lower.includes('invalid api key') || lower.includes('apikey')) {
        return NextResponse.json(
          { error: 'Supabase configuration error. Verify NEXT_PUBLIC_SUPABASE_ANON_KEY on the server.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: msg }, { status: 400 })
    }

    // Supabase obfuscates duplicate emails by returning empty identities when confirmation is enabled
    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return NextResponse.json(
        { error: 'An account with this email address already exists. Please sign in instead.' },
        { status: 409 }
      )
    }

    if (!data?.user) {
      return NextResponse.json({ error: 'Unable to create account. Please try again.' }, { status: 500 })
    }

    // Active session issued immediately (email confirmation disabled in Supabase Auth)
    if (data.session) {
      const profile = await fetchOwnProfile(supabase, data.user.id)
      if (!profile) {
        // Never leave a partial/unprofiled authenticated session active
        await supabase.auth.signOut()
        return NextResponse.json(
          { error: 'Account profile initialization failed. Please try again or contact support.' },
          { status: 500 }
        )
      }

      const resolvedRole: 'customer' | 'owner' = profile.role === 'owner' ? 'owner' : 'customer'
      return NextResponse.json({
        success: true,
        authenticated: true,
        role: resolvedRole,
        redirectTo: resolvedRole === 'owner' ? '/owner' : '/customer',
      })
    }

    // Confirmation is enabled in Supabase project settings -> do not fake verification or auto-login
    return NextResponse.json(
      {
        success: true,
        authenticated: false,
        requiresEmailConfirmation: true,
        email,
        portal: safeRole,
      },
      { status: 201 }
    )
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'An unexpected error occurred during registration.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
