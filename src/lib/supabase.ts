import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configured = Boolean(url && key)

if (!configured) {
  console.error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY')
}

/**
 * createClient throws on an empty URL, and it runs at module load — before
 * React mounts. A missing environment variable therefore used to white-screen
 * the whole app and make the "Not connected" screen unreachable, which is the
 * one moment it exists for. Fall back to a placeholder so the app boots and
 * can explain itself; every request against it fails, which is correct.
 */
export const supabase = createClient(
  url || 'http://unconfigured.invalid',
  key || 'unconfigured',
  { auth: { persistSession: false, autoRefreshToken: false } },
)
