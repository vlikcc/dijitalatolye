import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { ApiService } from '@core/api/api.service';
import { CatalogSubject, ContentType } from '@core/api/contracts';
import { IconDirective } from '@shared/ui/icon.directive';
import { IconName } from '@shared/ui/icon-paths';
import { CatalogSideComponent } from '@shared/ui/catalog-side.component';
import { ContentCardComponent } from '@shared/ui/content-card.component';
import { PagerComponent, SelectFieldComponent, SelectOption } from '@shared/ui/form-bits.component';
import { Facet, SearchDoc, searchAll, sortDocs, toCard } from '@shared/ui/search';
import { CurriculumService, topicsOf } from '@shared/ui/curriculum.service';
import { GAME_KINDS, STAGES, STAGE_GRADES, TYPE_META, gradeLabel, stagesOf } from '@shared/ui/atolye';

const PER_PAGE = 10;
const PRESCHOOL = 'Okul Öncesi';

/** Katalog başlık bandı metinleri (prototipteki BANNERS). */
const BANNER_SUB: Record<ContentType, string> = {
  EBook: 'Dijital kitapları keşfet, okumaya başla.',
  Game: 'Eğlenerek öğren, keşfet, yeni beceriler kazan.',
  DigitalContent: 'Ders içeriklerini keşfet, sınıfında kullan, paylaş.',
};

/** URL'de tutulan filtre durumu (prototiple aynı Türkçe anahtarlar). */
type Key = 'kademe' | 'tur' | 'sinif' | 'ders' | 'tema' | 'konu';
type State = Record<Key | 'q' | 'sort', string>;
const KEYS: Array<Key | 'q' | 'sort'> = ['kademe', 'tur', 'sinif', 'ders', 'tema', 'konu', 'q', 'sort'];

interface FilterDef { k: Key; label: string; ic: IconName; dep?: Key; }

/**
 * Prototipteki CatalogPages.catalog(type) — tür kataloğu.
 * Sınıf → gradeLevel ve Ders → subject sunucuda süzülür; Kademe (sınıf seviyesinden), Oyun Türü,
 * Tema/Ünite ve Konu istemci tarafında uygulanır.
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

  readonly state = signal<State>({ kademe: '', tur: '', sinif: '', ders: '', tema: '', konu: '', q: '', sort: '' });
  readonly page = signal(1);
  readonly docs = signal<SearchDoc[]>([]);
  readonly facets = signal<Record<string, Facet>>({});
  readonly loading = signal(true);

  readonly preschool = computed(() => this.type === 'DigitalContent' && this.state().kademe === PRESCHOOL);

  /** Prototipteki filterDefs(type, state). */
  readonly defs = computed<FilterDef[]>(() => {
    const kademe: FilterDef = { k: 'kademe', label: 'Kademe', ic: 'cap' };
    if (this.type === 'EBook') return [kademe];
    if (this.type === 'Game') return [kademe, { k: 'tur', label: 'Oyun Türü', ic: 'game' }];
    if (this.preschool()) return [kademe, { k: 'ders', label: 'Öğrenme Alanı', ic: 'book' }];
    return [
      kademe,
      { k: 'sinif', label: 'Sınıf', ic: 'users', dep: 'kademe' },
      { k: 'ders', label: 'Ders', ic: 'book', dep: 'kademe' },
      { k: 'tema', label: 'Tema / Ünite', ic: 'layers', dep: 'ders' },
      { k: 'konu', label: 'Konu', ic: 'list', dep: 'tema' },
    ];
  });

  /** Filtrelenmiş + sıralanmış liste (sunucuda süzülmeyen ölçütler burada uygulanır). */
  readonly list = computed(() => {
    const st = this.state();
    // Yalnızca ekranda görünen filtreler uygulanır (adreste kalmış başka türün ölçütü gizlice süzmesin).
    const on = new Set(this.defs().map((d) => d.k));
    const docs = this.docs()
      .filter((d) => !st.kademe || stagesOf(d.gradeLevels).includes(st.kademe))
      .filter((d) => !on.has('tur') || !st.tur || d.gameKind === st.tur)
      .filter((d) => !on.has('tema') || !st.tema || d.theme === st.tema)
      .filter((d) => !on.has('konu') || !st.konu || d.topic === st.konu);
    return sortDocs(docs, st.sort);
  });
  private readonly curriculum = inject(CurriculumService);
  private readonly catalogSubjects = toSignal(this.curriculum.subjects$, { initialValue: [] as CatalogSubject[] });
  private readonly themes = this.curriculum.themesFor(computed(() => {
    const st = this.state();
    const on = this.type === 'DigitalContent' && !this.preschool() && !!st.ders;
    return { subjects: on ? [st.ders] : [], grades: st.sinif ? [Number(st.sinif)] : STAGE_GRADES[st.kademe] ?? [] };
  }));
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

  /** Seçili sınıf/kademede okutulan dersler (TYMM) + yayındaki içeriklerin dersleri. */
  private readonly subjectOptions = computed<SelectOption[]>(() => {
    const st = this.state();
    const grades = st.sinif ? [Number(st.sinif)] : STAGE_GRADES[st.kademe] ?? [];
    const taught = this.preschool() ? [] : this.catalogSubjects().filter((s) => (s.grades ?? []).some((g) => grades.includes(g))).map((s) => s.name);
    const published = (this.facets()['subject'] ?? []).map((f) => String(f.value));
    return [...new Set([...taught, ...published, ...(st.ders ? [st.ders] : [])])]
      .sort((a, b) => a.localeCompare(b, 'tr')).map((v) => ({ value: v, label: v }));
  });

  optionsFor(k: Key): SelectOption[] {
    const st = this.state();
    switch (k) {
      case 'kademe': return STAGES.map((s) => ({ value: s, label: s }));
      case 'tur': return GAME_KINDS.map((k) => ({ value: k, label: k }));
      case 'sinif': return (STAGE_GRADES[st.kademe] ?? []).map((g) => ({ value: String(g), label: gradeLabel(g) }));
      case 'ders': return this.subjectOptions();
      case 'tema': return this.themes().map((t) => ({ value: t.name, label: t.name }));
      case 'konu': return topicsOf(this.themes(), st.tema).map((v) => ({ value: v, label: v }));
    }
  }

  onFilter(k: Key, value: string): void {
    const patch: Partial<State> = { [k]: value };
    // Üst seçim değişince bağlı seçimler temizlenir (prototipteki CHILDREN).
    if (k === 'kademe') Object.assign(patch, { sinif: '', ders: '', tema: '', konu: '' });
    if (k === 'sinif') Object.assign(patch, { ders: '', tema: '', konu: '' });
    if (k === 'ders') Object.assign(patch, { tema: '', konu: '' });
    if (k === 'tema') Object.assign(patch, { konu: '' });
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
      // Oyun ve e-kitapta sınıf/ders filtresi yok; eski bağlantılardaki değerler görünmeden süzmesin.
      gradeLevel: (this.type === 'DigitalContent' && st.sinif) || undefined,
      subject: (this.type === 'DigitalContent' && st.ders) || undefined,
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
