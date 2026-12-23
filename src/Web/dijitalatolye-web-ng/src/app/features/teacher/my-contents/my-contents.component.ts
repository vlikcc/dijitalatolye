import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '@core/api/api.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { CatalogSubject, ContentState, ContentType } from '@core/api/contracts';
import { AccountSideComponent } from '@layouts/shell/account-side.component';
import { IconDirective } from '@shared/ui/icon.directive';
import { TypeIconComponent } from '@shared/ui/type-icon.component';
import { SelectFieldComponent, SelectOption } from '@shared/ui/form-bits.component';
import { ConfirmService } from '@shared/ui/confirm.service';
import { ToastService } from '@shared/ui/toast.service';
import { deleteConfirmText, statusBadge } from '@shared/ui/status';
import { CurriculumService, topicsOf } from '@shared/ui/curriculum.service';
import { GAME_KINDS, STAGES, STAGE_GRADES, TYPE_META, TypeKey, coverUrl, gradeLabel, gradeTags, stageClass, stagesOf } from '@shared/ui/atolye';
import { DraftCoverService } from '@shared/ui/draft-cover.service';

interface ContentItem {
  id: string;
  title: string;
  slug?: string | null;
  type?: ContentType;
  status: ContentState;
  autoRejectReason?: string | null;
  updatedAt: string;
  subjects?: string[];
  gradeLevels?: number[];
  gameKind?: string | null;
  theme?: string | null;
  topic?: string | null;
  hasCover?: boolean;
}

/** Sekme sırası prototipteki TYPE_ORDER: oyun, e-kitap, ders içeriği. */
const TABS: ContentType[] = ['Game', 'EBook', 'DigitalContent'];
const KEY_TO_TYPE: Record<TypeKey, ContentType> = { game: 'Game', ebook: 'EBook', lesson: 'DigitalContent' };

function toOptions(values: string[]): SelectOption[] { return values.map((v) => ({ value: v, label: v })); }

/** Prototipteki AccountPages.myContents — İçeriklerim. */
@Component({
  selector: 'da-my-contents',
  standalone: true,
  imports: [RouterLink, AccountSideComponent, IconDirective, TypeIconComponent, SelectFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="layout layout-catalog">
      <div class="catalog-top">
        <div class="side-col">
          <da-account-side />
          <a class="btn btn-primary side-cta" routerLink="/teacher/contents/new" [queryParams]="{ type: meta().key }"><svg daIcon="plus"></svg>Yeni İçerik Ekle</a>
        </div>
        <div class="catalog-top-main">
          <div class="page-banner"><div class="pb-text"><h1>İçeriklerim</h1><p>Oluşturduğunuz içerikleri burada görüntüleyebilir ve yönetebilirsiniz.</p></div><img class="pb-art" src="assets/atolye/banner.png" alt="" /></div>
          <div class="tabs-row"><div class="tabs" role="tablist">
            @for (t of tabs; track t) {
              <button type="button" role="tab" class="tab" [class.active]="tab() === t" [attr.aria-selected]="tab() === t" (click)="setTab(t)">
                <svg [daIcon]="typeMeta[t].icon"></svg>{{ typeMeta[t].plural }}<b>{{ count(t) }}</b></button>
            }
          </div></div>
          <div class="toolbar">
            <label class="search-box"><svg daIcon="search"></svg><input type="search" placeholder="İçeriklerimde ara..." aria-label="İçeriklerimde ara" (input)="q.set($any($event.target).value.trim())" /></label>
            <label class="sort"><span class="sr-only">Sıralama</span><select (change)="sort.set($any($event.target).value)"><option value="new">En Yeni</option><option value="old">En Eski</option></select></label>
          </div>
          <div class="filters card filters-{{ meta().key }}" [class.filters-preschool]="preschool()">
            <da-select-field fieldId="mf-kademe" label="Kademe" ic="cap" [options]="stageOptions" [value]="kademe()" (changed)="setFilter('kademe', $event)" />
            @if (meta().key === 'game') {
              <da-select-field fieldId="mf-tur" label="Oyun Türü" ic="game" [options]="kindOptions" [value]="tur()" (changed)="tur.set($event)" />
            }
            @if (preschool()) {
              <da-select-field fieldId="mf-ders" label="Öğrenme Alanı" ic="book" [options]="subjectOptions()" [value]="ders()" (changed)="setFilter('ders', $event)" />
            } @else if (meta().key === 'lesson') {
              <da-select-field fieldId="mf-sinif" label="Sınıf" ic="users" [options]="gradeOptions()" [value]="sinif()" [disabled]="!kademe()" (changed)="setFilter('sinif', $event)" />
              <da-select-field fieldId="mf-ders" label="Ders" ic="book" [options]="subjectOptions()" [value]="ders()" [disabled]="!kademe()" (changed)="setFilter('ders', $event)" />
              <da-select-field fieldId="mf-tema" label="Tema / Ünite" ic="layers" [options]="themeOptions()" [value]="tema()" [disabled]="!ders()" (changed)="setFilter('tema', $event)" />
              <da-select-field fieldId="mf-konu" label="Konu" ic="list" [options]="topicOptions()" [value]="konu()" [disabled]="!topicOptions().length" (changed)="konu.set($event)" />
            }
          </div>
        </div>
      </div>
      <div class="grid grid-5" id="mc-grid">
        @for (c of list(); track c.id) {
          <article class="card ccard mycard" [id]="'card-' + c.id">
            <div class="ccard-top">
              <div class="ccard-head">
                <span class="status {{ badge(c).cls }}" [attr.title]="c.autoRejectReason || null"><i></i>{{ badge(c).label }}</span>
                <a class="ccard-action-btn" [routerLink]="viewLink(c)">Önizle</a>
              </div>
              <div class="ccard-frame">
                <div class="ccard-cover cover-{{ meta().key }}">
                  <a [routerLink]="viewLink(c)" tabindex="-1" aria-hidden="true"><img [src]="coverSrc(c)" [alt]="c.title" loading="lazy" (error)="coverFailed(c.id)" /></a>
                </div>
              </div>
            </div>
            <div class="ccard-body">
              <h3><a [routerLink]="viewLink(c)">{{ c.title }}</a></h3>
              <div class="ccard-type-row"><span class="ccard-type-badge type-{{ meta().key }}"><da-type-icon [type]="meta().key" /><span>{{ meta().label }}</span></span></div>
              <div class="tags">
                @for (s of stagesOf(c.gradeLevels); track s) { <span class="tag {{ stageCls(s) }}">{{ s }}</span> }
                @for (g of gradeTags(c.type, c.gradeLevels); track g) { <span class="tag tg-blue">{{ g }}</span> }
                @if (c.subjects?.[0]; as s) { <span class="tag tg-teal">{{ s }}</span> }
              </div>
              @if (c.status === 'AutoRejected' && c.autoRejectReason) { <p class="clamp">{{ c.autoRejectReason }}</p> }
              <div class="card-actions">
                @if (c.status === 'RevisionRequested') {
                  <a class="act act-mail" [routerLink]="['/teacher/contents', c.id]" aria-label="Editör notunu oku" title="Editör Notu"><svg daIcon="mail"></svg><i class="dot"></i></a>
                  <button type="button" class="act act-edit" aria-label="Revize et" title="Revize et" (click)="revise(c)"><svg daIcon="refresh"></svg></button>
                }
                <a class="act act-view" [routerLink]="viewLink(c)" aria-label="Görüntüle" title="Görüntüle"><svg daIcon="eye"></svg></a>
                @if (canEdit(c.status)) {
                  <a class="act act-edit" [routerLink]="['/teacher/contents', c.id, 'edit']" aria-label="Düzenle" title="Düzenle"><svg daIcon="pencil"></svg></a>
                }
                <button type="button" class="act act-del" aria-label="Sil" title="Sil" [disabled]="busy()" (click)="remove(c)"><svg daIcon="trash"></svg></button>
              </div>
            </div>
          </article>
        } @empty {
          @if (!loading()) {
            <div class="empty"><svg daIcon="sparkles"></svg>
              <p>{{ error() ? 'İçerikler yüklenemedi. Lütfen sayfayı yenileyin.' : 'Bu sekmede gösterilecek ' + meta().label.toLocaleLowerCase('tr') + ' yok.' }}</p></div>
          }
        }
      </div>
    </div>
  `,
})
export class MyContentsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly draftCovers = inject(DraftCoverService);
  private readonly curriculum = inject(CurriculumService);

  readonly tabs = TABS;
  readonly typeMeta = TYPE_META;
  readonly gradeLabel = gradeLabel;
  /** Yüklenemeyen kapaklar varsayılan görsele düşer. */
  readonly failedCovers = signal<ReadonlySet<string>>(new Set());
  /** Yayına alınmamış içeriklerin paketteki kapağı (içerik id → imzalı URL). */
  readonly draftCoverUrls = signal<ReadonlyMap<string, string>>(new Map());
  readonly stageCls = stageClass;
  readonly stagesOf = stagesOf;
  readonly gradeTags = gradeTags;
  readonly stageOptions: SelectOption[] = STAGES.map((s) => ({ value: s, label: s }));

  readonly kindOptions = toOptions(GAME_KINDS);

  readonly items = signal<ContentItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly busy = signal(false);
  readonly tab = signal<ContentType>(KEY_TO_TYPE[this.route.snapshot.queryParamMap.get('tab') as TypeKey] ?? 'Game');
  readonly q = signal('');
  readonly sort = signal<'new' | 'old'>('new');
  readonly kademe = signal('');
  readonly sinif = signal('');
  readonly ders = signal('');
  readonly tema = signal('');
  readonly konu = signal('');
  readonly tur = signal('');

  readonly meta = computed(() => TYPE_META[this.tab()]);
  readonly gradeOptions = computed<SelectOption[]>(() => (STAGE_GRADES[this.kademe()] ?? []).map((g) => ({ value: String(g), label: gradeLabel(g) })));
  readonly preschool = computed(() => this.meta().key === 'lesson' && this.kademe() === 'Okul Öncesi');
  private readonly catalogSubjects = toSignal(this.curriculum.subjects$, { initialValue: [] as CatalogSubject[] });
  private readonly filterGrades = computed(() => (this.sinif() ? [Number(this.sinif())] : STAGE_GRADES[this.kademe()] ?? []));

  /** Seçili sınıf/kademede okutulan dersler + öğretmenin kendi içeriklerindeki dersler. */
  readonly subjectOptions = computed<SelectOption[]>(() => {
    const own = this.items()
      .filter((c) => c.type === this.tab() && (!this.kademe() || stagesOf(c.gradeLevels).includes(this.kademe())))
      .filter((c) => !this.sinif() || (c.gradeLevels ?? []).includes(Number(this.sinif())))
      .flatMap((c) => c.subjects ?? []);
    const grades = this.filterGrades();
    const taught = this.catalogSubjects().filter((s) => (s.grades ?? []).some((g) => grades.includes(g))).map((s) => s.name);
    return toOptions([...new Set([...taught, ...own])].sort((a, b) => a.localeCompare(b, 'tr')));
  });
  private readonly themes = this.curriculum.themesFor(
    computed(() => ({ subjects: this.ders() && !this.preschool() ? [this.ders()] : [], grades: this.filterGrades() })));
  readonly themeOptions = computed(() => toOptions(this.themes().map((t) => t.name)));
  readonly topicOptions = computed(() => toOptions(topicsOf(this.themes(), this.tema())));

  readonly list = computed(() => {
    const q = this.q().toLocaleLowerCase('tr');
    const [k, g, d] = [this.kademe(), this.sinif(), this.ders()];
    return this.items()
      .filter((c) => c.type === this.tab())
      .filter((c) => !k || stagesOf(c.gradeLevels).includes(k))
      .filter((c) => !g || (c.gradeLevels ?? []).includes(Number(g)))
      .filter((c) => !d || (c.subjects ?? []).includes(d))
      .filter((c) => !this.tema() || c.theme === this.tema())
      .filter((c) => !this.konu() || c.topic === this.konu())
      .filter((c) => !this.tur() || c.gameKind === this.tur())
      .filter((c) => !q || [c.title, ...(c.subjects ?? [])].join(' ').toLocaleLowerCase('tr').includes(q))
      .sort((a, b) => this.sort() === 'old' ? a.updatedAt.localeCompare(b.updatedAt) : b.updatedAt.localeCompare(a.updatedAt));
  });

  ngOnInit(): void { this.load(); }

  coverFailed(id: string): void { this.failedCovers.update((s) => new Set(s).add(id)); }

  /** Yayındaki içerik yayın kapağını, diğerleri paketteki kapak.png'yi gösterir; ikisi de yoksa türün varsayılanı. */
  coverSrc(c: ContentItem): string {
    if (this.failedCovers().has(c.id)) return this.meta().cover;
    if (c.hasCover) return coverUrl(c.id);
    return this.draftCoverUrls().get(c.id) ?? this.meta().cover;
  }

  count(t: ContentType): number { return this.items().filter((c) => c.type === t).length; }

  setTab(t: ContentType): void {
    this.tab.set(t);
    this.setFilter('kademe', '');
    this.tur.set('');
    this.router.navigate([], { relativeTo: this.route, queryParams: { tab: TYPE_META[t].key }, replaceUrl: true });
  }

  /** Üst seçim değişince ona bağlı alt seçimler temizlenir. */
  setFilter(key: 'kademe' | 'sinif' | 'ders' | 'tema', value: string): void {
    const chain = ['kademe', 'sinif', 'ders', 'tema', 'konu'] as const;
    this[key].set(value);
    for (const k of chain.slice(chain.indexOf(key) + 1)) this[k].set('');
  }

  badge(c: ContentItem): { label: string; cls: string } { return statusBadge(c.status); }

  /** Yayındaki içerik herkese açık sayfada, diğerleri öğretmen detayında açılır. */
  viewLink(c: ContentItem): unknown[] {
    return c.status === 'Published' && c.slug ? ['/contents', c.slug] : ['/teacher/contents', c.id];
  }

  canEdit(s: ContentState): boolean { return s === 'Draft' || s === 'RevisionRequested'; }

  private load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.api.get<ContentItem[]>('/contents/mine').subscribe({
      next: (data) => { this.items.set(data ?? []); this.loading.set(false); this.loadDraftCovers(); },
      error: () => { this.error.set(true); this.loading.set(false); },
    });
  }

  private loadDraftCovers(): void {
    for (const c of this.items()) {
      if (c.hasCover || this.draftCoverUrls().has(c.id)) continue;
      this.draftCovers.url(c.id).subscribe((url) => {
        if (url) this.draftCoverUrls.update((m) => new Map(m).set(c.id, url));
      });
    }
  }

  revise(c: ContentItem): void {
    this.api.post(`/contents/${c.id}/revise`, {}).subscribe({
      next: () => { this.load(); this.router.navigate(['/teacher/contents/new']); },
      error: () => this.toast.show('Revizyon başlatılamadı.', 'error'),
    });
  }

  async remove(c: ContentItem): Promise<void> {
    const ok = await this.confirm.ask({ title: 'İçeriği sil', text: deleteConfirmText(c.title, c.status), okText: 'Sil', danger: true });
    if (!ok) return;
    this.busy.set(true);
    this.api.delete(`/contents/${c.id}`).subscribe({
      next: () => { this.busy.set(false); this.toast.show('İçerik silindi.', 'success'); this.load(); },
      error: () => { this.busy.set(false); this.toast.show('İçerik silinemedi.', 'error'); },
    });
  }
}
