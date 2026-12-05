import type { SupabaseConfig } from './supabase-config';

export type { SupabaseConfig };

/**
 * Settings for the public GitHub Pages build (`npm run build:pages`), which talks to
 * the real Supabase project. Tests and the local builds keep using `environment.ts`
 * (demo mode), so they never touch real data.
 *
 * The URL and the publishable key are public by design; row-level security protects
 * the data. Never put the secret / service_role key or the database password here.
 */
export const environment: { supabase: SupabaseConfig | null } = {
  supabase: {
    url: 'https://owwglwwvnaupwllkofom.supabase.co',
    publishableKey: 'sb_publishable_F3_uCWyssJEcz2uKXZ98VQ_kipLl-ab',
  },
};
