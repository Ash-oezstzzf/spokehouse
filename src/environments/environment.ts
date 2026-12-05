/**
 * Build-time settings.
 *
 * `supabase: null` = demo mode: the booking form sends nothing, no staff link is
 * shown, and /track and /staff explain that this demo has no backend.
 *
 * To connect a Supabase project, replace `null` with:
 *   supabase: {
 *     url: 'https://<project-ref>.supabase.co',
 *     publishableKey: 'sb_publishable_...', // public by design; RLS protects the data
 *   },
 * Never put the secret / service_role key or the database password here.
 */
import type { SupabaseConfig } from './supabase-config';

export type { SupabaseConfig };

export const environment: { supabase: SupabaseConfig | null } = {
  supabase: null,
};
