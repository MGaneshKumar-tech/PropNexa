/**
 * Server-Side In-Memory Rate Limiter for Next.js Route Handlers and Server Actions
 * Protects auth endpoints, offer submissions, message sending, and visit booking from abuse.
 */

interface RateLimitRecord {
  count: number
  resetTime: number
}

const rateLimitStore = new Map<string, RateLimitRecord>()

// Periodic cleanup of expired rate limit entries every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now()
    for (const [key, record] of rateLimitStore.entries()) {
      if (now > record.resetTime) {
        rateLimitStore.delete(key)
      }
    }
  }, 5 * 60 * 1000)
}

export interface RateLimitOptions {
  limit: number
  windowMs: number
}

export function checkRateLimit(
  identifier: string,
  actionKey: string,
  options: RateLimitOptions = { limit: 10, windowMs: 60 * 1000 }
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now()
  const key = `${actionKey}:${identifier}`
  const existing = rateLimitStore.get(key)

  if (!existing || now > existing.resetTime) {
    rateLimitStore.set(key, {
      count: 1,
      resetTime: now + options.windowMs,
    })
    return {
      allowed: true,
      remaining: options.limit - 1,
      retryAfterSeconds: 0,
    }
  }

  if (existing.count >= options.limit) {
    const retryAfter = Math.ceil((existing.resetTime - now) / 1000)
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, retryAfter),
    }
  }

  existing.count += 1
  return {
    allowed: true,
    remaining: options.limit - existing.count,
    retryAfterSeconds: 0,
  }
}
