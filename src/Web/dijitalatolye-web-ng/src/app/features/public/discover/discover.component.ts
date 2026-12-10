import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '@core/api/api.service';
import { ContentType } from '@core/api/contracts';
import { IconDirective } from '@shared/ui/icon.directive';
import { IconName } from '@shared/ui/icon-paths';
import { ContentCardComponent } from '@shared/ui/content-card.component';
import { SearchDoc, searchAll, sortDocs, toCard } from '@shared/ui/search';
import { TYPE_META, TypeKey } from '@shared/ui/atolye';

/** Sekme sırası prototipteki TYPE_ORDER ile aynı: oyun, e-kitap, ders içeriği. */
const TAB_TYPES: ContentType[] = ['Game', 'EBook', 'DigitalContent'];
interface Tab { key: 'all' | TypeKey; label: string; icon: IconName; type: ContentType | null; }

/**
 * Prototipteki CatalogPages.search — genel arama ("Tüm İçerikler").
 * Başka sayfalardan gelen ders/sınıf/kazanım/etiket parametreleri de sunucu aramasına aktarılır.
 */
@Component({
  selector: 'da-discover',
  standalone: true,
  imports: [IconDirective, ContentCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="container page">
      <div class="page-head">
        <h1>{{ q() ? '“' + q() + '” için sonuçlar' : 'Tüm İçerikler' }}</h1>
        <p>Yayımlanmış oyun, e-kitap ve ders içerikleri arasında arayın.</p>
      </div>
      <form class="toolbar" role="search" (submit)="search($event, qi.value)">
        <label class="search-box grow"><svg daIcon="search"></svg><input #qi name="q" type="search" [value]="q()" placeholder="Başlık, konu, ders veya yazar ara..." aria-label="Ara" /></label>
        <button class="btn btn-primary" type="submit">Ara</button>
      </form>
      <div class="tabs" role="tablist">
        @for (t of tabs; track t.key) {
          <button type="button" role="tab" class="tab" [class.active]="tab() === t.key" [attr.aria-selected]="tab() === t.key" (click)="setTab(t.key)">
            <svg [daIcon]="t.icon"></svg>{{ t.label }}<b>{{ count(t) }}</b>
          </button>
        }
      </div>
      <div class="grid grid-5">
        @for (c of list(); track c.id) { <da-content-card [item]="c" /> }
        @empty {
          @if (!loading()) { <div class="empty"><svg daIcon="sparkles"></svg><p>Aramanıza uygun içerik bulunamadı.</p></div> }
        }
      </div>
    </div>
  `,
})
export class DiscoverComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly tabs: Tab[] = [
    { key: 'all', label: 'Tümü', icon: 'grid', type: null },
    ...TAB_TYPES.map((t) => ({ key: TYPE_META[t].key, label: TYPE_META[t].plural, icon: TYPE_META[t].icon, type: t })),
  ];

  readonly q = signal('');
  readonly tab = signal<Tab['key']>('all');
  readonly docs = signal<SearchDoc[]>([]);
  readonly loading = signal(true);

  readonly list = computed(() => {
    const t = this.tabs.find((x) => x.key === this.tab());
    const docs = t?.type ? this.docs().filter((d) => d.type === t.type) : this.docs();
    return sortDocs(docs, '').map(toCard);
  });

  private sub?: Subscription;

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((p) => {
      this.q.set(p.get('q') ?? '');
      this.tab.set((p.get('tur') as Tab['key']) || 'all');
      this.loading.set(true);
      this.sub?.unsubscribe();
      this.sub = searchAll(this.api, {
        q: this.q() || undefined,
        subject: p.get('subject') || undefined,
        gradeLevel: p.get('grade') || undefined,
        tag: p.get('tag') || undefined,
        outcome: p.get('outcome') || undefined,
      }).subscribe({
        next: (d) => { this.docs.set(d?.items ?? []); this.loading.set(false); },
        error: () => { this.docs.set([]); this.loading.set(false); },
      });
    });
    this.destroyRef.onDestroy(() => this.sub?.unsubscribe());
  }

  count(t: Tab): number {
    return t.type ? this.docs().filter((d) => d.type === t.type).length : this.docs().length;
  }

  setTab(key: Tab['key']): void {
    this.tab.set(key);
    this.router.navigate([], { relativeTo: this.route, queryParams: { tur: key === 'all' ? null : key }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  search(e: Event, v: string): void {
    e.preventDefault();
    const q = v.trim();
    this.router.navigate(['/discover'], { queryParams: q ? { q } : {} });
  }
}
