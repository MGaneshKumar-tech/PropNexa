export type PropNexaRole = 'customer' | 'owner' | 'admin'

export interface OwnProfileRecord {
  id: string
  email: string
  full_name: string
  phone?: string | null
  role: PropNexaRole
  avatar_url?: string | null
  created_at?: string
  updated_at?: string
}

interface SupabaseLike {
  rpc: (fn: string, params?: Record<string, unknown>) => any
  from: (table: string) => any
}

function normalizeRole(rawRole: unknown): PropNexaRole {
  const val = String(rawRole || 'customer').toLowerCase().trim()
  if (val === 'admin' || val === 'owner' || val === 'customer') {
    return val
  }
  return 'customer'
}

/**
 * Retrieves the authenticated user's own full profile record via the
 * column-safe SECURITY DEFINER RPC `get_my_profile()`, with graceful fallback
 * for environments where Migration 07 has not been applied yet.
 */
export async function fetchOwnProfile(
  supabase: SupabaseLike,
  userId?: string | null
): Promise<OwnProfileRecord | null> {
  if (!userId) return null

  let rpcMissing = false
  try {
    const { data, error } = await supabase.rpc('get_my_profile')
    const row = Array.isArray(data) ? data[0] : data
    if (!error && row && row.id) {
      return {
        id: row.id,
        email: row.email || '',
        full_name: row.full_name || '',
        phone: row.phone ?? null,
        role: normalizeRole(row.role),
        avatar_url: row.avatar_url ?? null,
        created_at: row.created_at,
        updated_at: row.updated_at,
      }
    }
    if (!error) {
      // RPC succeeded and returned zero rows -> profile does not exist
      return null
    }
    const errMsg = error?.message || ''
    rpcMissing =
      error?.code === 'PGRST202' ||
      errMsg.includes('Could not find the function') ||
      errMsg.includes('get_my_profile')
    if (!rpcMissing) {
      return null
    }
  } catch {
    rpcMissing = true
  }

  if (!rpcMissing) return null

  try {
    const { data: fallback, error: fbError } = await supabase
      .from('profiles')
      .select('id, email, full_name, phone, role, avatar_url, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle()

    if (!fbError && fallback) {
      return {
        id: fallback.id,
        email: fallback.email || '',
        full_name: fallback.full_name || '',
        phone: fallback.phone ?? null,
        role: normalizeRole(fallback.role),
        avatar_url: fallback.avatar_url ?? null,
        created_at: fallback.created_at,
        updated_at: fallback.updated_at,
      }
    }
  } catch {
    // Ignore fallback errors under restricted column privileges
  }

  return null
}

/**
 * Updates only safe self-editable profile fields (full_name, phone, avatar_url)
 * through `update_my_profile(...)`, preserving role and email immutability.
 */
export async function updateOwnProfile(
  supabase: SupabaseLike,
  userId: string,
  input: { full_name: string; phone?: string | null; avatar_url?: string | null }
): Promise<{ profile: OwnProfileRecord | null; error: string | null }> {
  const cleanName = input.full_name.trim()
  const cleanPhone = input.phone !== undefined ? (input.phone || '').trim() : null

  try {
    const { data, error } = await supabase.rpc('update_my_profile', {
      p_full_name: cleanName,
      p_phone: cleanPhone,
      p_avatar_url: input.avatar_url ?? null,
    })

    if (!error) {
      const row = Array.isArray(data) ? data[0] : data
      if (row) {
        return {
          profile: {
            id: row.id,
            email: row.email || '',
            full_name: row.full_name || cleanName,
            phone: row.phone ?? null,
            role: normalizeRole(row.role),
            avatar_url: row.avatar_url ?? null,
            updated_at: row.updated_at,
          },
          error: null,
        }
      }
    }

    const msg = error?.message || ''
    const isMissingRpc =
      error?.code === 'PGRST202' || msg.includes('Could not find the function') || msg.includes('update_my_profile')
    if (!isMissingRpc) {
      return { profile: null, error: msg || 'Failed to update profile.' }
    }
  } catch {
    // Fall back only when RPC is missing
  }

  const { error: updateErr } = await supabase
    .from('profiles')
    .update({
      full_name: cleanName,
      phone: cleanPhone,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)

  if (updateErr) {
    return { profile: null, error: updateErr.message }
  }

  return { profile: null, error: null }
}

/**
 * Retrieves the full profile directory for authorized administrator endpoints
 * via the `get_admin_profiles()` RPC (which enforces `public.is_admin()`).
 */
export async function fetchAdminProfilesList(
  supabase: SupabaseLike
): Promise<{ profiles: OwnProfileRecord[]; error: string | null }> {
  try {
    const { data, error } = await supabase.rpc('get_admin_profiles')
    if (!error && Array.isArray(data)) {
      return {
        profiles: data.map((row: any) => ({
          id: row.id,
          email: row.email || '',
          full_name: row.full_name || '',
          phone: row.phone ?? null,
          role: normalizeRole(row.role),
          avatar_url: row.avatar_url ?? null,
          created_at: row.created_at,
          updated_at: row.updated_at,
        })),
        error: null,
      }
    }

    const msg = error?.message || ''
    const isMissingRpc =
      error?.code === 'PGRST202' || msg.includes('Could not find the function') || msg.includes('get_admin_profiles')
    if (!isMissingRpc) {
      return { profiles: [], error: msg || 'Failed to retrieve admin profile directory.' }
    }
  } catch {
    // Fall back when RPC is not yet installed
  }

  const { data: legacyRows, error: legacyErr } = await supabase
    .from('profiles')
    .select('id, email, full_name, phone, role, avatar_url, created_at, updated_at')
    .order('created_at', { ascending: false })

  if (legacyErr) {
    return { profiles: [], error: legacyErr.message }
  }

  return {
    profiles: (legacyRows || []).map((row: any) => ({
      id: row.id,
      email: row.email || '',
      full_name: row.full_name || '',
      phone: row.phone ?? null,
      role: normalizeRole(row.role),
      avatar_url: row.avatar_url ?? null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    })),
    error: null,
  }
}
