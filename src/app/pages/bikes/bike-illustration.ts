import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from '@angular/core';
import { BikeIllustrationStyle } from '../../data/models';

type P = readonly [number, number];
type Kind = 'frame' | 'part' | 'detail' | 'bag';

interface Geometry {
  rear: P;
  front: P;
  /** wheel radius */
  r: number;
  /** tyre stroke width: thin road tyres vs. chunky gravel/kids tyres */
  tyre: number;
  bb: P;
  /** seat cluster (top of seat tube) */
  seat: P;
  headTop: P;
  headBot: P;
  saddle: P;
  spokes: number;
  /** step-through: curved down tube, no top tube */
  stepThrough?: boolean;
  /** stem + handlebar */
  bars: string;
  extras: readonly { d: string; kind: Kind }[];
}

const pt = (p: P) => `${p[0]} ${p[1]}`;

/** Circle as a path (so every extra is one `<path>`). */
export function circlePath(c: P, r: number): string {
  return `M${c[0] - r} ${c[1]}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
}

/** Arc around `c` from angle a1 to a2 (degrees, SVG y-down, clockwise). */
export function arcPath(c: P, r: number, a1: number, a2: number): string {
  const rad = (a: number) => (a * Math.PI) / 180;
  const x1 = +(c[0] + r * Math.cos(rad(a1))).toFixed(1);
  const y1 = +(c[1] + r * Math.sin(rad(a1))).toFixed(1);
  const x2 = +(c[0] + r * Math.cos(rad(a2))).toFixed(1);
  const y2 = +(c[1] + r * Math.sin(rad(a2))).toFixed(1);
  const large = (a2 - a1 + 360) % 360 > 180 ? 1 : 0;
  return `M${x1} ${y1}A${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

/** Hand-tuned side views, one per bike style (viewBox 0 0 400 276). */
export const BIKE_GEOMETRY: Record<BikeIllustrationStyle, Geometry> = {
  // Classic lugged steel road bike: level top tube, quill stem, drop bars, rim brakes.
  road: {
    rear: [92, 180], front: [308, 180], r: 72, tyre: 2,
    bb: [190, 186], seat: [174, 92], headTop: [286, 94], headBot: [292, 120], saddle: [168, 72],
    spokes: 16,
    bars: 'M286 94L284 84L300 82c12 0 18 6 18 16c0 10-6 16-16 16h-2M310 86l4 12',
    extras: [
      { d: circlePath([174, 92], 4.5), kind: 'frame' },
      { d: circlePath([286, 94], 4.5), kind: 'frame' },
      { d: circlePath([292, 120], 4.5), kind: 'frame' },
      { d: 'M297 110q11-9 22 0', kind: 'part' },
      { d: 'M136 118l10 10', kind: 'part' },
      { d: 'M258 142l9-7', kind: 'part' },
    ],
  },
  // Gravel: sloping top tube, flared drops, fat tyres, disc brakes, bikepacking bags.
  gravel: {
    rear: [92, 182], front: [308, 182], r: 70, tyre: 6,
    bb: [190, 190], seat: [170, 100], headTop: [282, 88], headBot: [290, 116], saddle: [163, 80],
    spokes: 16,
    bars: 'M282 88L298 82c12 0 18 6 19 16l3 6c1 8-6 12-14 12M310 86l5 12',
    extras: [
      { d: circlePath([92, 182], 13), kind: 'part' },
      { d: circlePath([308, 182], 13), kind: 'part' },
      { d: 'M154 82l-36 6l2 11l32-7z', kind: 'bag' },
      { d: 'M186 108L272 98L266 116L198 128Z', kind: 'bag' },
    ],
  },
  // Town bike: step-through frame, upright swept-back bars, mudguards, rack, hub gear, chainguard.
  town: {
    rear: [92, 184], front: [308, 184], r: 70, tyre: 3,
    bb: [188, 192], seat: [166, 98], headTop: [284, 80], headBot: [290, 108], saddle: [158, 76],
    spokes: 16, stepThrough: true,
    bars: 'M284 80L282 60c-6-4-22-6-34 2M248 62l-9 5',
    extras: [
      { d: 'M287 94Q226 160 178 150', kind: 'frame' },
      { d: arcPath([92, 184], 80, 195, 335), kind: 'part' },
      { d: arcPath([308, 184], 80, 205, 345), kind: 'part' },
      { d: 'M150 96H58M68 96L92 184M108 96L92 184M150 96L166 101', kind: 'part' },
      { d: circlePath([92, 184], 10), kind: 'part' },
      { d: 'M206 182Q202 168 186 168L98 172Q86 174 88 182', kind: 'part' },
      { d: 'M294 82h10v8h-10z', kind: 'detail' },
      { d: 'M140 190l-10 64', kind: 'part' },
    ],
  },
  // E-bike hybrid: battery on the down tube, mid-drive motor, mudguards, rack, bar display.
  ebike: {
    rear: [92, 182], front: [308, 182], r: 70, tyre: 4,
    bb: [190, 190], seat: [170, 104], headTop: [284, 84], headBot: [291, 112], saddle: [163, 80],
    spokes: 16,
    bars: 'M284 84L290 70h-30M260 70l-6 1',
    extras: [
      { d: 'M271 128L215 171L208 161L264 118Z', kind: 'part' },
      { d: 'M244 135l-7 8h7l-7 8', kind: 'detail' },
      { d: 'M178 176h26a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4h-26a4 4 0 0 1-4-4v-20a4 4 0 0 1 4-4z', kind: 'part' },
      { d: arcPath([92, 182], 78, 195, 335), kind: 'part' },
      { d: arcPath([308, 182], 78, 205, 345), kind: 'part' },
      { d: 'M154 98H64M72 98L92 182M110 98L92 182', kind: 'part' },
      { d: 'M276 60h12v8h-12z', kind: 'detail' },
      { d: circlePath([92, 182], 11), kind: 'part' },
      { d: circlePath([308, 182], 11), kind: 'part' },
      { d: 'M296 86h10v8h-10z', kind: 'detail' },
    ],
  },
  // Kids' bike: small wheels, low frame, high-rise bars, chainguard, kickstand, bell.
  kids: {
    rear: [118, 198], front: [282, 198], r: 50, tyre: 5,
    bb: [196, 204], seat: [182, 138], headTop: [262, 124], headBot: [267, 144], saddle: [178, 118],
    spokes: 12,
    bars: 'M262 124L264 108c-4-8-18-12-30-8M234 100l-8 2',
    extras: [
      { d: arcPath([118, 198], 57, 200, 330), kind: 'part' },
      { d: arcPath([282, 198], 57, 210, 340), kind: 'part' },
      { d: 'M212 196Q210 182 196 182L120 185Q108 187 110 195', kind: 'part' },
      { d: 'M160 202L150 248', kind: 'part' },
      { d: circlePath([250, 104], 3.5), kind: 'detail' },
    ],
  },
};

/**
 * Line drawing of a refurbished bike in technical-drawing style. Decorative
 * (`aria-hidden`): every fact it shows is also in the spec list.
 * Frame colour = `currentColor` (set `color` on the host); parts use the ink
 * colour and the dimension overlay uses the blueprint line colour.
 */
@Component({
  selector: 'app-bike-illustration',
  templateUrl: './bike-illustration.html',
  styleUrl: './bike-illustration.css',
  // Unscoped (all classes prefixed `bk-`) so the card's hover can spin the front wheel.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BikeIllustration {
  readonly variant = input.required<BikeIllustrationStyle>();
  /** e.g. '700c' -> leader label "Ø 700c" */
  readonly wheelLabel = input('');
  /** e.g. 'M (54 cm)' -> dimension line label */
  readonly sizeLabel = input('');

  protected readonly g = computed(() => BIKE_GEOMETRY[this.variant()]);

  protected readonly frame = computed(() => {
    const g = this.g();
    const fork = `M${pt(g.headBot)}Q${g.headBot[0]} ${g.front[1] - 12} ${pt(g.front)}`;
    const front = g.stepThrough
      ? `M${pt(g.headBot)}Q${g.headBot[0] - 76} ${g.bb[1] - 6} ${pt(g.bb)}`
      : `M${pt(g.seat)}L${pt(g.headTop)}M${pt(g.headBot)}L${pt(g.bb)}`;
    return `M${pt(g.rear)}L${pt(g.bb)}L${pt(g.seat)}Z${front}M${pt(g.headTop)}L${pt(g.headBot)}${fork}`;
  });

  protected readonly seatpost = computed(() => {
    const { seat, saddle } = this.g();
    return `M${pt(seat)}L${pt(saddle)}M${saddle[0] - 14} ${saddle[1] - 1}q12-4 28 0l2 3q-16 3-30-3z`;
  });

  protected readonly drivetrain = computed(() => {
    const { bb, rear } = this.g();
    const crank = `M${pt(bb)}l10 20m-8 0h16`;
    return { ring: circlePath(bb, 14), cog: circlePath(rear, 7), crank, chainTop: `M${bb[0]} ${bb[1] - 14}L${rear[0]} ${rear[1] - 7}`, chainBottom: `M${bb[0]} ${bb[1] + 14}L${rear[0]} ${rear[1] + 7}` };
  });

  protected readonly wheels = computed(() => {
    const g = this.g();
    const make = (c: P) => ({
      tyre: circlePath(c, g.r),
      rim: circlePath(c, g.r - 6),
      hub: circlePath(c, 5),
      spokes: Array.from({ length: g.spokes }, (_, i) => {
        const a = (i * 2 * Math.PI) / g.spokes;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const r1 = 5;
        const r2 = g.r - 6;
        return `M${(c[0] + r1 * cos).toFixed(1)} ${(c[1] + r1 * sin).toFixed(1)}L${(c[0] + r2 * cos).toFixed(1)} ${(c[1] + r2 * sin).toFixed(1)}`;
      }).join(''),
    });
    return { rear: make(g.rear), front: make(g.front) };
  });

  /** Technical overlay: hub centre line, wheel-size leader, dimension line under the bike. */
  protected readonly overlay = computed(() => {
    const g = this.g();
    const ground = g.rear[1] + g.r;
    const dimY = ground + 12;
    const x1 = g.rear[0];
    const x2 = g.front[0];
    const a = (225 * Math.PI) / 180;
    const p: P = [g.rear[0] + g.r * Math.cos(a), g.rear[1] + g.r * Math.sin(a)];
    const elbow: P = [p[0] - 14, p[1] - 30];
    return {
      centre: `M${x1 - g.r - 10} ${g.rear[1]}H${x2 + g.r + 10}`,
      ground: `M${x1 - g.r - 10} ${ground}H${x2 + g.r + 10}`,
      dim: `M${x1} ${dimY}H${x2}M${x1} ${dimY - 5}v10M${x2} ${dimY - 5}v10`,
      dimText: { x: (x1 + x2) / 2, y: dimY - 5 },
      leader: `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${elbow[0].toFixed(1)} ${elbow[1].toFixed(1)}`,
      leaderText: { x: elbow[0], y: elbow[1] - 6 },
      seatMark: circlePath(g.seat, 2),
    };
  });

  protected readonly extras = computed(() => this.g().extras);
}
