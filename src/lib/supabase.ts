import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { createRetryFetch } from './retry-fetch'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !key) {
  throw new Error(
    'Missing Supabase env vars. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local',
  )
}

export const supabase = createClient<Database>(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  // Retry transient network/gateway failures on requests that are safe to
  // replay (free-tier projects can be slow to wake up).
  global: { fetch: createRetryFetch() },
})
