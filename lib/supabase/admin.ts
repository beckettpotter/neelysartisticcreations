import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { publicEnv } from '../env'

let client: SupabaseClient | null = null

/**
 * Service-role client. Bypasses row-level security, so use it only in server code that has
 * already validated input (public form routes) or checked that the caller is an admin.
 */
export function adminClient(): SupabaseClient {
  if (!client) {
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!key) throw new Error('Missing environment variable SUPABASE_SERVICE_ROLE_KEY. See .env.example.')
    client = createClient(publicEnv.supabaseUrl(), key, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }
  return client
}
