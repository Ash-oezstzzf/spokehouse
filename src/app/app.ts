import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { NavigationEnd, Router, RouterOutlet, Scroll } from '@angular/router';
import { filter } from 'rxjs';
import { SITE_CONTENT } from './core/site-content';
import { Footer } from './shared/footer/footer';
import { Header } from './shared/header/header';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly t = SITE_CONTENT;
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly injector = inject(Injector);

  constructor() {
    const router = inject(Router);
    // After an in-app route change, move focus to <main> so keyboard and screen reader
    // users start at the new content (skip the initial load; skip fragment links).
    // The initial navigation is id 1. A link clicked before it completes cancels it, and that
    // click's navigation (id 2+) must still move focus, so don't just skip the first NavigationEnd.
    const sub = router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        const initial = e.id === 1;
        const fragment = router.parseUrl(e.urlAfterRedirects).fragment;
        if (fragment) this.scrollToFragment(fragment, initial);
        if (initial) return;
        if (fragment) return;
        this.main().nativeElement.focus({ preventScroll: true });
      });
    // Again on the router's Scroll event: that one lands after the router's own (header-blind)
    // anchor scroll for the same navigation, so the final position clears the sticky header.
    let initialScroll = true;
    const scrollSub = router.events
      .pipe(filter((e): e is Scroll => e instanceof Scroll))
      .subscribe((e) => {
        if (e.anchor) this.scrollToFragment(e.anchor, initialScroll);
        initialScroll = false;
      });
    inject(DestroyRef).onDestroy(() => {
      sub.unsubscribe();
      scrollSub.unsubscribe();
    });
  }

  /**
   * The router's anchor scrolling can run before a lazy page has rendered (e.g. a direct load of
   * /visit#directions) and ignores the sticky header. Once the routed view has rendered, look
   * for the fragment target (for up to ~1 s, in case of deferred content) and scroll it into
   * view; scrollIntoView honours the html scroll-padding-top, so the header never covers it.
   * Instant on first load and under reduced motion, otherwise smooth.
   */
  private scrollToFragment(fragment: string, initial: boolean): void {
    afterNextRender(
      () => {
        if (typeof document === 'undefined') return;
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        const behavior: ScrollBehavior = initial || reduced ? 'instant' : 'smooth';
        let tries = 0;
        const attempt = () => {
          const target = document.getElementById(fragment);
          if (target) {
            target.scrollIntoView?.({ behavior, block: 'start' });
            return;
          }
          if (++tries < 60) requestAnimationFrame(attempt);
        };
        // A frame later, so this runs after the router's own (offset-less) anchor scroll.
        requestAnimationFrame(attempt);
      },
      { injector: this.injector },
    );
  }

  protected skipToMain(event: Event): void {
    // The base href makes a plain "#main" link resolve against the base, so handle it here.
    event.preventDefault();
    this.main().nativeElement.focus();
  }
}
