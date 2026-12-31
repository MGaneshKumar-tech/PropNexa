/**
 * Classifies transient Supabase DNS/network connectivity failures cleanly so API
 * handlers can surface an accurate HTTP 503 Service Unavailable response instead
 * of opaque HTTP 500 crashes or misleading empty-catalog 200 responses.
 */
export function isSupabaseConnectionError(err: unknown): boolean {
  if (!err) return false

  const parts: string[] = []
  const queue: unknown[] = [err]
  const seen = new Set<unknown>()

  while (queue.length > 0 && parts.length < 12) {
    const cur = queue.shift()
    if (!cur || seen.has(cur)) continue
    seen.add(cur)

    if (typeof cur === 'string') {
      parts.push(cur)
      continue
    }

    if (typeof cur === 'object') {
      const obj = cur as Record<string, unknown>
      if (typeof obj.message === 'string') parts.push(obj.message)
      if (typeof obj.code === 'string') parts.push(obj.code)
      if (typeof obj.name === 'string') parts.push(obj.name)
      if (obj.cause) queue.push(obj.cause)
    }
  }

  const combined = parts.join(' ').toLowerCase()
  return (
    combined.includes('fetch failed') ||
    combined.includes('failed to fetch') ||
    combined.includes('err_name_not_resolved') ||
    combined.includes('enotfound') ||
    combined.includes('eai_again') ||
    combined.includes('econnrefused') ||
    combined.includes('econnreset') ||
    combined.includes('etimedout') ||
    combined.includes('und_err_connect_timeout') ||
    combined.includes('networkerror')
  )
}

export function buildSafeApiErrorPayload(
  err: unknown,
  fallbackMessage: string
): { status: number; body: { error: string; code: string; unavailable?: boolean } } {
  if (isSupabaseConnectionError(err)) {
    return {
      status: 503,
      body: {
        error:
          'Property database service is temporarily unreachable. Please confirm the Supabase project is active and retry.',
        code: 'SUPABASE_UNREACHABLE',
        unavailable: true,
      },
    }
  }

  const msg = err instanceof Error && err.message ? err.message : fallbackMessage
  return {
    status: 500,
    body: {
      error: msg,
      code: 'INTERNAL_ERROR',
    },
  }
}
