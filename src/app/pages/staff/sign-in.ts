import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { fill } from '../../core/fill';
import { AuthStore } from '../../core/supabase/auth-store';
import { NotConnected } from '../../shared/not-connected/not-connected';
import { STAFF_CONTENT } from './staff.content';

type Mode = 'sign-in' | 'reset';
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** `/staff/sign-in`: email + password, password-reset request, and "set a new password" after a reset link. */
@Component({
  selector: 'app-staff-sign-in',
  imports: [ReactiveFormsModule, RouterLink, NotConnected],
  templateUrl: './sign-in.html',
  styleUrl: './sign-in.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class StaffSignInPage {
  /** `?returnUrl=` (only /staff paths are followed). */
  readonly returnUrl = input<string>();

  protected readonly C = STAFF_CONTENT.signIn;
  protected readonly S = STAFF_CONTENT.staff;
  protected readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly enabled = this.auth.enabled;
  protected readonly mode = signal<Mode>('sign-in');
  protected readonly showPassword = signal(false);
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);

  readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.pattern(EMAIL)]],
    password: ['', Validators.required],
  });
  readonly newPassword = this.fb.control('', [Validators.required, Validators.minLength(10)]);

  protected readonly signedInText = computed(() =>
    fill(this.C.signedInAs, { email: this.auth.user()?.email ?? '' }),
  );
  /** Signed in but not staff (after a redirect from the guard). */
  protected readonly showDenied = computed(
    () => this.auth.isSignedIn() && !this.auth.isStaff() && !this.auth.recovery(),
  );

  constructor() {
    // Reads the stored session and, after a reset link, exchanges the code in the URL.
    void this.auth.init();
  }

  protected setMode(mode: Mode): void {
    this.mode.set(mode);
    this.error.set(null);
    this.info.set(null);
  }

  protected async signIn(): Promise<void> {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    this.error.set(null);
    if (this.form.invalid) {
      this.error.set(this.C.required);
      return;
    }
    this.pending.set(true);
    const { email, password } = this.form.getRawValue();
    const result = await this.auth.signIn(email, password);
    this.pending.set(false);
    if (!result.ok) {
      this.error.set(result.reason === 'network' ? this.C.network : this.C.badCredentials);
      return;
    }
    this.form.controls.password.reset();
    if (!result.isStaff) {
      await this.auth.signOut();
      this.error.set(this.C.notStaff);
      return;
    }
    await this.router.navigateByUrl(this.safeReturnUrl());
  }

  protected async requestReset(): Promise<void> {
    if (this.pending()) return;
    const email = this.form.controls.email;
    email.markAsTouched();
    this.error.set(null);
    if (email.invalid) {
      this.error.set(this.C.emailInvalid);
      return;
    }
    this.pending.set(true);
    const result = await this.auth.requestPasswordReset(email.value);
    this.pending.set(false);
    if (result.ok) this.info.set(this.C.resetSent);
    else this.error.set(this.C.network);
  }

  protected async saveNewPassword(): Promise<void> {
    if (this.pending()) return;
    this.newPassword.markAsTouched();
    this.error.set(null);
    if (this.newPassword.invalid) {
      this.error.set(this.C.newPasswordTooShort);
      return;
    }
    this.pending.set(true);
    const result = await this.auth.updatePassword(this.newPassword.value);
    this.pending.set(false);
    if (!result.ok) {
      this.error.set(result.reason === 'network' ? this.C.network : this.C.newPasswordFailed);
      return;
    }
    this.newPassword.reset();
    this.info.set(this.C.newPasswordSaved);
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    this.info.set(null);
  }

  private safeReturnUrl(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/staff') && !url.startsWith('//') ? url : '/staff';
  }
}
