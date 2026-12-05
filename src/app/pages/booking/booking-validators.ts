import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { addDaysIso, weekdayOfIso } from '../../core/london-time';
import { BIKE_TYPES } from '../../data/models';
import { SERVICES } from '../../data/services';

/** Extra `service` values besides the SERVICES ids (plan §2.4). */
export const EXTRA_SERVICE_IDS = ['test-ride', 'other'] as const;
export const VALID_SERVICE_IDS: readonly string[] = [
  ...SERVICES.map((s) => s.id),
  ...EXTRA_SERVICE_IDS,
];

export const NAME_MIN = 2;
export const NAME_MAX = 80;
export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 1000;
export const BOOKING_WINDOW_DAYS = 60;

const PHONE_PATTERN = /^\+?[0-9 ()-]{7,20}$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function text(control: AbstractControl): string {
  return typeof control.value === 'string' ? control.value : '';
}

/** Trimmed name, 2–80 characters. Empty -> `required`. */
export const nameValidator: ValidatorFn = (control) => {
  const value = text(control).trim();
  if (!value) return { required: true };
  return value.length < NAME_MIN || value.length > NAME_MAX ? { length: true } : null;
};

/** Required, Angular's email check, plus a dot somewhere after the @. */
export const emailValidator: ValidatorFn = (control) => {
  const value = text(control).trim();
  if (!value) return { required: true };
  if (Validators.email(control)) return { email: true };
  const domain = value.slice(value.lastIndexOf('@') + 1);
  const dotted = domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.');
  return dotted ? null : { emailDomain: true };
};

/** Optional; when filled must look like a phone number. */
export const phoneValidator: ValidatorFn = (control) => {
  const value = text(control).trim();
  return !value || PHONE_PATTERN.test(value) ? null : { phone: true };
};

export const serviceValidator: ValidatorFn = (control) => {
  const value = text(control);
  if (!value) return { required: true };
  return VALID_SERVICE_IDS.includes(value) ? null : { service: true };
};

export const bikeTypeValidator: ValidatorFn = (control) => {
  const value = text(control);
  if (!value) return { required: true };
  return Object.prototype.hasOwnProperty.call(BIKE_TYPES, value) ? null : { bikeType: true };
};

/**
 * Preferred drop-off day relative to London "today": from tomorrow, at most
 * 60 days ahead, never Sunday or Monday (workshop closed).
 */
export function dropOffDateValidator(todayIso: () => string): ValidatorFn {
  return (control) => {
    const value = text(control);
    if (!value) return { required: true };
    if (!ISO_DATE_PATTERN.test(value) || Number.isNaN(Date.parse(value))) {
      return { dateFormat: true };
    }
    const today = todayIso();
    // ISO dates compare correctly as strings.
    if (value <= today) return { dateTooEarly: true };
    if (value > addDaysIso(today, BOOKING_WINDOW_DAYS)) return { dateTooLate: true };
    const weekday = weekdayOfIso(value);
    return weekday === 0 || weekday === 1 ? { dateClosed: true } : null;
  };
}

export const slotValidator: ValidatorFn = (control) => {
  const value = text(control);
  if (!value) return { required: true };
  return value === 'morning' || value === 'afternoon' ? null : { slot: true };
};

/**
 * Group-level rule: on Saturdays only morning drop-off. The error lives on the
 * group (it depends on two controls) and is shown at the slot field.
 */
export const saturdaySlotValidator: ValidatorFn = (group): ValidationErrors | null => {
  const date = group.get('date')?.value as string | undefined;
  const slot = group.get('slot')?.value as string | undefined;
  if (!date || !ISO_DATE_PATTERN.test(date) || slot !== 'afternoon') return null;
  return weekdayOfIso(date) === 6 ? { saturdayMorning: true } : null;
};

/** Trimmed description, 10–1000 characters. */
export const messageValidator: ValidatorFn = (control) => {
  const value = text(control).trim();
  if (!value) return { required: true };
  if (value.length < MESSAGE_MIN) return { messageTooShort: true };
  return value.length > MESSAGE_MAX ? { messageTooLong: true } : null;
};

export const consentValidator: ValidatorFn = (control) =>
  control.value === true ? null : { required: true };
