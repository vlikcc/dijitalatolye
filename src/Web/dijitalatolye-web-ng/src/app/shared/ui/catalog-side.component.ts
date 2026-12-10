import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentType } from '@core/api/contracts';
import { IconDirective } from './icon.directive';
import { CATALOG_ORDER, TYPE_META } from './atolye';

/** Prototipteki UI.catalogSide — içerik kategorileri menüsü ve türe özel banner (`.side`). */
@Component({
  selector: 'da-catalog-side',
  standalone: true,
  imports: [RouterLink, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <aside class="side">
      <nav aria-label="İçerik kategorileri">
        @for (t of items; track t.type) {
          <a [routerLink]="t.meta.route" [class.active]="active() === t.type" [attr.aria-current]="active() === t.type ? 'page' : null">
            <svg [daIcon]="t.meta.icon"></svg>{{ t.meta.plural }}</a>
        }
      </nav>
      @if (banner(); as b) { <div class="side-banner"><img [src]="b" alt="" /></div> }
    </aside>
  `,
})
export class CatalogSideComponent {
  readonly active = input<ContentType | string | null>(null);
  readonly items = CATALOG_ORDER.map((type) => ({ type, meta: TYPE_META[type] }));
  readonly banner = computed(() => TYPE_META[this.active() as ContentType]?.cover ?? null);
}
