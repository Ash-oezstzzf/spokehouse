import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_CONTENT } from '../../core/site-content';
import { SupabaseService } from '../../core/supabase/supabase.service';
import { BUSINESS } from '../../data/business';
import { HoursTable } from '../hours-table/hours-table';

/** Site footer: address, compact hours, contact links, fictional-business notice. */
@Component({
  selector: 'app-footer',
  imports: [RouterLink, HoursTable],
  templateUrl: './footer.html',
  styleUrl: './footer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Footer {
  protected readonly t = SITE_CONTENT.footer;
  protected readonly business = BUSINESS;
  /** Discreet staff link, only when a backend is connected. */
  protected readonly showStaffLink = inject(SupabaseService).enabled;
}
