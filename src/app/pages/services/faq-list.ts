import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FaqItem } from '../../data/models';

/** FAQ as native `<details>/<summary>` items (all closed initially). */
@Component({
  selector: 'app-faq-list',
  template: `
    @for (item of items(); track item.id) {
      <details class="faq" [attr.id]="'faq-' + item.id">
        <summary>{{ item.question }}</summary>
        <div class="faq__body">
          <p>{{ item.answer }}</p>
        </div>
      </details>
    }
  `,
  styles: `
    :host { display: block; }
    summary { font-size: var(--fs-lg); }
    summary:hover { color: var(--c-line); }
    .faq__body p { color: var(--c-muted); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaqList {
  readonly items = input.required<readonly FaqItem[]>();
}
