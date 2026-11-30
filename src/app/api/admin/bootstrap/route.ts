import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'

// In-memory rate limiting to protect against brute-force bootstrap attempts
// Allows at most 5 failed attempts per 15-minute window per client identifier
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
  const bufProvided = Buffer.from(provided)
  const bufRequired = Buffer.from(required)
  if (bufProvided.length !== bufRequired.length) {
    // Constant-time dummy comparison to mitigate timing analysis
    crypto.timingSafeEqual(bufProvided, bufProvided)
    return false
  }
  return crypto.timingSafeEqual(bufProvided, bufRequired)
}

export async function GET() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const supabase = createClient(supabaseUrl, anonKey)

    // Check if an administrator already exists
    const { count, error } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'admin')

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const isInitialized = (count ?? 0) > 0

    return NextResponse.json({
      initialized: isInitialized,
      adminCount: count ?? 0,
      message: isInitialized
        ? 'Platform administrator is already established.'
        : 'Platform has no administrator. Bootstrap is available.'
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to query bootstrap status'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown-client'

    // 1. Rate-limiting check
    const rateCheck = checkRateLimit(ip)
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Too many failed bootstrap attempts. This endpoint is temporarily rate-limited. Please retry in 15 minutes.' },
        { status: 429 }
      )
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !anonKey) {
      return NextResponse.json({ error: 'Supabase configuration is missing' }, { status: 500 })
    }

    const body = await req.json().catch(() => ({}))
    const { email, secret } = body

    // 2. Mandatory Secret Guard:
    // ADMIN_BOOTSTRAP_SECRET is strictly required. SUPABASE_SERVICE_ROLE_KEY is NEVER accepted as a substitute.
    const requiredSecret = process.env.ADMIN_BOOTSTRAP_SECRET
    if (!requiredSecret || requiredSecret.trim() === '') {
      return NextResponse.json(
        { 
          error: 'Admin bootstrap is locked. Please configure ADMIN_BOOTSTRAP_SECRET in your server environment (.env.local) and provide it in the x-bootstrap-secret header.' 
        },
        { status: 403 }
      )
    }

    const providedSecret = req.headers.get('x-bootstrap-secret') || secret
    if (!providedSecret || typeof providedSecret !== 'string' || !secureSecretCompare(providedSecret, requiredSecret)) {
      recordFailedAttempt(ip)
      return NextResponse.json(
        { error: 'Unauthorized: Invalid or missing admin bootstrap secret' },
        { status: 401 }
      )
    }

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json(
        { error: 'A valid email address is required to bootstrap the administrator account' },
        { status: 400 }
      )
    }

    const sanitizedEmail = email.toLowerCase().trim()

    // 3. Check if an admin already exists using service role or anon
    const client = serviceRoleKey 
      ? createClient(supabaseUrl, serviceRoleKey)
      : createClient(supabaseUrl, anonKey)

    const { count: existingAdminCount, error: countErr } = await client
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'admin')

    if (countErr) {
      return NextResponse.json({ error: countErr.message }, { status: 500 })
    }

    if ((existingAdminCount ?? 0) > 0) {
      return NextResponse.json(
        { error: 'Platform administrator is already established. Only exactly one administrator is permitted.' },
        { status: 409 }
      )
    }

    // 4. Attempt DB-level bootstrap via RPC first (atomic, advisory-locked & security-definer)
    const { data: rpcData, error: rpcErr } = await client.rpc('bootstrap_admin', {
      admin_email: sanitizedEmail
    })

    if (!rpcErr && rpcData) {
      clearRateLimit(ip)
      return NextResponse.json({
        success: true,
        message: rpcData
      })
    }

    // If RPC failed due to pre-existing admin constraint
    if (rpcErr?.message?.includes('already established')) {
      return NextResponse.json(
        { error: 'Administrator account already established. System enforces exactly one platform administrator.' },
        { status: 409 }
      )
    }

    if (rpcErr?.message?.includes('not found in profiles')) {
      return NextResponse.json(
        { error: `User with email "${sanitizedEmail}" not found in profiles. Please register at /register first.` },
        { status: 404 }
      )
    }

    // 5. Fallback if RPC is not yet executed in database: update profile directly if service role exists
    if (serviceRoleKey) {
      const { data: profile, error: profErr } = await client
        .from('profiles')
        .select('id, role')
        .eq('email', sanitizedEmail)
        .maybeSingle()

      if (profErr || !profile) {
        return NextResponse.json(
          { error: `User with email "${sanitizedEmail}" not found in profiles. Please register at /register first.` },
          { status: 404 }
        )
      }

      // Re-verify no race condition created an admin
      const { count: doubleCheckCount } = await client
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'admin')

      if ((doubleCheckCount ?? 0) > 0) {
        return NextResponse.json(
          { error: 'Platform administrator is already established. Only exactly one administrator is permitted.' },
          { status: 409 }
        )
      }

      const { error: updateErr } = await client
        .from('profiles')
        .update({ role: 'admin', updated_at: new Date().toISOString() })
        .eq('id', profile.id)

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 })
      }

      clearRateLimit(ip)
      return NextResponse.json({
        success: true,
        message: `SUCCESS: ${sanitizedEmail} has been promoted to the single platform administrator.`
      })
    }

    return NextResponse.json(
      { 
        error: rpcErr?.message || 'Failed to initialize administrator. Please ensure Migration 06 is executed in Supabase SQL editor.'
      },
      { status: 400 }
    )
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected bootstrap error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
