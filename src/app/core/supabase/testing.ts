import { Provider } from '@angular/core';
import { FakeSupabase } from './fake-supabase';
import { SUPABASE_CLIENT_FACTORY, SUPABASE_CONFIG } from './supabase.service';

/** Test providers: "connected" mode backed by the given in-memory fake (no network). */
export function provideFakeSupabase(fake: FakeSupabase): Provider[] {
  return [
    { provide: SUPABASE_CONFIG, useValue: { url: 'https://test.supabase.co', publishableKey: 'sb_publishable_test' } },
    { provide: SUPABASE_CLIENT_FACTORY, useValue: () => Promise.resolve(fake) },
  ];
}

/** Test providers: demo mode (no project configured). */
export const provideDemoMode: Provider[] = [{ provide: SUPABASE_CONFIG, useValue: null }];

export const STAFF_USER = { id: 'u-staff', email: 'staff@example.com', password: 'staff-password-1', staff: true };
export const CUSTOMER_USER = { id: 'u-cust', email: 'cust@example.com', password: 'cust-password-1', staff: false };

export function fakeWithUsers(): FakeSupabase {
  const fake = new FakeSupabase();
  fake.users = [{ ...STAFF_USER }, { ...CUSTOMER_USER }];
  return fake;
}

export const TOKEN = 'ab'.repeat(32);
