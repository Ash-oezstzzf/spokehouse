import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { injectNow } from '../../core/clock';
import { describeOpenStatus, getOpenStatus } from '../../core/open-status';
import { OPENING_HOURS } from '../../data/opening-hours';

/**
 * Open/closed pill computed in Europe/London time and refreshed every 60 s.
 * State is conveyed by words + icon shape + colour (never colour alone).
 */
@Component({
  selector: 'app-open-status-badge',
  templateUrl: './open-status-badge.html',
  styleUrl: './open-status-badge.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OpenStatusBadge {
  /** Set to true for at most one badge per page if updates should be announced (role="status"). */
  readonly live = input(false);

  private readonly now = injectNow();
  protected readonly status = computed(() => getOpenStatus(this.now(), OPENING_HOURS));
  protected readonly text = computed(() => describeOpenStatus(this.status()));
  protected readonly isOpen = computed(() => this.status().state !== 'closed');
}
