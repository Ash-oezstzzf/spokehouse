import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { fill } from '../../core/fill';
import { BookingRequest } from '../../data/models';
import { BOOKING_CONTENT } from './booking.content';
import { summaryRows } from './booking-labels';
import { BookingSubmitResult } from './booking-submitter';

/** Panel that replaces the form after a valid submit. Focuses its heading on render. */
@Component({
  selector: 'app-booking-confirmation',
  templateUrl: './booking-confirmation.html',
  styleUrl: './booking-confirmation.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingConfirmation {
  readonly request = input.required<BookingRequest>();
  readonly result = input.required<BookingSubmitResult>();
  /** "New request" clicked. */
  readonly again = output<void>();

  protected readonly C = BOOKING_CONTENT;
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly stored = computed(() => this.result().kind === 'stored');
  protected readonly title = computed(() =>
    fill(this.stored() ? this.C.done.liveTitle : this.C.done.title, { name: this.request().name }),
  );
  protected readonly trackingUrl = computed(() => {
    const r = this.result();
    return r.kind === 'stored' ? (r.trackingUrl ?? null) : null;
  });
  /** Feedback after "Copy link" (announced politely). */
  protected readonly copyState = signal<'idle' | 'copied' | 'failed'>('idle');
  protected readonly rows = computed(() => summaryRows(this.request()));
  protected readonly reference = computed(() => {
    const r = this.result();
    return r.kind === 'stored' ? fill(this.C.done.reference, { reference: r.reference }) : null;
  });
  protected readonly mailtoHref = computed(() => this.result().mailtoHref ?? null);

  constructor() {
    afterNextRender(() => this.heading().nativeElement.focus());
  }

  protected async copyLink(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.copyState.set('copied');
    } catch {
      this.copyState.set('failed');
    }
  }
}
