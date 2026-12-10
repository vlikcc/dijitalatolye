import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '@core/api/api.service';
import { ContentType } from '@core/api/contracts';
import { AccountSideComponent } from '@layouts/shell/account-side.component';
import { IconDirective } from '@shared/ui/icon.directive';
import { IconName } from '@shared/ui/icon-paths';
import { CardItem, ContentCardComponent } from '@shared/ui/content-card.component';
import { FavoritesService } from '@shared/ui/favorites.service';
import { TYPE_META } from '@shared/ui/atolye';

interface Tab { key: 'all' | ContentType; label: string; icon: IconName; }

/** Prototipteki AccountPages.favorites — Favorilerim (kalp ile kaydedilen içerikler). */
@Component({
  selector: 'da-favorites',
  standalone: true,
  imports: [RouterLink, AccountSideComponent, IconDirective, ContentCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="layout">
      <div class="side-col"><da-account-side /></div>
      <div class="layout-main">
        <div class="page-banner"><div class="pb-text"><h1>Favorilerim</h1><p>Kalp ile kaydettiğiniz içerikler.</p></div><img class="pb-art" src="assets/atolye/banner.png" alt="" /></div>
        <div class="tabs" role="tablist">
          @for (t of tabs; track t.key) {
            <button type="button" role="tab" class="tab" [class.active]="tab() === t.key" [attr.aria-selected]="tab() === t.key" (click)="tab.set(t.key)">
              <svg [daIcon]="t.icon"></svg>{{ t.label }}<b>{{ count(t.key) }}</b></button>
          }
        </div>
        <div class="grid grid-4">
          @for (c of list(); track c.id) { <da-content-card [item]="c" /> }
          @empty {
            @if (!loading()) {
              <div class="empty"><svg daIcon="sparkles"></svg><p>Favori içeriğiniz yok. Beğendiğiniz içeriklerdeki kalbe dokunarak buraya ekleyebilirsiniz.</p>
                <a class="btn btn-primary" routerLink="/discover">İçerikleri Keşfet</a></div>
            }
          }
        </div>
      </div>
    </div>
  `,
})
export class FavoritesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly favorites = inject(FavoritesService);

  readonly tabs: Tab[] = [
    { key: 'all', label: 'Tümü', icon: 'heart' },
    ...(['Game', 'EBook', 'DigitalContent'] as ContentType[]).map((t) => ({ key: t, label: TYPE_META[t].plural, icon: TYPE_META[t].icon })),
  ];
  readonly tab = signal<Tab['key']>('all');
  readonly items = signal<CardItem[]>([]);
  readonly loading = signal(true);

  /** Kalbe tekrar dokunulup favoriden çıkarılan kart listeden düşer. */
  readonly visible = computed(() => this.items().filter((c) => this.favorites.ids().has(c.id)));
  readonly list = computed(() => this.tab() === 'all' ? this.visible() : this.visible().filter((c) => c.type === this.tab()));

  constructor() {
    effect(() => this.favorites.ensureLoaded());
  }

  ngOnInit(): void {
    this.api.get<CardItem[]>('/contents/me/favorites').subscribe({
      next: (l) => {
        const items = l ?? [];
        this.items.set(items);
        this.favorites.ids.set(new Set(items.map((c) => c.id)));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  count(k: Tab['key']): number {
    return k === 'all' ? this.visible().length : this.visible().filter((c) => c.type === k).length;
  }
}
