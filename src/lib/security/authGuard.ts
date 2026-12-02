import { cache } from 'react'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { fetchOwnProfile, PropNexaRole } from './profileAccess.ts'
import { INTERNAL_AUTH_HEADER, verifyInternalAuthContext } from './internalAuthToken.ts'

export type UserRole = PropNexaRole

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

const resolveServerSession = cache(async (): Promise<
  | { success: true; context: AuthContext }
  | { success: false; status: number; error: string }
> => {
  try {
    // Fast-path for RSC layouts when middleware already verified user + DB role on the same request
    try {
      const hdrs = await headers()
      const signed = hdrs.get(INTERNAL_AUTH_HEADER)
      if (signed) {
        const verified = await verifyInternalAuthContext(signed)
        if (verified) {
          return {
            success: true,
            context: {
              user: { id: verified.uid, email: verified.email },
              profile: {
                id: verified.uid,
                email: verified.email,
                full_name: verified.fullName,
                role: verified.role,
                phone: verified.phone ?? undefined,
              },
            },
          }
        }
      }
    } catch {
      // Fall through to full Supabase verification when headers() is unavailable
    }

    const supabase = await createClient()
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user || !user.email) {
      return { success: false, status: 401, error: 'Unauthorized: Valid authentication session required.' }
    }

    const profile = await fetchOwnProfile(supabase, user.id)

    if (!profile) {
      return { success: false, status: 403, error: 'Forbidden: User profile not found.' }
    }

    const role = profile.role as UserRole

    return {
      success: true,
      context: {
        user: { id: user.id, email: user.email },
        profile: {
          id: profile.id,
          email: profile.email,
          full_name: profile.full_name,
          role,
          phone: profile.phone ?? undefined,
        },
      },
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Authentication verification failed'
    return { success: false, status: 500, error: message }
  }
})

/**
 * Server-Side Session and Role Verification
 * Deduplicated per RSC request via React cache(); validates JWT + authoritative DB profile.
 */
export async function requireAuth(allowedRoles?: UserRole[]): Promise<
  | { success: true; context: AuthContext }
  | { success: false; status: number; error: string }
> {
  const baseResult = await resolveServerSession()
  if (!baseResult.success) {
    return baseResult
  }

  const role = baseResult.context.profile.role
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return {
      success: false,
      status: 403,
      error: `Forbidden: Account role '${role}' is not authorized for this operation.`,
    }
  }

  return baseResult
}
