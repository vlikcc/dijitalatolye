import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconDirective } from './icon.directive';
import { IconName } from './icon-paths';

export interface SelectOption { value: string; label: string; }

/** Prototipteki UI.selectField — simgeli açılır seçim alanı (`.sel-field`). */
@Component({
  selector: 'da-select-field',
  standalone: true,
  imports: [IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <label class="sel-field" [class.has-ic]="!!ic()">
      @if (ic(); as i) { <span class="sel-ic"><svg [daIcon]="i"></svg></span> }
      <span class="sel-label">{{ label() }}@if (required()) { <b class="req">*</b> }</span>
      <span class="sel-wrap">
        <select [id]="fieldId()" [disabled]="disabled()" [required]="required()" (change)="changed.emit($any($event.target).value)">
          @if (placeholder() !== null) { <option value="">{{ placeholder() }}</option> }
          @for (o of options(); track o.value) { <option [value]="o.value" [selected]="o.value === value()">{{ o.label }}</option> }
        </select><svg daIcon="chevronDown"></svg>
      </span>
    </label>
  `,
})
export class SelectFieldComponent {
  readonly fieldId = input('');
  readonly label = input.required<string>();
  readonly ic = input<IconName | null>(null);
  readonly options = input<SelectOption[]>([]);
  readonly value = input<string>('');
  readonly disabled = input(false);
  readonly required = input(false);
  /** İlk (boş) seçenek metni; null ise boş seçenek yok. */
  readonly placeholder = input<string | null>('Tümü');
  readonly changed = output<string>();
}

/** Prototipteki UI.pagination — yuvarlak sayfa düğmeleri (`.pager`). */
@Component({
  selector: 'da-pager',
  standalone: true,
  imports: [IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    @if (pages() > 1) {
      <nav class="pager" aria-label="Sayfalama">
        <button type="button" [disabled]="page() <= 1" aria-label="Önceki sayfa" (click)="go.emit(page() - 1)"><svg daIcon="chevronLeft"></svg></button>
        @for (n of list(); track n) {
          <button type="button" [class.active]="n === page()" [attr.aria-current]="n === page() ? 'page' : null" (click)="go.emit(n)">{{ n }}</button>
        }
        <button type="button" [disabled]="page() >= pages()" aria-label="Sonraki sayfa" (click)="go.emit(page() + 1)"><svg daIcon="chevronRight"></svg></button>
      </nav>
    }
  `,
})
export class PagerComponent {
  readonly total = input(0);
  readonly page = input(1);
  readonly per = input(10);
  readonly go = output<number>();
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.per())));
  readonly list = computed(() => Array.from({ length: this.pages() }, (_, i) => i + 1));
}
