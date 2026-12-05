import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { NAV_ITEMS, SITE_CONTENT } from '../../core/site-content';
import { OpenStatusBadge } from '../open-status-badge/open-status-badge';

/**
 * Short visible labels for the single-line desktop nav. The rest of the full label stays in
 * the link as visually hidden text, so the accessible name is still the full label (and the
 * visible word is part of it, WCAG 2.5.3). The mobile menu shows the full label.
 */
const NAV_SHORT: Readonly<Record<string, string>> = {
  '/services': 'Services',
  '/bikes': 'bikes',
  '/visit': 'visit',
};

function splitLabel(label: string, short?: string) {
  const at = short ? label.indexOf(short) : -1;
  if (!short || at < 0) return { before: '', short: label, after: '' };
  return {
    before: label.slice(0, at),
    short,
    after: label.slice(at + short.length),
  };
}

/**
 * Sticky site header: logo, main nav (aria-current on the active route), open-now badge
 * and a mobile "Menu" disclosure (Esc closes and returns focus; route change closes).
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, OpenStatusBadge],
  templateUrl: './header.html',
  styleUrl: './header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class Header {
  protected readonly t = SITE_CONTENT;
  protected readonly items = NAV_ITEMS.map((item) => ({
    ...item,
    ...splitLabel(item.label, NAV_SHORT[item.path]),
  }));
  protected readonly menuOpen = signal(false);

  private readonly toggleButton = viewChild.required<ElementRef<HTMLButtonElement>>('toggle');

  constructor() {
    const sub = inject(Router)
      // Not on the initial navigation (id 1): on a slow connection it can end after the visitor
      // has already opened the menu, which would snap shut for no reason.
      .events.pipe(filter((e) => e instanceof NavigationEnd && e.id !== 1))
      .subscribe(() => this.menuOpen.set(false));
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected onEscape(): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    this.toggleButton().nativeElement.focus();
  }
}
