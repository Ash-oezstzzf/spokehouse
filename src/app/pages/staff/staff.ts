import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { fill } from '../../core/fill';
import { AuthStore } from '../../core/supabase/auth-store';
import { NotConnected } from '../../shared/not-connected/not-connected';
import { StaffBikes } from './staff-bikes';
import { StaffQueue } from './staff-queue';
import { STAFF_CONTENT } from './staff.content';

type Tab = 'queue' | 'bikes';

/** `/staff` (guarded by staffGuard): repair queue + bike availability. */
@Component({
  selector: 'app-staff-page',
  imports: [NotConnected, StaffQueue, StaffBikes],
  templateUrl: './staff.html',
  styleUrl: './staff.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class StaffPage {
  protected readonly C = STAFF_CONTENT.staff;
  protected readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly enabled = this.auth.enabled;
  protected readonly tab = signal<Tab>('queue');
  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'queue', label: this.C.tabs.queue },
    { id: 'bikes', label: this.C.tabs.bikes },
  ];
  protected readonly signedInAs = computed(() =>
    fill(this.C.signedInAs, { email: this.auth.user()?.email ?? '' }),
  );

  /** Arrow keys move between tabs (WAI-ARIA tabs pattern). */
  protected onTabKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next: Tab = this.tab() === 'queue' ? 'bikes' : 'queue';
    this.tab.set(next);
    document.getElementById(`staff-tab-${next}`)?.focus();
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigateByUrl('/staff/sign-in');
  }
}
