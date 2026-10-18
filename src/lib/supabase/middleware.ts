import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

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
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Protected route redirects (App Router route group paths)
  const url = request.nextUrl.clone()
  const protectedPrefixes = ['/customer', '/owner', '/admin', '/settings']
  const isProtectedRoute = protectedPrefixes.some((prefix) => url.pathname.startsWith(prefix))

  if (!user && isProtectedRoute) {
    url.pathname = '/login'
    url.searchParams.set('redirect', request.nextUrl.pathname)
    return NextResponse.redirect(url)
  }

  // Role-based route authorization
  if (user && isProtectedRoute) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    const userRole = profile?.role || user.user_metadata?.role || 'customer'

    // Prevent non-admins from accessing /admin
    if (url.pathname.startsWith('/admin') && userRole !== 'admin') {
      url.pathname = userRole === 'owner' ? '/owner' : '/customer'
      return NextResponse.redirect(url)
    }

    // Direct owners away from customer-only view if appropriate, or prevent unauthorized crossover
    if (url.pathname.startsWith('/owner') && userRole === 'customer') {
      url.pathname = '/customer'
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}
