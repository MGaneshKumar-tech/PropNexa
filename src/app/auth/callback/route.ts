import { createClient } from '@/lib/supabase/server'
import { NextResponse, type NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const next = requestUrl.searchParams.get('next')

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      // Determine user role to route to appropriate dashboard if next is not specified
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        if (next && next.startsWith('/')) {
          return NextResponse.redirect(new URL(next, requestUrl.origin))
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single()

        const role = profile?.role || user.user_metadata?.role || 'customer'
        if (role === 'owner') {
          return NextResponse.redirect(new URL('/owner', requestUrl.origin))
        } else if (role === 'admin') {
          return NextResponse.redirect(new URL('/admin', requestUrl.origin))
        } else {
          return NextResponse.redirect(new URL('/customer', requestUrl.origin))
        }
      }
    }
  }

  // If code exchange failed or no code provided, redirect to login with notification
  return NextResponse.redirect(new URL('/login?verified=true', requestUrl.origin))
}
