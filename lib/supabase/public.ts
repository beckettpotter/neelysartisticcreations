import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { publicEnv } from '../env'

let client: SupabaseClient | null = null

/** Anonymous client without cookies, for cached public reads. Row-level security applies. */
export function publicClient(): SupabaseClient {
  if (!client) {
    client = createClient(publicEnv.supabaseUrl(), publicEnv.supabaseAnonKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }
  return client
}
