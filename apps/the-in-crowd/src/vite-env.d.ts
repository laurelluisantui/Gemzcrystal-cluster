/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_DATA_SOURCE?: 'demo' | 'supabase';
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_DEFAULT_TIMEZONE?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
