import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'

// In-memory rate limiting to protect against brute-force bootstrap attempts
// Allows at most 5 failed attempts per 15-minute window per client IP
const failedAttempts = new Map<string, { count: number; resetAt: number }>()

function checkRateLimit(ip: string): { allowed: boolean; remaining: number } {
  const now = Date.now()
  const record = failedAttempts.get(ip)
  if (!record || now > record.resetAt) {
    failedAttempts.set(ip, { count: 0, resetAt: now + 15 * 60 * 1000 })
    return { allowed: true, remaining: 5 }
  }
  if (record.count >= 5) {
    return { allowed: false, remaining: 0 }
  }
  return { allowed: true, remaining: 5 - record.count }
}

function recordFailedAttempt(ip: string) {
  const now = Date.now()
  const record = failedAttempts.get(ip)
  if (!record || now > record.resetAt) {
    failedAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 })
  } else {
    record.count += 1
  }
}

function clearRateLimit(ip: string) {
  failedAttempts.delete(ip)
}

function secureSecretCompare(provided: string, required: string): boolean {
  const bufProvided = Buffer.from(provided, 'utf8')
  const bufRequired = Buffer.from(required, 'utf8')
  if (bufProvided.length !== bufRequired.length) {
    // Perform equal-length dummy comparison to preserve constant-time characteristics
    crypto.timingSafeEqual(bufProvided, bufProvided)
    return false
  }
  return crypto.timingSafeEqual(bufProvided, bufRequired)
}

export async function GET() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

    if (!supabaseUrl || !anonKey) {
      return NextResponse.json({ error: 'Supabase configuration is missing' }, { status: 500 })
    }

    const supabase = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    // Read-only check via column-safe RPC (never exposes admin PII or requires direct role column SELECT)
    const { data: rpcInitialized, error: rpcErr } = await supabase.rpc('is_admin_initialized')

    let isInitialized = false
    if (!rpcErr && typeof rpcInitialized === 'boolean') {
      isInitialized = rpcInitialized
    } else {
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
      if (serviceRoleKey) {
        const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
        const { count, error } = await serviceClient
          .from('profiles')
          .select('*', { count: 'exact', head: true })
          .eq('role', 'admin')
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }
        isInitialized = (count ?? 0) > 0
      } else {
        const { count, error } = await supabase
          .from('profiles')
          .select('*', { count: 'exact', head: true })
          .eq('role', 'admin')
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }
        isInitialized = (count ?? 0) > 0
      }
    }

    return NextResponse.json({
      initialized: isInitialized,
      adminCount: isInitialized ? 1 : 0,
      message: isInitialized
        ? 'Platform administrator is already established.'
        : 'Platform has no administrator. Bootstrap is available.',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to query bootstrap status'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown-client'

    // 1. Rate-limiting guard
    const rateCheck = checkRateLimit(ip)
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Too many failed bootstrap attempts. Please wait 15 minutes before trying again.' },
        { status: 429 }
      )
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    const requiredSecret = process.env.ADMIN_BOOTSTRAP_SECRET?.trim()

    // 2. Mandatory server-side configuration guard:
    // BOTH ADMIN_BOOTSTRAP_SECRET and SUPABASE_SERVICE_ROLE_KEY are strictly required.
    // The anonymous key is NEVER used for administrator promotion.
    if (!supabaseUrl) {
      return NextResponse.json(
        { error: 'Server configuration error: NEXT_PUBLIC_SUPABASE_URL is missing.' },
        { status: 500 }
      )
    }

    if (!requiredSecret) {
      return NextResponse.json(
        {
          error:
            'Admin bootstrap is locked. Configure ADMIN_BOOTSTRAP_SECRET in your server environment (.env.local) and pass it in the x-bootstrap-secret header.',
        },
        { status: 403 }
      )
    }

    if (!serviceRoleKey) {
      return NextResponse.json(
        {
          error:
            'Admin bootstrap is locked. SUPABASE_SERVICE_ROLE_KEY must be configured in your server environment (.env.local).',
        },
        { status: 403 }
      )
    }

    const body = await req.json().catch(() => ({}))
    const { email, secret } = body as { email?: unknown; secret?: unknown }

    const providedSecret = req.headers.get('x-bootstrap-secret') || (typeof secret === 'string' ? secret : '')

    // 3. Reject missing, mismatched, or service-role-substituted secrets using constant-time comparison
    if (
      !providedSecret ||
      secureSecretCompare(providedSecret, serviceRoleKey) ||
      !secureSecretCompare(providedSecret, requiredSecret)
    ) {
      recordFailedAttempt(ip)
      return NextResponse.json(
        { error: 'Unauthorized: Invalid or missing admin bootstrap secret.' },
        { status: 401 }
      )
    }

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json(
        { error: 'A valid registered email address is required to bootstrap the administrator account.' },
        { status: 400 }
      )
    }

    const sanitizedEmail = email.toLowerCase().trim()

    // 4. Create privileged server-side service-role client (never anon key)
    const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    // 5. Verify no administrator exists yet
    const { count: existingAdminCount, error: countErr } = await serviceClient
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'admin')

    if (countErr) {
      return NextResponse.json({ error: countErr.message }, { status: 500 })
    }

    if ((existingAdminCount ?? 0) > 0) {
      return NextResponse.json(
        { error: 'Platform administrator is already established. Only one administrator is permitted.' },
        { status: 409 }
      )
    }

    // 6. Verify the target account has already registered in public.profiles
    const { data: targetProfile, error: profErr } = await serviceClient
      .from('profiles')
      .select('id, email')
      .ilike('email', sanitizedEmail)
      .maybeSingle()

    if (profErr) {
      return NextResponse.json({ error: profErr.message }, { status: 500 })
    }

    if (!targetProfile) {
      return NextResponse.json(
        { error: `User with email "${sanitizedEmail}" is not registered yet. Please register at /register first.` },
        { status: 404 }
      )
    }

    // 7. Promote strictly via the hardened PostgreSQL RPC bootstrap_admin (no direct table update fallback)
    const { data: rpcData, error: rpcErr } = await serviceClient.rpc('bootstrap_admin', {
      admin_email: sanitizedEmail,
    })

    if (rpcErr) {
      if (rpcErr.message.includes('already established')) {
        return NextResponse.json(
          { error: 'Administrator account already established. System enforces exactly one platform administrator.' },
          { status: 409 }
        )
      }
      if (rpcErr.message.includes('not found in profiles')) {
        return NextResponse.json(
          { error: `User with email "${sanitizedEmail}" was not found in profiles. Register at /register first.` },
          { status: 404 }
        )
      }
      return NextResponse.json(
        {
          error:
            rpcErr.message ||
            'Failed to invoke bootstrap_admin RPC. Ensure supabase/reset_propnexa_data.sql or Migration 06 has created bootstrap_admin(TEXT).',
        },
        { status: 500 }
      )
    }

    clearRateLimit(ip)
    return NextResponse.json({
      success: true,
      message: rpcData || `SUCCESS: ${sanitizedEmail} is now the single platform administrator.`,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected bootstrap error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
