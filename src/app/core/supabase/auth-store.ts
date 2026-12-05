import { Injectable, computed, inject, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { AuthSession, DbError, SupabaseLike } from './supabase-types';

export type SignInResult =
  | { ok: true; isStaff: boolean }
  | { ok: false; reason: 'credentials' | 'network' };

export type SimpleResult = { ok: true } | { ok: false; reason: 'network' | 'invalid' };

/** No HTTP response at all (offline, paused project, DNS) vs. a real 4xx answer. */
function isNetworkError(error: DbError): boolean {
  return !error.status || error.status >= 500 || error.name === 'AuthRetryableFetchError';
}

/**
 * Staff session state (signals). Initialised lazily by the staff routes, so
 * visitors who never open them load no auth code and write no storage.
 * `isStaff` is UX only; row-level security is the real gate.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly supabase = inject(SupabaseService);
  private initPromise: Promise<void> | null = null;

  readonly session = signal<AuthSession | null>(null);
  readonly user = computed(() => this.session()?.user ?? null);
  readonly isSignedIn = computed(() => this.session() !== null);
  readonly isStaff = signal(false);
  /** true once the stored session (if any) has been read. */
  readonly ready = signal(false);
  /** true after the user opened a password-reset link: show "set a new password". */
  readonly recovery = signal(false);

  get enabled(): boolean {
    return this.supabase.enabled;
  }

  /** Idempotent. Never rejects: on failure the visitor is simply signed out. */
  init(): Promise<void> {
    if (!this.supabase.enabled) {
      this.ready.set(true);
      return Promise.resolve();
    }
    this.initPromise ??= this.doInit();
    return this.initPromise;
  }

  async signIn(email: string, password: string): Promise<SignInResult> {
    try {
      const client = await this.supabase.client();
      const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error || !data.session) {
        return { ok: false, reason: error && isNetworkError(error) ? 'network' : 'credentials' };
      }
      this.session.set(data.session);
      await this.refreshStaff(client);
      return { ok: true, isStaff: this.isStaff() };
    } catch {
      return { ok: false, reason: 'network' };
    }
  }

  async signOut(): Promise<void> {
    try {
      const client = await this.supabase.client();
      await client.auth.signOut({ scope: 'local' });
    } catch {
      // Clear local state anyway.
    }
    this.session.set(null);
    this.isStaff.set(false);
    this.recovery.set(false);
  }

  /** Always "succeeds" for unknown emails (no account enumeration); only network errors surface. */
  async requestPasswordReset(email: string): Promise<SimpleResult> {
    try {
      const client = await this.supabase.client();
      const redirectTo = new URL('staff/sign-in', document.baseURI).href;
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      return error && isNetworkError(error) ? { ok: false, reason: 'network' } : { ok: true };
    } catch {
      return { ok: false, reason: 'network' };
    }
  }

  async updatePassword(password: string): Promise<SimpleResult> {
    try {
      const client = await this.supabase.client();
      const { error } = await client.auth.updateUser({ password });
      if (error) return { ok: false, reason: isNetworkError(error) ? 'network' : 'invalid' };
      this.recovery.set(false);
      return { ok: true };
    } catch {
      return { ok: false, reason: 'network' };
    }
  }

  private async doInit(): Promise<void> {
    try {
      const client = await this.supabase.client();
      client.auth.onAuthStateChange((event, session) => {
        const previous = this.session()?.user.id ?? null;
        if (event === 'PASSWORD_RECOVERY') this.recovery.set(true);
        this.session.set(session);
        if (!session) {
          this.isStaff.set(false);
        } else if (session.user.id !== previous) {
          // Don't await supabase calls inside this callback (supabase-js can deadlock).
          setTimeout(() => void this.refreshStaff(client));
        }
      });
      const { data } = await client.auth.getSession();
      this.session.set(data.session);
      await this.refreshStaff(client);
    } catch {
      this.session.set(null);
      this.isStaff.set(false);
    } finally {
      this.ready.set(true);
    }
  }

  private async refreshStaff(client: SupabaseLike): Promise<void> {
    if (!this.session()) {
      this.isStaff.set(false);
      return;
    }
    try {
      const { data, error } = await client.rpc<boolean>('current_user_is_staff');
      this.isStaff.set(!error && data === true);
    } catch {
      this.isStaff.set(false);
    }
  }
}
