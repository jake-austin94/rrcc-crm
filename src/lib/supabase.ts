// Browser-only Supabase client (the site is a static export, so there is no server).
// One shared instance; the session lives in this browser's localStorage.
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | null = null

export function createClient(): SupabaseClient {
  if (!client) {
    client = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: {
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          // The /auth/callback page exchanges the magic-link code itself.
          detectSessionInUrl: false,
        },
      }
    )
  }
  return client
}

// Prefix for plain <a href> links and window.location (Next's <Link> adds it automatically).
export const BASE = process.env.NEXT_PUBLIC_APP_BASE ?? ''
