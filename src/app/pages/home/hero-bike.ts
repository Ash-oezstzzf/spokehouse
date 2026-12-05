import { ChangeDetectionStrategy, Component } from '@angular/core';

export interface SpokeLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** 16 spokes from hub (r=8) to rim (r=102) at 22.5° steps (design.md §8A). */
export function spokeLines(cx: number, cy: number, count = 16, inner = 8, outer = 102): SpokeLine[] {
  const round = (n: number) => Math.round(n * 100) / 100;
  return Array.from({ length: count }, (_, i) => {
    const a = (i * 2 * Math.PI) / count;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    return {
      x1: round(cx + inner * cos),
      y1: round(cy + inner * sin),
      x2: round(cx + outer * cos),
      y2: round(cy + outer * sin),
    };
  });
}

/** Decorative line-drawn bicycle in technical-drawing style (design.md §8A). */
@Component({
  selector: 'app-hero-bike',
  templateUrl: './hero-bike.html',
  styleUrl: './hero-bike.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroBike {
  protected readonly rearSpokes = spokeLines(150, 250);
  protected readonly frontSpokes = spokeLines(490, 250);
}
