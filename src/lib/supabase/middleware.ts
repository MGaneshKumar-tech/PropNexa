import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { fetchOwnProfile } from '@/lib/security/profileAccess.ts'
import { INTERNAL_AUTH_HEADER, signInternalAuthContext } from '@/lib/security/internalAuthToken.ts'
import { isSupabaseConnectionError } from '@/lib/utils/supabaseError.ts'

export async function updateSession(request: NextRequest) {
  // Always strip untrusted incoming internal auth header first
  const requestHeaders = new Headers(request.headers)
  requestHeaders.delete(INTERNAL_AUTH_HEADER)

  let supabaseResponse = NextResponse.next({
    request: { headers: requestHeaders },
  })

  const url = request.nextUrl.clone()
  const pathname = url.pathname

  // Skip middleware auth round-trips for prefetches and API routes (API handlers strictly run requireAuth())
  if (
    request.headers.get('purpose') === 'prefetch' ||
    request.headers.get('next-router-prefetch') ||
    pathname.startsWith('/api/')
  ) {
    return supabaseResponse
  }

  const isAdminLoginRoute = pathname === '/admin/login'
  const protectedPrefixes = ['/customer', '/owner', '/admin', '/settings']
  const isProtectedRoute = !isAdminLoginRoute && protectedPrefixes.some((prefix) => pathname.startsWith(prefix))

  const hasAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith('sb-'))

  // Fast-path when no Supabase session cookies are present
  if (!hasAuthCookie) {
    if (isProtectedRoute) {
      if (pathname.startsWith('/admin')) {
        url.pathname = '/admin/login'
        url.searchParams.set('redirect', pathname)
        return NextResponse.redirect(url)
      }
      url.pathname = '/login'
      url.searchParams.set('redirect', pathname)
      if (pathname.startsWith('/owner')) url.searchParams.set('portal', 'owner')
      else if (pathname.startsWith('/customer')) url.searchParams.set('portal', 'customer')
      return NextResponse.redirect(url)
    }
    return supabaseResponse
  }

  // Only perform remote auth verification on protected routes or when refreshing stale session on auth pages
  if (!isProtectedRoute && !isAdminLoginRoute) {
    return supabaseResponse
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    'placeholder-key'

  const supabase = createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request: { headers: requestHeaders },
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  let user: { id: string; email?: string } | null = null
  let authError: unknown = null

  try {
    const authResult = await supabase.auth.getUser()
    user = authResult.data?.user ?? null
    authError = authResult.error ?? null
  } catch (err) {
    authError = err
  }

  const clearAuthCookiesOnResponse = (res: NextResponse) => {
    for (const c of request.cookies.getAll()) {
      if (c.name.startsWith('sb-')) {
        res.cookies.delete(c.name)
      }
    }
    return res
  }

  if (!user && isProtectedRoute) {
    const unreachable = isSupabaseConnectionError(authError)
    const errMsg =
      authError && typeof authError === 'object' && 'message' in authError
        ? String((authError as { message?: string }).message || '')
        : ''
    const isBrokenRefreshToken = /refresh_token_not_found|invalid refresh token|jwt expired/i.test(errMsg)

    if (pathname.startsWith('/admin')) {
      url.pathname = '/admin/login'
      url.searchParams.set('redirect', pathname)
      if (unreachable) url.searchParams.set('error', 'service_unavailable')
      const redirectRes = NextResponse.redirect(url)
      return isBrokenRefreshToken ? clearAuthCookiesOnResponse(redirectRes) : redirectRes
    }
    url.pathname = '/login'
    url.searchParams.set('redirect', pathname)
    if (pathname.startsWith('/owner')) url.searchParams.set('portal', 'owner')
    else if (pathname.startsWith('/customer')) url.searchParams.set('portal', 'customer')
    if (unreachable) url.searchParams.set('error', 'service_unavailable')
    const redirectRes = NextResponse.redirect(url)
    return isBrokenRefreshToken ? clearAuthCookiesOnResponse(redirectRes) : redirectRes
  }

  // Authoritative DB role enforcement on protected routes
  if (user && (isProtectedRoute || isAdminLoginRoute)) {
    const profile = await fetchOwnProfile(supabase, user.id)
    const userRole = profile?.role

    if (!userRole || !profile) {
      if (isAdminLoginRoute) return supabaseResponse
      url.pathname = '/login'
      url.search = ''
      url.searchParams.set('error', 'missing_profile')
      return NextResponse.redirect(url)
    }

    if (isAdminLoginRoute && userRole === 'admin') {
      url.pathname = '/admin'
      url.search = ''
      return NextResponse.redirect(url)
    }

    if (pathname.startsWith('/admin') && !isAdminLoginRoute && userRole !== 'admin') {
      url.pathname = userRole === 'owner' ? '/owner' : '/customer'
      url.search = ''
      return NextResponse.redirect(url)
    }

    if (pathname.startsWith('/owner') && userRole !== 'owner') {
      url.pathname = userRole === 'admin' ? '/admin' : '/customer'
      url.search = ''
      return NextResponse.redirect(url)
    }

    if (pathname.startsWith('/customer') && userRole !== 'customer') {
      url.pathname = userRole === 'admin' ? '/admin' : '/owner'
      url.search = ''
      return NextResponse.redirect(url)
    }

    // Forward cryptographically signed session context to Server Layouts so they skip duplicate auth round-trips
    const signedCtx = await signInternalAuthContext({
      uid: user.id,
      email: user.email || profile.email,
      fullName: profile.full_name,
      phone: profile.phone ?? null,
      role: userRole,
    })
    if (signedCtx) {
      requestHeaders.set(INTERNAL_AUTH_HEADER, signedCtx)
      const nextRes = NextResponse.next({
        request: { headers: requestHeaders },
      })
      supabaseResponse.cookies.getAll().forEach((c) => nextRes.cookies.set(c))
      return nextRes
    }
  }

  return supabaseResponse
}
