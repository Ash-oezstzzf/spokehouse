import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SITE_CONTENT } from '../../core/site-content';
import { CtaButton } from '../cta-button/cta-button';

/** Closing call-to-action band: H2, text and a primary button to /booking. */
@Component({
  selector: 'app-cta-band',
  imports: [CtaButton],
  templateUrl: './cta-band.html',
  styleUrl: './cta-band.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CtaBand {
  readonly title = input<string>(SITE_CONTENT.cta.band.title);
  readonly text = input<string>(SITE_CONTENT.cta.band.text);
  readonly label = input<string>(SITE_CONTENT.cta.book);
  /** Query params for the /booking link, e.g. { service: 'full-service' }. */
  readonly queryParams = input<Record<string, string> | null>(null);

  protected readonly headingId = `cta-band-${nextId++}`;
}

let nextId = 0;
