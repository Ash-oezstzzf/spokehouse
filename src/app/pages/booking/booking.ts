import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { map, merge } from 'rxjs';
import { CLOCK } from '../../core/clock';
import { fill } from '../../core/fill';
import { formatLongDate, formatPrice } from '../../core/format';
import { addDaysIso, londonNow } from '../../core/london-time';
import { findBike } from '../../data/bikes';
import { BUSINESS } from '../../data/business';
import { BIKE_TYPES, BikeType, BookingRequest } from '../../data/models';
import { SERVICES, SERVICE_CATEGORIES } from '../../data/services';
import { OpenStatusBadge } from '../../shared/open-status-badge/open-status-badge';
import {
  BOOKING_CONTENT,
  BOOKING_ERRORS,
  BOOKING_FIELD_ORDER,
  BookingField,
  errorSummaryTitle,
} from './booking.content';
import { BookingConfirmation } from './booking-confirmation';
import { BOOKING_SUBMITTER, BookingSubmitError, BookingSubmitResult } from './booking-submitter';
import {
  BOOKING_WINDOW_DAYS,
  MESSAGE_MAX,
  NAME_MAX,
  VALID_SERVICE_IDS,
  bikeTypeValidator,
  consentValidator,
  dropOffDateValidator,
  emailValidator,
  messageValidator,
  nameValidator,
  phoneValidator,
  saturdaySlotValidator,
  serviceValidator,
  slotValidator,
} from './booking-validators';

/** Counter is announced to screen readers from this many characters on. */
const ANNOUNCE_FROM = 900;

interface FieldError {
  field: BookingField;
  /** id of the element that receives focus from the error summary */
  targetId: string;
  message: string;
}

@Component({
  selector: 'app-booking-page',
  imports: [ReactiveFormsModule, BookingConfirmation, OpenStatusBadge],
  templateUrl: './booking.html',
  styleUrl: './booking.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class BookingPage {
  /** `?service=<id>` (bound by the router). Unknown ids are ignored. */
  readonly service = input<string>();
  /** `?bike=<id>` prefills the message with "Test ride: {bike name}". */
  readonly bike = input<string>();

  protected readonly C = BOOKING_CONTENT;
  protected readonly business = BUSINESS;
  protected readonly messageMax = MESSAGE_MAX;
  protected readonly nameMax = NAME_MAX;

  private readonly submitter = inject(BOOKING_SUBMITTER);
  /** A real backend is connected: requests are stored, no demo notice. */
  protected readonly live = this.submitter.mode === 'live';
  private readonly injector = inject(Injector);
  private readonly clock = inject(CLOCK);
  private readonly fb = inject(NonNullableFormBuilder);

  /** London calendar dates, re-read from CLOCK so a page left open overnight stays right. */
  private readonly todayIso = () => londonNow(this.clock()).isoDate;
  protected readonly minDate = signal(addDaysIso(this.todayIso(), 1));
  protected readonly maxDate = signal(addDaysIso(this.todayIso(), BOOKING_WINDOW_DAYS));

  readonly form = this.fb.group(
    {
      name: ['', nameValidator],
      email: ['', emailValidator],
      phone: ['', phoneValidator],
      service: ['', serviceValidator],
      bikeType: ['' as BikeType | '', bikeTypeValidator],
      date: ['', dropOffDateValidator(this.todayIso)],
      // Preselected: a sensible default, and the plan's empty-form count is 7 problems.
      slot: ['morning' as BookingRequest['slot'] | '', slotValidator],
      message: ['', messageValidator],
      consent: [false, consentValidator],
    },
    { validators: saturdaySlotValidator },
  );

  // Select options
  protected readonly serviceGroups = SERVICE_CATEGORIES.map((cat) => ({
    label: cat.label,
    options: SERVICES.filter((s) => s.category === cat.id).map((s) => ({
      id: s.id,
      label: `${s.name} – ${formatPrice(s.pricePounds, s.priceFrom)}`,
    })),
  }));
  protected readonly extraServices = (['test-ride', 'other'] as const).map((id) => ({
    id,
    label: BOOKING_CONTENT.extraServices[id],
  }));
  protected readonly bikeTypes = (Object.keys(BIKE_TYPES) as BikeType[]).map((id) => ({
    id,
    label: BIKE_TYPES[id],
  }));
  protected readonly slots = (['morning', 'afternoon'] as const).map((id) => ({
    id,
    label: BOOKING_CONTENT.slots[id],
  }));

  /**
   * Bumped on every form or control event so computeds re-read control state (OnPush + zoneless).
   * Control events are needed too: once the group is touched, blurring another field changes only
   * that control's touched state, and the group emits nothing.
   */
  private readonly formVersion = toSignal(
    merge(this.form.events, ...Object.values(this.form.controls).map((c) => c.events)).pipe(
      map((_, i) => i + 1),
    ),
    { initialValue: 0 },
  );

  /** True after the first submit attempt: every error shows from then on. */
  protected readonly submitted = signal(false);
  protected readonly pending = signal(false);
  /** Message shown above the form when sending failed (form values are kept). */
  protected readonly submitError = signal<string | null>(null);
  protected readonly confirmed = signal<{ request: BookingRequest; result: BookingSubmitResult } | null>(
    null,
  );

  /** Current visible errors per field (only after blur or submit). */
  protected readonly errors = computed<Partial<Record<BookingField, string>>>(() => {
    this.formVersion();
    const submitted = this.submitted();
    const out: Partial<Record<BookingField, string>> = {};
    for (const field of BOOKING_FIELD_ORDER) {
      const control = this.form.controls[field];
      if (!submitted && !control.touched) continue;
      const message = this.messageFor(field);
      if (message) out[field] = message;
    }
    return out;
  });

  /** Error summary entries (only populated after a submit attempt). */
  protected readonly summary = computed<FieldError[]>(() => {
    if (!this.submitted()) return [];
    const errors = this.errors();
    return BOOKING_FIELD_ORDER.filter((f) => errors[f]).map((field) => ({
      field,
      targetId: this.targetId(field),
      message: errors[field]!,
    }));
  });
  protected readonly summaryTitle = computed(() => errorSummaryTitle(this.summary().length));

  private readonly messageValue = toSignal(this.form.controls.message.valueChanges, {
    initialValue: '',
  });
  protected readonly messageCount = computed(() => this.messageValue().length);
  protected readonly counterText = computed(() =>
    fill(this.C.fields.message.counter, { count: this.messageCount(), max: MESSAGE_MAX }),
  );
  /** Polite live text, only near the limit so typing isn't narrated constantly. */
  protected readonly counterAnnouncement = computed(() =>
    this.messageCount() >= ANNOUNCE_FROM ? this.counterText() : '',
  );

  private readonly dateValue = toSignal(this.form.controls.date.valueChanges, { initialValue: '' });
  /** "Picked: Tuesday 15 December 2026" under the date input once the day is valid. */
  protected readonly datePicked = computed(() => {
    this.formVersion();
    const value = this.dateValue();
    return value && this.form.controls.date.valid
      ? fill(this.C.datePicked, { date: formatLongDate(value) })
      : '';
  });

  private readonly errorSummary = viewChild<ElementRef<HTMLElement>>('errorSummary');

  constructor() {
    // Prefill from ?service= / ?bike= (also when the query changes while on the page).
    effect(() => {
      const service = this.service();
      const bike = findBike(this.bike());
      untracked(() => this.prefill(service, bike?.name));
    });
  }

  protected describedBy(field: BookingField, ...extra: string[]): string | null {
    const ids = [...extra];
    if (this.errors()[field]) ids.push(`booking-${field}-error`);
    return ids.length ? ids.join(' ') : null;
  }

  protected async onSubmit(): Promise<void> {
    if (this.pending()) return;
    this.refreshDateLimits();
    this.form.markAllAsTouched();
    this.form.updateValueAndValidity();
    this.submitted.set(true);
    this.submitError.set(null);

    if (this.form.invalid) {
      afterNextRender(() => this.errorSummary()?.nativeElement.focus(), {
        injector: this.injector,
      });
      return;
    }

    const request = this.toRequest();
    this.pending.set(true);
    try {
      const result = await this.submitter.submit(request);
      this.confirmed.set({ request, result });
    } catch (err) {
      this.showSubmitError(err);
    } finally {
      this.pending.set(false);
    }
  }

  /** Error summary link: move focus to the field without a navigation. */
  protected focusField(event: Event, targetId: string): void {
    event.preventDefault();
    const el = document.getElementById(targetId);
    el?.scrollIntoView?.({ block: 'center' });
    el?.focus();
  }

  protected newRequest(): void {
    this.confirmed.set(null);
    this.submitted.set(false);
    this.submitError.set(null);
    this.form.reset();
    this.refreshDateLimits();
    afterNextRender(() => document.getElementById('booking-name')?.focus(), {
      injector: this.injector,
    });
  }

  /** Server-side field errors land on their control (and in the summary); the rest above the form. */
  private showSubmitError(err: unknown): void {
    if (err instanceof BookingSubmitError && err.field && err.errorKey) {
      const control = this.form.controls[err.field];
      control.setErrors({ ...control.errors, [err.errorKey]: true });
      control.markAsTouched();
      afterNextRender(() => this.errorSummary()?.nativeElement.focus(), {
        injector: this.injector,
      });
      return;
    }
    this.submitError.set(err instanceof BookingSubmitError ? err.message : this.C.submitError);
  }

  private prefill(serviceId: string | undefined, bikeName: string | undefined): void {
    if (serviceId && VALID_SERVICE_IDS.includes(serviceId)) {
      this.form.controls.service.setValue(serviceId);
    }
    if (bikeName) {
      const message = this.form.controls.message;
      const current = message.value.trim();
      if (!current || current.startsWith('Test ride:')) {
        message.setValue(fill(this.C.testRideMessage, { bike: bikeName }));
      }
    }
  }

  private refreshDateLimits(): void {
    const today = this.todayIso();
    this.minDate.set(addDaysIso(today, 1));
    this.maxDate.set(addDaysIso(today, BOOKING_WINDOW_DAYS));
  }

  private messageFor(field: BookingField): string | null {
    const control: AbstractControl = this.form.controls[field];
    const errors = { ...control.errors };
    if (field === 'slot' && this.form.errors?.['saturdayMorning']) errors['saturdayMorning'] = true;
    const messages: Record<string, string> = BOOKING_ERRORS[field];
    const key = Object.keys(messages).find((k) => errors[k]);
    return key ? messages[key] : null;
  }

  private targetId(field: BookingField): string {
    if (field === 'slot') {
      return `booking-slot-${this.form.controls.slot.value || 'morning'}`;
    }
    return `booking-${field}`;
  }

  private toRequest(): BookingRequest {
    const v = this.form.getRawValue();
    return {
      name: v.name.trim(),
      email: v.email.trim(),
      phone: v.phone.trim(),
      service: v.service,
      bikeType: v.bikeType as BikeType,
      date: v.date,
      slot: v.slot as BookingRequest['slot'],
      message: v.message.trim(),
      consent: v.consent,
      ...(v.service === 'test-ride' && findBike(this.bike()) ? { bikeId: findBike(this.bike())!.id } : {}),
    };
  }
}
