import { BookingStatus, nextStatuses } from './booking-status';
import type { StaffBike, StaffBooking, TrackedBooking } from './bookings-api';
import {
  AuthApi,
  AuthEvent,
  AuthSession,
  DbError,
  DbResult,
  QueryBuilder,
  SupabaseLike,
} from './supabase-types';

/**
 * In-memory stand-in for the Supabase client, used by unit tests and by the
 * dev-only mock backend (`?mockBackend=1`). It mimics only what the app calls
 * and the documented server contract (backend-plan sections 3-4). No network.
 */
export interface FakeBooking extends StaffBooking {
  token: string;
  history: { status: BookingStatus; note: string | null; at: string }[];
}

export interface FakeUser {
  id: string;
  email: string;
  password: string;
  staff: boolean;
}

type Failure = DbError | 'throw';

interface Query {
  table: string;
  op: 'select' | 'update' | 'rpc';
  columns?: string;
  values?: Record<string, unknown>;
  args?: Record<string, unknown>;
  filters: [string, unknown][];
  orders: [string, boolean][];
  single: boolean;
}

/** What a paused / unreachable project looks like to supabase-js. */
export const NETWORK_ERROR: DbError = { message: 'TypeError: Failed to fetch', code: '' };

const REF_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class FakeSupabase implements SupabaseLike {
  bookings: FakeBooking[] = [];
  bikes: StaffBike[] = [];
  users: FakeUser[] = [];
  session: AuthSession | null = null;
  /** Every query and RPC, for assertions (e.g. "never select *"). */
  readonly log: Query[] = [];
  /** Make every following call fail (null = healthy). */
  failure: Failure | null = null;
  /** Make one RPC fail with this error message (e.g. 'rate_limited'). */
  rpcErrors: Record<string, DbError> = {};
  /** Optional delay to show loading states in the dev mock. */
  latencyMs = 0;
  /** Called when the session changes, e.g. to persist it in the dev mock. */
  onSessionChange?: (session: AuthSession | null) => void;

  private listeners: ((event: AuthEvent, session: AuthSession | null) => void)[] = [];
  private seq = 0;
  private now: () => Date = () => new Date();

  readonly auth: AuthApi = {
    getSession: async () => {
      await this.delay();
      return { data: { session: this.session }, error: null };
    },
    onAuthStateChange: (cb) => {
      this.listeners.push(cb);
      return {
        data: {
          subscription: { unsubscribe: () => (this.listeners = this.listeners.filter((l) => l !== cb)) },
        },
      };
    },
    signInWithPassword: async ({ email, password }) => {
      await this.delay();
      const failure = this.authFailure();
      if (failure) return { data: { session: null }, error: failure };
      const user = this.users.find((u) => u.email === email.toLowerCase() && u.password === password);
      if (!user) {
        return {
          data: { session: null },
          error: { message: 'Invalid login credentials', code: 'invalid_credentials', status: 400 },
        };
      }
      this.setSession({ user: { id: user.id, email: user.email } }, 'SIGNED_IN');
      return { data: { session: this.session }, error: null };
    },
    signOut: async () => {
      this.setSession(null, 'SIGNED_OUT');
      return { error: null };
    },
    resetPasswordForEmail: async () => {
      await this.delay();
      return { data: {}, error: this.authFailure() };
    },
    updateUser: async ({ password }) => {
      await this.delay();
      const user = this.users.find((u) => u.id === this.session?.user.id);
      if (!user) return { data: null, error: { message: 'Auth session missing!', status: 401 } };
      user.password = password;
      this.emit('USER_UPDATED');
      return { data: {}, error: null };
    },
  };

  /** Fix "now" for created_at timestamps. */
  setClock(now: () => Date): this {
    this.now = now;
    return this;
  }

  setSession(session: AuthSession | null, event: AuthEvent): void {
    this.session = session;
    this.onSessionChange?.(session);
    this.emit(event);
  }

  emit(event: AuthEvent): void {
    for (const l of this.listeners) l(event, this.session);
  }

  rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): QueryBuilder<T> {
    return this.builder<T>({ table: fn, op: 'rpc', args, filters: [], orders: [], single: false });
  }

  from<T = unknown>(table: string): QueryBuilder<T> {
    return this.builder<T>({ table, op: 'select', filters: [], orders: [], single: false });
  }

  addBooking(partial: Partial<FakeBooking> & Pick<FakeBooking, 'token'>): FakeBooking {
    const at = partial.created_at ?? this.now().toISOString();
    const status = partial.status ?? 'received';
    const booking: FakeBooking = {
      id: partial.id ?? `bk-${++this.seq}`,
      reference: partial.reference ?? this.newReference(),
      name: 'Ana Silva',
      email: 'ana@example.com',
      phone: null,
      service: 'basic-service',
      bike_id: null,
      bike_type: 'town',
      preferred_date: '2026-12-15',
      slot: 'morning',
      message: 'Rear brake squeaks and the chain slips.',
      customer_note: null,
      updated_at: at,
      history: [{ status: 'received', note: null, at }],
      ...partial,
      status,
      created_at: at,
    };
    this.bookings.push(booking);
    return booking;
  }

  // ---------------------------------------------------------------------------

  private builder<T>(q: Query): QueryBuilder<T> {
    const self = this;
    const b: QueryBuilder<T> = {
      select(columns) {
        q.columns = columns;
        return b;
      },
      update(values) {
        q.op = 'update';
        q.values = values;
        return b;
      },
      eq(column, value) {
        q.filters.push([column, value]);
        return b;
      },
      order(column, options) {
        q.orders.push([column, options?.ascending ?? true]);
        return b;
      },
      single() {
        q.single = true;
        return b;
      },
      abortSignal() {
        return b;
      },
      then(onfulfilled, onrejected) {
        return self.execute<T>(q).then(onfulfilled, onrejected);
      },
    };
    return b;
  }

  private async execute<T>(q: Query): Promise<DbResult<T>> {
    this.log.push(q);
    await this.delay();
    const failure = this.takeFailure();
    if (failure === 'throw') throw new TypeError('Failed to fetch');
    if (failure) return { data: null, error: failure };
    if (q.columns?.includes('*')) {
      return { data: null, error: { message: 'permission denied for table ' + q.table, code: '42501' } };
    }
    const result = q.op === 'rpc' ? this.runRpc(q) : this.runTable(q);
    return result as DbResult<T>;
  }

  private runRpc(q: Query): DbResult<unknown> {
    const injected = this.rpcErrors[q.table];
    if (injected) return { data: null, error: injected };
    const a = q.args ?? {};
    switch (q.table) {
      case 'current_user_is_staff':
        return { data: this.currentUser()?.staff ?? false, error: null };
      case 'get_booking_by_token': {
        const b = this.bookings.find((x) => x.token === a['p_token']);
        return { data: b ? this.toTracked(b) : null, error: null };
      }
      case 'create_booking': {
        const token = Array.from({ length: 64 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
        const b = this.addBooking({
          token,
          name: String(a['p_name']),
          email: String(a['p_email']).toLowerCase(),
          phone: (a['p_phone'] as string) || null,
          service: String(a['p_service']),
          bike_type: a['p_bike_type'] as FakeBooking['bike_type'],
          preferred_date: String(a['p_date']),
          slot: a['p_slot'] as FakeBooking['slot'],
          message: String(a['p_message']),
        });
        return { data: { reference: b.reference, token }, error: null };
      }
      default:
        return { data: null, error: { message: `function ${q.table} does not exist`, code: '42883' } };
    }
  }

  private runTable(q: Query): DbResult<unknown> {
    const user = this.currentUser();
    let rows = (q.table === 'bookings' ? this.bookings : q.table === 'bikes' ? this.bikes : []) as unknown as Record<string, unknown>[];
    if (!user?.staff) {
      // RLS: non-staff see no bookings and can't write; everyone may read bikes that aren't sold.
      if (q.op === 'update') return { data: null, error: { message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' } };
      if (q.table !== 'bikes') return { data: [], error: null };
      rows = rows.filter((r) => r['status'] !== 'sold');
    }
    let matched = rows.filter((r) => q.filters.every(([c, v]) => r[c] === v));

    if (q.op === 'update') {
      for (const row of matched) {
        const error = this.applyUpdate(q.table, row, q.values ?? {}, user!.id);
        if (error) return { data: null, error };
      }
    }
    for (const [col, asc] of [...q.orders].reverse()) {
      matched = [...matched].sort((x, y) => String(x[col]).localeCompare(String(y[col]), undefined, { numeric: true }) * (asc ? 1 : -1));
    }
    const cols = (q.columns ?? '').split(',').map((c) => c.trim()).filter(Boolean);
    const projected = matched.map((r) => (cols.length ? Object.fromEntries(cols.map((c) => [c, r[c]])) : r));
    if (q.single) {
      return projected.length === 1
        ? { data: projected[0], error: null }
        : { data: null, error: { message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' } };
    }
    return { data: q.op === 'update' && !q.columns ? null : projected, error: null };
  }

  private applyUpdate(table: string, row: Record<string, unknown>, values: Record<string, unknown>, actor: string): DbError | null {
    const at = this.now().toISOString();
    if (table === 'bikes') {
      Object.assign(row, values);
      return null;
    }
    const b = row as unknown as FakeBooking;
    const status = values['status'] as BookingStatus | undefined;
    const note = values['customer_note'] as string | null | undefined;
    if (status && status !== b.status && !nextStatuses(b.status).includes(status)) {
      return { message: `invalid_transition:${b.status}->${status}`, code: '22023' };
    }
    if (typeof note === 'string' && note.length > 500) {
      return { message: 'new row violates check constraint', code: '23514' };
    }
    const noteChanged = note !== undefined && note !== b.customer_note;
    const statusChanged = !!status && status !== b.status;
    if (statusChanged) b.status = status!;
    if (noteChanged) b.customer_note = note ?? null;
    if (statusChanged || noteChanged) {
      b.updated_at = at;
      b.history.push({ status: b.status, note: noteChanged ? (note ?? null) : null, at });
    }
    void actor;
    return null;
  }

  private toTracked(b: FakeBooking): TrackedBooking {
    return {
      reference: b.reference,
      service: b.service,
      bikeId: b.bike_id,
      bikeType: b.bike_type,
      preferredDate: b.preferred_date,
      slot: b.slot,
      status: b.status,
      customerNote: b.customer_note,
      createdAt: b.created_at,
      updatedAt: b.updated_at,
      history: b.history.map((h) => ({ ...h })),
    };
  }

  private currentUser(): FakeUser | undefined {
    return this.users.find((u) => u.id === this.session?.user.id);
  }

  /** supabase-js auth reports fetch failures as AuthRetryableFetchError with status 0. */
  private authFailure(): DbError | null {
    const failure = this.takeFailure();
    if (failure === 'throw') throw new TypeError('Failed to fetch');
    return failure ? { ...failure, status: 0, name: 'AuthRetryableFetchError' } : null;
  }

  private takeFailure(): Failure | null {
    return this.failure;
  }

  private delay(): Promise<void> {
    return this.latencyMs ? new Promise((r) => setTimeout(r, this.latencyMs)) : Promise.resolve();
  }

  private newReference(): string {
    let ref = 'SH-';
    for (let i = 0; i < 6; i++) ref += REF_CHARS[Math.floor(Math.random() * REF_CHARS.length)];
    return ref;
  }
}
