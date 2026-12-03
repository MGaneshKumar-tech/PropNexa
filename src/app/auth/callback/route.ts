import { createClient } from '@/lib/supabase/server'
import { NextResponse, type NextRequest } from 'next/server'
import { fetchOwnProfile, PropNexaRole } from '@/lib/security/profileAccess.ts'
import type { EmailOtpType } from '@supabase/supabase-js'

function isSafeRedirectForRole(nextPath: string | null, role: PropNexaRole): string | null {
  if (!nextPath || !nextPath.startsWith('/') || nextPath.startsWith('//')) return null
  if (role === 'admin') return nextPath
  if (nextPath.startsWith('/admin')) return null
  if (role === 'customer' && nextPath.startsWith('/owner')) return null
  if (role === 'owner' && nextPath.startsWith('/customer')) return null
  return nextPath
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const tokenHash = requestUrl.searchParams.get('token_hash')
  const otpType = requestUrl.searchParams.get('type') as EmailOtpType | null
  const next = requestUrl.searchParams.get('next')

  const supabase = await createClient()
  let verifiedUser: { id: string } | null = null
  let sessionReady = false

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      sessionReady = true
      verifiedUser = data?.user ?? null
    }
  } else if (tokenHash && otpType) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType,
    })
    if (!error) {
      sessionReady = true
      verifiedUser = data?.user ?? null
    }
  }

  if (sessionReady) {
    const user =
      verifiedUser ??
      (await supabase.auth.getUser()).data?.user ??
      null

    if (user) {
      const profile = await fetchOwnProfile(supabase, user.id)
      if (!profile) {
        return NextResponse.redirect(new URL('/login?error=missing_profile', requestUrl.origin))
      }

      const safeNext = isSafeRedirectForRole(next, profile.role)
      if (safeNext) {
        return NextResponse.redirect(new URL(safeNext, requestUrl.origin))
      }

      if (profile.role === 'owner') {
        return NextResponse.redirect(new URL('/owner', requestUrl.origin))
      }
      if (profile.role === 'admin') {
        return NextResponse.redirect(new URL('/admin', requestUrl.origin))
      }
      return NextResponse.redirect(new URL('/customer', requestUrl.origin))
    }
  }

  // If code/token exchange failed or no valid parameters were provided
  return NextResponse.redirect(new URL('/login?error=auth_callback_failed', requestUrl.origin))
}
