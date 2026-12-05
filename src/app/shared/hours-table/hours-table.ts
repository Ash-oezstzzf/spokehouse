import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { injectNow } from '../../core/clock';
import { formatDay, formatPeriod } from '../../core/format';
import { londonNow } from '../../core/london-time';
import { SITE_CONTENT } from '../../core/site-content';
import { OPENING_HOURS, WEEK_ORDER } from '../../data/opening-hours';
import { Weekday } from '../../data/models';

interface HoursRow {
  day: Weekday;
  name: string;
  hours: string;
  closed: boolean;
  isToday: boolean;
}

/**
 * Opening hours, Monday to Sunday, as a real table with a caption.
 * The current Europe/London weekday is marked with the word "today" (not colour alone).
 */
@Component({
  selector: 'app-hours-table',
  templateUrl: './hours-table.html',
  styleUrl: './hours-table.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HoursTable {
  /** Compact: no column headers, tighter rows (footer, home). */
  readonly compact = input(false);
  readonly caption = input<string>(SITE_CONTENT.hours.caption);
  /** Visually hide the caption when a visible heading already names the table. */
  readonly hideCaption = input(false);

  protected readonly t = SITE_CONTENT.hours;
  private readonly now = injectNow();
  private readonly today = computed(() => londonNow(this.now()).weekday);

  protected readonly rows = computed<HoursRow[]>(() =>
    WEEK_ORDER.map((day) => {
      const period = OPENING_HOURS[day];
      return {
        day,
        name: formatDay(day),
        hours: period ? formatPeriod(period) : this.t.closed,
        closed: !period,
        isToday: day === this.today(),
      };
    }),
  );
}
