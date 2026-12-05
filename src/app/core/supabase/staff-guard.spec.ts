import { TestBed } from '@angular/core/testing';
import { Route, Router, UrlTree } from '@angular/router';
import { provideRouter } from '@angular/router';
import { staffGuard } from './staff-guard';
import { CUSTOMER_USER, STAFF_USER, fakeWithUsers, provideDemoMode, provideFakeSupabase } from './testing';

function run(): Promise<boolean | UrlTree> {
  return TestBed.runInInjectionContext(
    () => staffGuard({} as Route, [], {} as never) as Promise<boolean | UrlTree>,
  );
}

describe('staffGuard', () => {
  it('lets the route match in demo mode (the page explains there is no backend)', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), ...provideDemoMode] });
    expect(await run()).toBe(true);
  });

  it('sends anonymous visitors to the sign-in page with a return URL', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), ...provideFakeSupabase(fakeWithUsers())] });
    const result = await run();
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/staff/sign-in?returnUrl=%2Fstaff');
  });

  it('sends signed-in non-staff to the sign-in page with denied=1', async () => {
    const fake = fakeWithUsers();
    fake.session = { user: { id: CUSTOMER_USER.id } };
    TestBed.configureTestingModule({ providers: [provideRouter([]), ...provideFakeSupabase(fake)] });
    const result = await run();
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/staff/sign-in?denied=1');
  });

  it('allows staff', async () => {
    const fake = fakeWithUsers();
    fake.session = { user: { id: STAFF_USER.id } };
    TestBed.configureTestingModule({ providers: [provideRouter([]), ...provideFakeSupabase(fake)] });
    expect(await run()).toBe(true);
  });
});
