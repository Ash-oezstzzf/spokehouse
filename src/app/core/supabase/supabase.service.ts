import { Injectable, InjectionToken, inject } from '@angular/core';
import { SupabaseConfig, environment } from '../../../environments/environment';
import { SupabaseLike } from './supabase-types';

declare const ngDevMode: unknown;

/** sessionStorage key for the dev-only mock backend (see `dev-mock-client.ts`). */
export const DEV_MOCK_KEY = 'spokehouse.mockBackend';

/** True only in a dev build, in a tab that opted in with `?mockBackend=1`. */
function devMockEnabled(): boolean {
  if (typeof ngDevMode === 'undefined' || !ngDevMode) return false;
  try {
    const params = new URLSearchParams(globalThis.location?.search ?? '');
    if (params.get('mockBackend') === '1') sessionStorage.setItem(DEV_MOCK_KEY, '1');
    if (params.get('mockBackend') === '0') sessionStorage.removeItem(DEV_MOCK_KEY);
    return sessionStorage.getItem(DEV_MOCK_KEY) === '1';
  } catch {
    return false;
  }
}

/** Supabase project settings, or `null` for demo mode. */
export const SUPABASE_CONFIG = new InjectionToken<SupabaseConfig | null>('SUPABASE_CONFIG', {
  providedIn: 'root',
  factory: () =>
    environment.supabase ??
    // ngDevMode is the constant `false` in production builds, so this branch is removed there.
    (typeof ngDevMode !== 'undefined' && ngDevMode && devMockEnabled()
      ? { url: 'https://mock.invalid', publishableKey: 'dev-mock' }
      : null),
});

export type SupabaseClientFactory = (config: SupabaseConfig) => Promise<SupabaseLike>;

/**
 * Creates the client. The default loads supabase-js with a dynamic import, so
 * the library is only downloaded when a backend feature is actually used.
 * Tests provide a fake here.
 */
export const SUPABASE_CLIENT_FACTORY = new InjectionToken<SupabaseClientFactory>(
  'SUPABASE_CLIENT_FACTORY',
  {
    providedIn: 'root',
    factory: () => async (config) => {
      if (typeof ngDevMode !== 'undefined' && ngDevMode && config.publishableKey === 'dev-mock') {
        const { createDevMockClient } = await import('./dev-mock-client');
        return createDevMockClient();
      }
      const { createClient } = await import('@supabase/supabase-js');
      return createClient(config.url, config.publishableKey, {
        auth: {
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }) as unknown as SupabaseLike;
    },
  },
);

/** One lazily created Supabase client for the whole app. */
@Injectable({ providedIn: 'root' })
export class SupabaseService {
  private readonly config = inject(SUPABASE_CONFIG);
  private readonly factory = inject(SUPABASE_CLIENT_FACTORY);
  private clientPromise: Promise<SupabaseLike> | null = null;

  /** false = demo mode (no project configured). */
  readonly enabled = this.config !== null;

  client(): Promise<SupabaseLike> {
    if (!this.config) return Promise.reject(new Error('Supabase is not configured'));
    if (!this.clientPromise) {
      this.clientPromise = this.factory(this.config).catch((err: unknown) => {
        this.clientPromise = null; // a failed chunk download can be retried
        throw err;
      });
    }
    return this.clientPromise;
  }
}
