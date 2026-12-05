import { Injector, inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { SupabaseService } from './supabase.service';

/**
 * `/staff`: only for signed-in staff. Using canMatch means the staff chunk is
 * not even downloaded for anyone else. In demo mode the route matches so the
 * page can explain that no backend is connected. AuthStore is imported lazily
 * to keep auth code out of the initial bundle.
 */
export const staffGuard: CanMatchFn = async () => {
  const injector = inject(Injector);
  const router = inject(Router);
  if (!inject(SupabaseService).enabled) return true;
  const { AuthStore } = await import('./auth-store');
  const auth = injector.get(AuthStore);
  await auth.init();
  if (!auth.isSignedIn()) {
    return router.createUrlTree(['/staff/sign-in'], { queryParams: { returnUrl: '/staff' } });
  }
  if (!auth.isStaff()) {
    return router.createUrlTree(['/staff/sign-in'], { queryParams: { denied: 1 } });
  }
  return true;
};
