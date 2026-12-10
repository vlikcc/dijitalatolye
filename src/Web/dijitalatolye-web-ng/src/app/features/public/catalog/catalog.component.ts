import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '@core/api/api.service';
import { ContentType } from '@core/api/contracts';
import { IconDirective } from '@shared/ui/icon.directive';
import { IconName } from '@shared/ui/icon-paths';
import { CatalogSideComponent } from '@shared/ui/catalog-side.component';
import { ContentCardComponent } from '@shared/ui/content-card.component';
import { PagerComponent, SelectFieldComponent, SelectOption } from '@shared/ui/form-bits.component';
import { Facet, SearchDoc, searchAll, sortDocs, toCard } from '@shared/ui/search';
import { STAGES, STAGE_GRADES, TYPE_META, gradeLabel, stageOf } from '@shared/ui/atolye';

const PER_PAGE = 10;
const PRESCHOOL = 'Okul Öncesi';

/** Katalog başlık bandı metinleri (prototipteki BANNERS). */
const BANNER_SUB: Record<ContentType, string> = {
  EBook: 'Dijital kitapları keşfet, okumaya başla.',
  Game: 'Eğlenerek öğren, keşfet, yeni beceriler kazan.',
  DigitalContent: 'Ders içeriklerini keşfet, sınıfında kullan, paylaş.',
};

/** URL'de tutulan filtre durumu (prototiple aynı Türkçe anahtarlar). */
type Key = 'kademe' | 'sinif' | 'ders' | 'kazanim' | 'etiket';
type State = Record<Key | 'q' | 'sort', string>;
const KEYS: Array<Key | 'q' | 'sort'> = ['kademe', 'sinif', 'ders', 'kazanim', 'etiket', 'q', 'sort'];

interface FilterDef { k: Key; label: string; ic: IconName; dep?: Key; }

/**
 * Prototipteki CatalogPages.catalog(type) — tür kataloğu.
 * Filtreler backend'deki alanlara eşlenir: Sınıf → gradeLevel, Ders → subject, Kazanım → outcome, Etiket → tag;
 * Kademe sınıf seviyesinden türetilir (istemci tarafı).
 */
@Component({
  selector: 'da-catalog',
  standalone: true,
  imports: [IconDirective, CatalogSideComponent, ContentCardComponent, SelectFieldComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="layout layout-catalog">
      <div class="catalog-top">
        <da-catalog-side [active]="type" />
        <div class="catalog-top-main">
          <div class="page-banner">
            <div class="pb-text"><h1>{{ meta.plural }}</h1><p>{{ bannerSub }}</p></div>
            <img class="pb-art" [src]="meta.cover" alt="" />
          </div>
          <div class="toolbar">
            <label class="search-box"><svg daIcon="search"></svg>
              <input id="cat-q" type="search" [placeholder]="meta.label + ' ara...'" [value]="state().q" [attr.aria-label]="meta.label + ' ara'" (input)="onQuery($any($event.target).value)" /></label>
            <label class="sort"><span class="sr-only">Sıralama</span>
              <select id="cat-sort" (change)="set({ sort: $any($event.target).value })">
                <option value="" [selected]="!state().sort">En Yeniler</option>
                <option value="eski" [selected]="state().sort === 'eski'">En Eskiler</option>
                <option value="az" [selected]="state().sort === 'az'">A → Z</option>
              </select></label>
            <span class="count" aria-live="polite">{{ loading() ? 'Yükleniyor…' : 'Toplam ' + list().length + ' ' + labelLower }}</span>
          </div>
          <div class="filters card filters-{{ meta.key }}" [class.filters-preschool]="preschool()">
            @for (d of defs(); track d.k) {
              <da-select-field [fieldId]="'f-' + d.k" [label]="d.label" [ic]="d.ic" [options]="optionsFor(d.k)" [value]="state()[d.k]"
                [disabled]="!!d.dep && !state()[d.dep]" (changed)="onFilter(d.k, $event)" />
            }
          </div>
        </div>
      </div>
      <div class="grid grid-5" id="cat-grid">
        @for (c of pageItems(); track c.id) { <da-content-card [item]="c" /> }
        @empty {
          @if (!loading()) {
            <div class="empty"><svg daIcon="sparkles"></svg><p>Seçtiğiniz ölçütlere uygun içerik bulunamadı.</p>
              <button type="button" class="btn btn-soft" (click)="clear()">Filtreleri temizle</button></div>
          }
        }
      </div>
      <da-pager [total]="list().length" [page]="page()" [per]="per" (go)="goPage($event)" />
    </div>
  `,
})
export class CatalogComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly type = (this.route.snapshot.data['type'] as ContentType) ?? 'Game';
  readonly meta = TYPE_META[this.type];
  readonly bannerSub = BANNER_SUB[this.type];
  readonly labelLower = this.meta.label.toLocaleLowerCase('tr');
  readonly per = PER_PAGE;

  readonly state = signal<State>({ kademe: '', sinif: '', ders: '', kazanim: '', etiket: '', q: '', sort: '' });
  readonly page = signal(1);
  readonly docs = signal<SearchDoc[]>([]);
  readonly facets = signal<Record<string, Facet>>({});
  readonly loading = signal(true);

  readonly preschool = computed(() => this.type === 'DigitalContent' && this.state().kademe === PRESCHOOL);

  /** Prototipteki filterDefs(type, state). */
  readonly defs = computed<FilterDef[]>(() => {
    const kademe: FilterDef = { k: 'kademe', label: 'Kademe', ic: 'cap' };
    if (this.type === 'EBook') return [kademe];
    if (this.type === 'Game') return [kademe, { k: 'ders', label: 'Ders', ic: 'book' }];
    if (this.preschool()) return [kademe, { k: 'ders', label: 'Öğrenme Alanı', ic: 'book' }];
    return [
      kademe,
      { k: 'sinif', label: 'Sınıf', ic: 'users', dep: 'kademe' },
      { k: 'ders', label: 'Ders', ic: 'book', dep: 'kademe' },
      { k: 'kazanim', label: 'Kazanım', ic: 'layers', dep: 'ders' },
      { k: 'etiket', label: 'Etiket', ic: 'list' },
    ];
  });

  /** Filtrelenmiş + sıralanmış liste (kademe istemci tarafında uygulanır). */
  readonly list = computed(() => {
    const st = this.state();
    const docs = st.kademe ? this.docs().filter((d) => stageOf(d.gradeLevels) === st.kademe) : this.docs();
    return sortDocs(docs, st.sort);
  });
  readonly pageItems = computed(() => {
    const p = Math.min(this.page(), Math.max(1, Math.ceil(this.list().length / PER_PAGE)));
    return this.list().slice((p - 1) * PER_PAGE, p * PER_PAGE).map(toCard);
  });

  private fetchKey = '';
  private sub?: Subscription;
  private qTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((p) => {
      const st = Object.fromEntries(KEYS.map((k) => [k, p.get(k) ?? ''])) as State;
      this.state.set(st);
      this.page.set(Math.max(1, Number(p.get('p')) || 1));
      this.fetch();
    });
    this.destroyRef.onDestroy(() => { this.sub?.unsubscribe(); clearTimeout(this.qTimer); });
  }

  optionsFor(k: Key): SelectOption[] {
    const st = this.state();
    const fromFacet = (key: string, current: string): SelectOption[] => {
      const vals = (this.facets()[key] ?? []).map((f) => String(f.value));
      if (current && !vals.includes(current)) vals.unshift(current);
      return vals.sort((a, b) => a.localeCompare(b, 'tr')).map((v) => ({ value: v, label: v }));
    };
    switch (k) {
      case 'kademe': return STAGES.map((s) => ({ value: s, label: s }));
      case 'sinif': return (STAGE_GRADES[st.kademe] ?? []).map((g) => ({ value: String(g), label: gradeLabel(g) }));
      case 'ders': return fromFacet('subject', st.ders);
      case 'kazanim': return fromFacet('outcome', st.kazanim);
      case 'etiket': return fromFacet('tags', st.etiket);
    }
  }

  onFilter(k: Key, value: string): void {
    const patch: Partial<State> = { [k]: value };
    // Üst seçim değişince bağlı seçimler temizlenir (prototipteki CHILDREN).
    if (k === 'kademe') Object.assign(patch, { sinif: '', ders: '', kazanim: '' });
    if (k === 'sinif') Object.assign(patch, { ders: '', kazanim: '' });
    if (k === 'ders') Object.assign(patch, { kazanim: '' });
    this.set(patch);
  }

  onQuery(v: string): void {
    clearTimeout(this.qTimer);
    this.qTimer = setTimeout(() => this.set({ q: v.trim() }), 200);
  }

  set(patch: Partial<State>, page = 1): void {
    const next = { ...this.state(), ...patch };
    const queryParams: Record<string, string | number | null> = {};
    for (const k of KEYS) queryParams[k] = next[k] || null;
    queryParams['p'] = page > 1 ? page : null;
    this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
  }

  goPage(n: number): void {
    this.set({}, n);
    document.getElementById('cat-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  clear(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
  }

  /** Yalnızca sunucuya giden ölçütler değişince yeniden arar. */
  private fetch(): void {
    const st = this.state();
    const params = {
      type: this.type,
      q: st.q || undefined,
      gradeLevel: st.sinif || undefined,
      subject: st.ders || undefined,
      outcome: st.kazanim || undefined,
      tag: st.etiket || undefined,
    };
    const key = JSON.stringify(params);
    if (key === this.fetchKey) return;
    this.fetchKey = key;
    this.loading.set(true);
    this.sub?.unsubscribe();
    this.sub = searchAll(this.api, params).subscribe({
      next: (d) => { this.docs.set(d?.items ?? []); this.facets.set(d?.facets ?? {}); this.loading.set(false); },
      error: () => { this.docs.set([]); this.facets.set({}); this.loading.set(false); },
    });
  }
}
