/**
 * The small slice of the supabase-js client this app uses. Typing against it
 * (instead of `SupabaseClient`) keeps the library out of the initial bundle and
 * lets tests and the dev mock supply a plain fake.
 */
export interface DbError {
  message: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
  /** auth errors carry an HTTP status (0 / undefined = no response) */
  status?: number;
  name?: string;
}

export interface DbResult<T> {
  data: T | null;
  error: DbError | null;
}

/** Postgrest builder chain (only the methods we call). Awaitable. */
export interface QueryBuilder<T = unknown> extends PromiseLike<DbResult<T>> {
  select(columns: string): QueryBuilder<T>;
  update(values: Record<string, unknown>): QueryBuilder<T>;
  eq(column: string, value: unknown): QueryBuilder<T>;
  order(column: string, options?: { ascending?: boolean }): QueryBuilder<T>;
  single(): QueryBuilder<T>;
  abortSignal(signal: AbortSignal): QueryBuilder<T>;
}

export interface AuthUser {
  id: string;
  email?: string;
}

export interface AuthSession {
  user: AuthUser;
}

export type AuthEvent =
  | 'INITIAL_SESSION'
  | 'SIGNED_IN'
  | 'SIGNED_OUT'
  | 'TOKEN_REFRESHED'
  | 'USER_UPDATED'
  | 'PASSWORD_RECOVERY';

export interface AuthApi {
  getSession(): Promise<{ data: { session: AuthSession | null }; error: DbError | null }>;
  onAuthStateChange(cb: (event: AuthEvent, session: AuthSession | null) => void): {
    data: { subscription: { unsubscribe(): void } };
  };
  signInWithPassword(credentials: {
    email: string;
    password: string;
  }): Promise<{ data: { session: AuthSession | null }; error: DbError | null }>;
  signOut(options?: { scope?: 'local' | 'global' | 'others' }): Promise<{ error: DbError | null }>;
  resetPasswordForEmail(
    email: string,
    options?: { redirectTo?: string },
  ): Promise<{ data: unknown; error: DbError | null }>;
  updateUser(attrs: { password: string }): Promise<{ data: unknown; error: DbError | null }>;
}

export interface SupabaseLike {
  rpc<T = unknown>(fn: string, args?: Record<string, unknown>): QueryBuilder<T>;
  from<T = unknown>(table: string): QueryBuilder<T>;
  auth: AuthApi;
}
