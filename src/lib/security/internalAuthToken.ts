import type { PropNexaRole } from './profileAccess'

export const INTERNAL_AUTH_HEADER = 'x-propnexa-auth-ctx'

export interface VerifiedInternalAuthPayload {
  uid: string
  email: string
  fullName: string
  phone?: string | null
  role: PropNexaRole
  exp: number
}

function getSigningSecret(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.ADMIN_BOOTSTRAP_SECRET ||
    ''
  ).trim()
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
    const binary = atob(padded)
    const out = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i)
    }
    return out
  } catch {
    return null
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey | null> {
  if (!secret || typeof globalThis.crypto?.subtle === 'undefined') return null
  const enc = new TextEncoder()
  return globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  )
}

export async function signInternalAuthContext(
  payload: Omit<VerifiedInternalAuthPayload, 'exp'>
): Promise<string | null> {
  try {
    const secret = getSigningSecret()
    const key = await importHmacKey(secret)
    if (!key) return null

    const fullPayload: VerifiedInternalAuthPayload = {
      ...payload,
      exp: Date.now() + 8000,
    }
    const enc = new TextEncoder()
    const bodyB64 = toBase64Url(enc.encode(JSON.stringify(fullPayload)))
    const sigBuf = await globalThis.crypto.subtle.sign('HMAC', key, enc.encode(bodyB64))
    const sigB64 = toBase64Url(new Uint8Array(sigBuf))
    return `${bodyB64}.${sigB64}`
  } catch {
    return null
  }
}

export async function verifyInternalAuthContext(
  token: string | null | undefined
): Promise<VerifiedInternalAuthPayload | null> {
  try {
    if (!token) return null
    const parts = token.split('.')
    if (parts.length !== 2) return null

    const secret = getSigningSecret()
    const key = await importHmacKey(secret)
    if (!key) return null

    const [bodyB64, sigB64] = parts
    const sigBytes = fromBase64Url(sigB64)
    const bodyBytes = fromBase64Url(bodyB64)
    if (!sigBytes || !bodyBytes) return null

    const enc = new TextEncoder()
    const valid = await globalThis.crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      enc.encode(bodyB64)
    )
    if (!valid) return null

    const parsed = JSON.parse(new TextDecoder().decode(bodyBytes)) as VerifiedInternalAuthPayload
    if (!parsed || !parsed.uid || !parsed.email || !parsed.role || parsed.exp < Date.now()) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}
