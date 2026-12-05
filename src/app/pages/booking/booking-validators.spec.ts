import { FormControl, FormGroup } from '@angular/forms';
import {
  dropOffDateValidator,
  emailValidator,
  messageValidator,
  nameValidator,
  phoneValidator,
  saturdaySlotValidator,
  serviceValidator,
  bikeTypeValidator,
  consentValidator,
} from './booking-validators';

const c = (value: unknown) => new FormControl(value);

describe('booking validators', () => {
  it('name: trimmed 2–80 characters', () => {
    expect(nameValidator(c(''))).toEqual({ required: true });
    expect(nameValidator(c('   '))).toEqual({ required: true });
    expect(nameValidator(c(' A '))).toEqual({ length: true });
    expect(nameValidator(c('x'.repeat(81)))).toEqual({ length: true });
    expect(nameValidator(c('  Jo  '))).toBeNull();
  });

  it('email: needs Angular email format plus a dot after the @', () => {
    expect(emailValidator(c(''))).toEqual({ required: true });
    expect(emailValidator(c('nope'))).toEqual({ email: true });
    expect(emailValidator(c('a@localhost'))).toEqual({ emailDomain: true });
    expect(emailValidator(c('a@example.'))).not.toBeNull();
    expect(emailValidator(c('name@example.com'))).toBeNull();
  });

  it('phone: empty is fine; must match the pattern otherwise (B6)', () => {
    expect(phoneValidator(c(''))).toBeNull();
    expect(phoneValidator(c('abc'))).toEqual({ phone: true });
    expect(phoneValidator(c('12345'))).toEqual({ phone: true });
    expect(phoneValidator(c('07700 900123'))).toBeNull();
    expect(phoneValidator(c('+44 20 7946 0321'))).toBeNull();
  });

  it('service and bike type accept only known values', () => {
    expect(serviceValidator(c(''))).toEqual({ required: true });
    expect(serviceValidator(c('rocket'))).toEqual({ service: true });
    expect(serviceValidator(c('full-service'))).toBeNull();
    expect(serviceValidator(c('test-ride'))).toBeNull();
    expect(serviceValidator(c('other'))).toBeNull();
    expect(bikeTypeValidator(c(''))).toEqual({ required: true });
    expect(bikeTypeValidator(c('unicycle'))).toEqual({ bikeType: true });
    expect(bikeTypeValidator(c('ebike'))).toBeNull();
  });

  describe('date (today = Tue 8 Dec 2026 in London) (B4)', () => {
    const v = dropOffDateValidator(() => '2026-12-08');
    it.each([
      ['', 'required'],
      ['2026-12-08', 'dateTooEarly'], // today
      ['2026-12-01', 'dateTooEarly'], // past
      ['2026-12-13', 'dateClosed'], // Sunday
      ['2026-12-14', 'dateClosed'], // Monday
      ['2027-02-09', 'dateTooLate'], // > 60 days (today + 60 = 6 Feb)
    ])('%s -> %s', (value, key) => {
      expect(v(c(value))).toEqual({ [key]: true });
    });
    it('accepts the next Tuesday to Saturday and the last allowed day', () => {
      expect(v(c('2026-12-09'))).toBeNull(); // Wed (tomorrow)
      expect(v(c('2026-12-12'))).toBeNull(); // Sat
      expect(v(c('2026-12-15'))).toBeNull(); // Tue
      expect(v(c('2027-02-06'))).toBeNull(); // Sat, exactly 60 days
    });
  });

  it('Saturday + afternoon is rejected (B5)', () => {
    const g = (date: string, slot: string) =>
      new FormGroup({ date: c(date), slot: c(slot) });
    expect(saturdaySlotValidator(g('2026-12-12', 'afternoon'))).toEqual({ saturdayMorning: true });
    expect(saturdaySlotValidator(g('2026-12-12', 'morning'))).toBeNull();
    expect(saturdaySlotValidator(g('2026-12-11', 'afternoon'))).toBeNull();
  });

  it('message: trimmed 10–1000 characters', () => {
    expect(messageValidator(c(''))).toEqual({ required: true });
    expect(messageValidator(c('   short  '))).toEqual({ messageTooShort: true });
    expect(messageValidator(c('x'.repeat(1001)))).toEqual({ messageTooLong: true });
    expect(messageValidator(c('x'.repeat(1000)))).toBeNull();
  });

  it('consent must be ticked', () => {
    expect(consentValidator(c(false))).toEqual({ required: true });
    expect(consentValidator(c(true))).toBeNull();
  });
});
