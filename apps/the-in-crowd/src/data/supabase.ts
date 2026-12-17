/**
 * Supabase connection helper. The app runs in local demo mode unless
 * VITE_DATA_SOURCE=supabase and both public env vars are present.
 * Only the public anon key is ever used in the browser; Row Level Security
 * (supabase/migrations) enforces owner isolation.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function supabaseConfigured(): boolean {
  return import.meta.env.VITE_DATA_SOURCE === 'supabase' && !!import.meta.env.VITE_SUPABASE_URL && !!import.meta.env.VITE_SUPABASE_ANON_KEY;
}

export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured()) return null;
  client ??= createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
  return client;
}
