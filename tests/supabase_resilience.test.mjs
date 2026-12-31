import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { isSupabaseConnectionError, buildSafeApiErrorPayload } from '../src/lib/utils/supabaseError.ts'

test('Supabase Connection Error Classifier: detects DNS/network failures without misclassifying query errors', () => {
  const errFetch = new TypeError('fetch failed')
  assert.equal(isSupabaseConnectionError(errFetch), true)

  const errCause = Object.assign(new Error('request error'), {
    cause: { code: 'ENOTFOUND', message: 'getaddrinfo ENOTFOUND imqfxmxtietgxjurrxbc.supabase.co' },
  })
  assert.equal(isSupabaseConnectionError(errCause), true)

  const payload503 = buildSafeApiErrorPayload(errCause, 'Property search failed')
  assert.equal(payload503.status, 503)
  assert.equal(payload503.body.code, 'SUPABASE_UNREACHABLE')
  assert.equal(payload503.body.unavailable, true)

  const errSql = new Error('column "nonexistent" does not exist')
  assert.equal(isSupabaseConnectionError(errSql), false)
  const payload500 = buildSafeApiErrorPayload(errSql, 'Property search failed')
  assert.equal(payload500.status, 500)
  assert.equal(payload500.body.code, 'INTERNAL_ERROR')
})

test('Part 1 Repair Guards: Browser refresh cooldown, middleware broken-token cleanup, and 503 API handling present', () => {
  const clientSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/supabase/client.ts'), 'utf8')
  const mwSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/supabase/middleware.ts'), 'utf8')
  const propsRoute = fs.readFileSync(path.join(process.cwd(), 'src/app/api/properties/route.ts'), 'utf8')
  const featuredSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ui/FeaturedListingsSection.tsx'), 'utf8')

  assert.match(clientSrc, /grant_type=refresh_token/)
  assert.match(clientSrc, /REFRESH_COOLDOWN_MS/)
  assert.match(mwSrc, /isSupabaseConnectionError/)
  assert.match(mwSrc, /clearAuthCookiesOnResponse/)
  assert.match(propsRoute, /buildSafeApiErrorPayload/)
  assert.match(featuredSrc, /Property Service Temporarily Unavailable/)
})
