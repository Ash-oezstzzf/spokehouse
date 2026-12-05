import { TestBed } from '@angular/core/testing';
import { AuthStore } from './auth-store';
import { NETWORK_ERROR } from './fake-supabase';
import { CUSTOMER_USER, STAFF_USER, fakeWithUsers, provideDemoMode, provideFakeSupabase } from './testing';

function setup(fake = fakeWithUsers()) {
  TestBed.configureTestingModule({ providers: provideFakeSupabase(fake) });
  return { auth: TestBed.inject(AuthStore), fake };
}

describe('AuthStore', () => {
  it('in demo mode is ready at once and never signed in', async () => {
    TestBed.configureTestingModule({ providers: provideDemoMode });
    const auth = TestBed.inject(AuthStore);
    await auth.init();
    expect(auth.enabled).toBe(false);
    expect(auth.ready()).toBe(true);
    expect(auth.isSignedIn()).toBe(false);
  });

  it('restores a stored staff session and asks the server whether it is staff', async () => {
    const { auth, fake } = setup();
    fake.session = { user: { id: STAFF_USER.id, email: STAFF_USER.email } };
    await auth.init();
    expect(auth.ready()).toBe(true);
    expect(auth.isSignedIn()).toBe(true);
    expect(auth.isStaff()).toBe(true);
    expect(fake.log.filter((q) => q.table === 'current_user_is_staff')).toHaveLength(1);
  });

  it('signs staff in and out', async () => {
    const { auth } = setup();
    await auth.init();
    expect(auth.isSignedIn()).toBe(false);
    const result = await auth.signIn(` ${STAFF_USER.email} `, STAFF_USER.password);
    expect(result).toEqual({ ok: true, isStaff: true });
    expect(auth.user()?.email).toBe(STAFF_USER.email);
    await auth.signOut();
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.isStaff()).toBe(false);
  });

  it('a customer account is signed in but not staff', async () => {
    const { auth } = setup();
    const result = await auth.signIn(CUSTOMER_USER.email, CUSTOMER_USER.password);
    expect(result).toEqual({ ok: true, isStaff: false });
    expect(auth.isStaff()).toBe(false);
  });

  it('tells wrong credentials apart from an unreachable project', async () => {
    const { auth, fake } = setup();
    expect(await auth.signIn(STAFF_USER.email, 'wrong-password')).toEqual({ ok: false, reason: 'credentials' });
    fake.failure = NETWORK_ERROR;
    expect(await auth.signIn(STAFF_USER.email, STAFF_USER.password)).toEqual({ ok: false, reason: 'network' });
    fake.failure = 'throw';
    expect(await auth.signIn(STAFF_USER.email, STAFF_USER.password)).toEqual({ ok: false, reason: 'network' });
    expect(auth.isSignedIn()).toBe(false);
  });

  it('init never rejects when the project is unreachable', async () => {
    const { auth, fake } = setup();
    fake.session = { user: { id: STAFF_USER.id } };
    fake.failure = 'throw';
    await expect(auth.init()).resolves.toBeUndefined();
    expect(auth.ready()).toBe(true);
    expect(auth.isStaff()).toBe(false);
  });

  it('reacts to auth events: sign-out elsewhere and password recovery', async () => {
    const { auth, fake } = setup();
    fake.session = { user: { id: STAFF_USER.id } };
    await auth.init();
    fake.setSession(null, 'SIGNED_OUT');
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.isStaff()).toBe(false);

    fake.setSession({ user: { id: STAFF_USER.id } }, 'PASSWORD_RECOVERY');
    expect(auth.recovery()).toBe(true);
    expect(await auth.updatePassword('a-new-long-password')).toEqual({ ok: true });
    expect(auth.recovery()).toBe(false);
  });

  it('password reset: same answer for any email, but reports network failures', async () => {
    const { auth, fake } = setup();
    expect(await auth.requestPasswordReset('nobody@example.com')).toEqual({ ok: true });
    fake.failure = NETWORK_ERROR;
    expect(await auth.requestPasswordReset('nobody@example.com')).toEqual({ ok: false, reason: 'network' });
  });
});
