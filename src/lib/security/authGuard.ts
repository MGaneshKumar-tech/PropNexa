import { createClient } from '@/lib/supabase/server'

export type UserRole = 'customer' | 'owner' | 'admin'

export interface AuthContext {
  user: {
    id: string
    email: string
  }
  profile: {
    id: string
    email: string
    full_name: string
    role: UserRole
    phone?: string
  }
}

/**
 * Server-Side Session and Role Verification
 * Validates the JWT cookie on the server and checks the profile table directly.
 * Rejects unauthenticated requests or mismatched roles without trusting client input.
 */
export async function requireAuth(allowedRoles?: UserRole[]): Promise<
  | { success: true; context: AuthContext }
  | { success: false; status: number; error: string }
> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user || !user.email) {
      return { success: false, status: 401, error: 'Unauthorized: Valid authentication session required.' }
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, email, full_name, role, phone')
      .eq('id', user.id)
      .single()

    if (profileError || !profile) {
      return { success: false, status: 403, error: 'Forbidden: User profile not found.' }
    }

    const role = profile.role as UserRole

    if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
      return {
        success: false,
        status: 403,
        error: `Forbidden: Account role '${role}' is not authorized for this operation.`,
      }
    }

    return {
      success: true,
      context: {
        user: { id: user.id, email: user.email },
        profile: {
          id: profile.id,
          email: profile.email,
          full_name: profile.full_name,
          role,
          phone: profile.phone,
        },
      },
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Authentication verification failed'
    return { success: false, status: 500, error: message }
  }
}
