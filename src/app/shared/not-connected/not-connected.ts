import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BUSINESS } from '../../data/business';

/** Friendly state for backend pages (tracking, staff) when the site runs in demo mode. */
@Component({
  selector: 'app-not-connected',
  imports: [RouterLink],
  template: `
    <div class="nc">
      <svg class="nc__art" viewBox="0 0 120 80" aria-hidden="true" focusable="false" fill="none"
        stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 52h26a6 6 0 0 0 6-6v-6h10v18H38v-6" />
        <path d="M48 40h6M48 52h6" />
        <path d="M114 28H88a6 6 0 0 0-6 6v6H72v12h10v6" stroke-dasharray="0" />
        <path d="M72 40h-6M72 52h-6" />
        <path d="M58 30l4-8M62 62l-4 8M60 46h0" class="nc__spark" />
      </svg>
      <div class="nc__body">
        <p class="u-label">{{ label() }}</p>
        <h1 class="nc__title dim-rule">{{ title() }}</h1>
        <p class="u-lead">{{ text() }}</p>
        <div class="cluster nc__actions">
          <a class="btn btn--primary" routerLink="/booking">Book a repair <span aria-hidden="true">→</span></a>
          <a class="btn btn--secondary" [href]="business.phoneHref">Call {{ business.phone }}</a>
        </div>
      </div>
    </div>
  `,
  styles: `
    .nc {
      display: grid;
      gap: var(--sp-6);
      align-items: center;
      padding: clamp(var(--sp-5), 5vw, var(--sp-7));
      background: var(--c-surface);
      border: 1px solid var(--c-border);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-card);
    }
    .nc__art { width: min(14rem, 100%); color: var(--c-line); }
    .nc__spark { color: var(--c-accent); stroke: var(--c-accent); }
    .nc__body { display: grid; gap: var(--sp-4); }
    .nc__title { font-size: var(--fs-2xl); }
    .nc__actions { margin-top: var(--sp-2); }
    @media (min-width: 48rem) {
      .nc { grid-template-columns: 14rem minmax(0, 1fr); }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotConnected {
  readonly label = input('Demo mode');
  readonly title = input("This demo isn't connected to a database");
  readonly text = input(
    'Repair tracking and the workshop area need the live backend, which is switched off on this demo site. You can still try the booking form, or call us.',
  );
  protected readonly business = BUSINESS;
}
