/**
 * Public runtime configuration. Only the Supabase URL and the anon/publishable
 * key are ever read by the browser. Privileged keys must never be added here.
 */
export interface PublicEnv {
  supabaseUrl: string
  supabaseAnonKey: string
}

export function readEnv(source: Record<string, string | undefined> = import.meta.env): PublicEnv | null {
  const supabaseUrl = source.VITE_SUPABASE_URL?.trim()
  const supabaseAnonKey = source.VITE_SUPABASE_ANON_KEY?.trim()
  if (!supabaseUrl || !supabaseAnonKey) return null
  if (!/^https?:\/\//.test(supabaseUrl)) return null
  if (supabaseUrl.includes('your-project-ref')) return null
  return { supabaseUrl, supabaseAnonKey }
}

export const env = readEnv()
export const isConfigured = env !== null
