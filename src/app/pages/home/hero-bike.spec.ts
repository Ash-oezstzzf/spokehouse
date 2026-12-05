import { TestBed } from '@angular/core/testing';
import { HeroBike, spokeLines } from './hero-bike';

describe('spokeLines', () => {
  it('returns 16 spokes from hub r=8 to rim r=102 at 22.5° steps', () => {
    const spokes = spokeLines(150, 250);
    expect(spokes).toHaveLength(16);
    expect(spokes[0]).toEqual({ x1: 158, y1: 250, x2: 252, y2: 250 });
    expect(spokes[4].x1).toBeCloseTo(150);
    expect(spokes[4].y2).toBeCloseTo(352);
    for (const s of spokes) {
      expect(Math.hypot(s.x2 - 150, s.y2 - 250)).toBeCloseTo(102, 1);
      expect(Math.hypot(s.x1 - 150, s.y1 - 250)).toBeCloseTo(8, 1);
    }
  });
});

describe('HeroBike', () => {
  it('renders a decorative SVG with two spoked wheels and dimension labels', async () => {
    TestBed.configureTestingModule({ imports: [HeroBike] });
    const fixture = TestBed.createComponent(HeroBike);
    await fixture.whenStable();
    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('viewBox')).toBe('0 0 640 380');
    expect(svg.querySelectorAll('.bike__spokes line')).toHaveLength(32);
    expect(svg.textContent).toContain('1080 mm');
    expect(svg.textContent).toContain('Ø 622');
  });
});
