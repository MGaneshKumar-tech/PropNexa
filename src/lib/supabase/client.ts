import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'

let browserClient: SupabaseClient | null = null
let refreshCooldownUntilMs = 0
let inFlightRefreshPromise: Promise<Response> | null = null
const REFRESH_COOLDOWN_MS = 30_000

export function isSupabaseAuthTemporarilyUnreachable(): boolean {
  return Date.now() < refreshCooldownUntilMs
}

export function resetSupabaseAuthCooldown(): void {
  refreshCooldownUntilMs = 0
}

function resilientBrowserFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
  const isRefreshTokenCall = urlStr.includes('/auth/v1/token') && urlStr.includes('grant_type=refresh_token')

  // Avoid infinite competing/looping refresh-token retries when Supabase DNS/host is unreachable
  if (isRefreshTokenCall) {
    if (Date.now() < refreshCooldownUntilMs) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            error: 'service_unavailable',
            error_description: 'Authentication service temporarily unreachable.',
          }),
          {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'application/json' },
          }
        )
      )
    }

    if (inFlightRefreshPromise) {
      return inFlightRefreshPromise.then((res) => res.clone())
    }

    const reqPromise = globalThis
      .fetch(input, init)
      .then((res) => {
        if (res.ok) refreshCooldownUntilMs = 0
        return res
      })
      .catch(() => {
        refreshCooldownUntilMs = Date.now() + REFRESH_COOLDOWN_MS
        return new Response(
          JSON.stringify({
            error: 'service_unavailable',
            error_description: 'Authentication service temporarily unreachable.',
          }),
          {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'application/json' },
          }
        )
      })
      .finally(() => {
        inFlightRefreshPromise = null
      })

    inFlightRefreshPromise = reqPromise
    return reqPromise.then((res) => res.clone())
  }

  return globalThis.fetch(input, init)
}

export function createClient() {
  if (typeof window !== 'undefined' && browserClient) {
    return browserClient
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    'placeholder-key'

  const client = createBrowserClient(supabaseUrl, supabaseKey, {
    global: {
      fetch: resilientBrowserFetch,
    },
  })

  if (typeof window !== 'undefined') {
    browserClient = client
  }
  return client
}
