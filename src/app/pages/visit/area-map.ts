import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MapKeyItem } from './visit.content';

interface Marker {
  n: number;
  x: number;
  y: number;
  shop?: boolean;
}

/**
 * Schematic, blueprint-style street map of (fictional) Millbrook around 14 Foundry Lane.
 * Inline SVG only: no map service, no tiles, no network requests.
 * The SVG is `role="img"` named by `label`; the visible numbered key describes it in text.
 */
@Component({
  selector: 'app-area-map',
  templateUrl: './area-map.html',
  styleUrl: './area-map.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AreaMap {
  /** Accessible name of the map (plan map.label). */
  readonly label = input.required<string>();
  readonly keyTitle = input.required<string>();
  readonly keyItems = input.required<readonly MapKeyItem[]>();
  readonly walkLabel = input.required<string>();
  readonly scaleLabel = input.required<string>();

  protected readonly keyId = `area-map-key-${nextId++}`;

  /** Numbered landmarks; numbers match the key list. */
  protected readonly markers: readonly Marker[] = [
    { n: 1, x: 436, y: 146, shop: true },
    { n: 2, x: 330, y: 200 },
    { n: 3, x: 232, y: 90 },
    { n: 4, x: 196, y: 300 },
    { n: 5, x: 452, y: 292 },
  ];

  /** Railway sleepers every 16 units. */
  protected readonly sleepers = Array.from({ length: 41 }, (_, i) => i * 16);
}

let nextId = 0;
