import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CtaButton } from '../../shared/cta-button/cta-button';
import { NOT_FOUND_CONTENT } from './not-found.content';

@Component({
  selector: 'app-not-found-page',
  imports: [CtaButton],
  templateUrl: './not-found.html',
  styleUrl: './not-found.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class NotFoundPage {
  protected readonly c = NOT_FOUND_CONTENT;
}
