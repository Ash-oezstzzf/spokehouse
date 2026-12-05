import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BUSINESS } from '../../data/business';
import { FAQ } from '../../data/faq';
import { CtaBand } from '../../shared/cta-band/cta-band';
import { CtaButton } from '../../shared/cta-button/cta-button';
import { HoursTable } from '../../shared/hours-table/hours-table';
import { OpenStatusBadge } from '../../shared/open-status-badge/open-status-badge';
import { AreaMap } from './area-map';
import { VISIT_CONTENT } from './visit.content';

/** About & visit: story, team, address, hours, directions with a schematic map, FAQ. */
@Component({
  selector: 'app-visit-page',
  imports: [AreaMap, CtaBand, CtaButton, HoursTable, OpenStatusBadge],
  templateUrl: './visit.html',
  styleUrl: './visit.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class VisitPage {
  protected readonly c = VISIT_CONTENT;
  protected readonly business = BUSINESS;
  protected readonly faq = FAQ;
}
