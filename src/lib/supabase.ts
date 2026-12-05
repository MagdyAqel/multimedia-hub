import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { env } from './env'

/**
 * Single Supabase client for the whole app. Uses the public anon/publishable key;
 * all authorization is enforced by Row Level Security and RPC checks in Postgres.
 */
export const supabase = createClient<Database>(
  env?.supabaseUrl ?? 'http://localhost:54321',
  env?.supabaseAnonKey ?? 'not-configured',
  {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  },
)

export const STORAGE_BUCKET = 'course-files'
