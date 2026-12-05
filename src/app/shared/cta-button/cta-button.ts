import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';

export type CtaVariant = 'primary' | 'secondary' | 'ghost';

/**
 * Link styled as a button. Internal paths render `<a routerLink>`;
 * `tel:`, `mailto:` and `http(s):` links render a plain `<a href>`.
 */
@Component({
  selector: 'app-cta-button',
  imports: [RouterLink],
  templateUrl: './cta-button.html',
  styleUrl: './cta-button.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CtaButton {
  readonly link = input.required<string | readonly unknown[]>();
  readonly label = input.required<string>();
  readonly variant = input<CtaVariant>('primary');
  readonly queryParams = input<Params | null>(null);
  readonly fragment = input<string | undefined>(undefined);
  /** Show a trailing "→" (hidden from screen readers). */
  readonly arrow = input(false);
  /** Full width (e.g. forms on mobile). */
  readonly block = input(false);
  /** Optional accessible name when the visible label needs more context. */
  readonly ariaLabel = input<string | null>(null);

  protected readonly externalHref = computed(() => {
    const link = this.link();
    return typeof link === 'string' && /^(tel:|mailto:|https?:)/.test(link) ? link : null;
  });

  protected readonly classes = computed(
    () => `btn btn--${this.variant()}${this.block() ? ' btn--block' : ''}`,
  );
}
