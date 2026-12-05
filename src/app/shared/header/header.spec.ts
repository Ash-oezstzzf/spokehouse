import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { CLOCK } from '../../core/clock';
import { Header } from './header';

@Component({ template: '' })
class Blank {}

async function setup() {
  TestBed.configureTestingModule({
    imports: [Header],
    providers: [
      provideRouter([
        { path: '', component: Blank },
        { path: 'services', component: Blank },
      ]),
      { provide: CLOCK, useValue: () => new Date('2026-12-08T10:00:00Z') },
    ],
  });
  const fixture = TestBed.createComponent(Header);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const button = el.querySelector<HTMLButtonElement>('.menu-toggle')!;
  return { fixture, el, button };
}

describe('Header', () => {
  it('renders all five nav links', async () => {
    const { el } = await setup();
    const labels = Array.from(el.querySelectorAll('#site-nav a')).map((a) => a.textContent?.trim());
    expect(labels).toEqual([
      'Home',
      'Services & prices',
      'Refurbished bikes',
      'About & visit',
      'Book a repair',
    ]);
    // Desktop shows a short word that is part of the (full) accessible name.
    const short = Array.from(el.querySelectorAll('#site-nav .nav-short')).map((s) => s.textContent);
    expect(short).toEqual(['Home', 'Services', 'bikes', 'visit', 'Book a repair']);
  });

  it('toggles the mobile menu and closes it on Escape, returning focus', async () => {
    // jsdom evaluates the desktop layout (toggle hidden, so not focusable); force the mobile view.
    const style = document.head.appendChild(document.createElement('style'));
    style.textContent = '.menu-toggle { display: inline-flex !important; }';
    const { fixture, el, button } = await setup();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-controls')).toBe('site-nav');

    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('#site-nav')?.classList).toContain('is-open');

    el.querySelector<HTMLAnchorElement>('#site-nav a')!.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
    style.remove();
  });

  it('keeps the menu open when the initial navigation ends late (slow first load)', async () => {
    const { fixture, button } = await setup();
    button.click();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/'); // navigation id 1
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('closes the menu on navigation and marks the active link', async () => {
    const { fixture, el, button } = await setup();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/'); // the initial navigation
    button.click();
    await fixture.whenStable();
    await router.navigateByUrl('/services');
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    const current = el.querySelector('[aria-current="page"]');
    expect(current?.textContent?.trim()).toBe('Services & prices');
  });
});
