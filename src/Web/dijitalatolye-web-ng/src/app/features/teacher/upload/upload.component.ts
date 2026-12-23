import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, switchMap, throwError, timer, Subscription, forkJoin } from 'rxjs';
import { ApiService } from '@core/api/api.service';
import { ChunkedUploadService } from '@core/api/chunked-upload.service';
import {
  AiExtractResponse, CatalogOutcome,
  ContentProcessingStatusResponse, ContentType, MetadataExtractResponse,
  UpdateMetadataRequest,
} from '@core/api/contracts';
import { AccountSideComponent } from '@layouts/shell/account-side.component';
import { IconDirective } from '@shared/ui/icon.directive';
import { ToastService } from '@shared/ui/toast.service';
import { CurriculumService, topicsOf } from '@shared/ui/curriculum.service';
import { GAME_KINDS, TYPE_META } from '@shared/ui/atolye';

type AiField = 'title' | 'description' | 'subjects' | 'gradeLevels' | 'durationMinutes' | 'difficulty' | 'tags' | 'outcomeCodes';

/** Bayt → "12,3 MB" (yükleme ilerlemesi için). */
function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB`;
}

/** Guard'ın kendiliğinden sonuçlanmayan, yönetici onayı bekleyen durumları. */
const MANUAL_REVIEW_STATUSES = ['manual_review', 'yara_manual_review'];
/** Bu süreden sonra dosya hâlâ Guard'a ulaşmadıysa kullanıcı uyarılır. */
const STALLED_SCAN_SEC = 180;

/** Durum sorgusunda geçici hatalara bu süre boyunca tolerans gösterilir (servis yeniden başlatma). */
const POLL_RETRY_WINDOW_MS = 3 * 60 * 1000;

/** Bağlantı kopması (0) ve ağ geçidi/servis erişilemez yanıtları (502, 503, 504) geçicidir. */
function isTransientHttpError(err: unknown): boolean {
  return err instanceof HttpErrorResponse && [0, 502, 503, 504].includes(err.status);
}

/** Paket boyut sınırları (MB) — Content.API BundleLimits ile aynı. */
const MAX_ZIP_MB = 500;
const MAX_HTML_MB = 50;

/** Türe göre ipuçları (prototipteki TIPS, bu projenin yükleme akışına uyarlanmış). */
const TIPS: Record<ContentType, string[]> = {
  Game: [
    'Önce oyununuzun ZIP (veya tek HTML) dosyasını yükleyin; güvenlik taraması ve AI önerisi otomatik başlar.',
    'Hedef kitlenize uygun, anlaşılır bir başlık seçin.',
    'Açıklama kısa olmalı; oyunun amacını bir iki cümleyle anlatın.',
    `Oyun ve tüm medya dosyaları aynı ZIP içinde olmalı; ZIP en fazla ${MAX_ZIP_MB} MB, tek HTML en fazla ${MAX_HTML_MB} MB olabilir.`,
    'Kapak, ZIP içindeki kapak.png (veya kapak.jpg) dosyasından otomatik alınır; ayrıca yüklenmez.',
    'Yalnızca size ait içerikleri paylaşın.',
  ],
  EBook: [
    `Kitap dosyalarını tek bir ZIP (en fazla ${MAX_ZIP_MB} MB) veya HTML (en fazla ${MAX_HTML_MB} MB) olarak yükleyin.`,
    'Kapak, ZIP içindeki kapak.png (veya kapak.jpg) dosyasından otomatik alınır; ayrıca yüklenmez.',
    'Kısa ve merak uyandıran bir açıklama yazın.',
    'Ders ve sınıf seçimi kitabın doğru okurlara ulaşmasını sağlar.',
    'Yalnızca size ait içerikleri paylaşın.',
  ],
  DigitalContent: [
    'Ders içeriği kazanım tabanlıdır: göndermeden önce en az bir kazanım seçin.',
    'Ders ve sınıfı seçtikten sonra kazanımları katalogdan ekleyebilirsiniz.',
    'Açıklama kısa olmalı; içeriğin amacını özetleyin.',
    `Tüm medya dosyaları aynı ZIP içinde, en fazla ${MAX_ZIP_MB} MB olmalıdır.`,
    'Kapak, ZIP içindeki kapak.png (veya kapak.jpg) dosyasından otomatik alınır; ayrıca yüklenmez.',
    'Yalnızca size ait içerikleri paylaşın.',
  ],
};
const SAVE_LABELS: Record<ContentType, string> = { Game: 'Oyunu Kaydet', EBook: 'E-Kitabı Kaydet', DigitalContent: 'Ders İçeriğini Kaydet' };
const ADD_IMAGES: Array<{ type: ContentType; img: string; label: string }> = [
  { type: 'Game', img: 'assets/atolye/oyun-ekle.png', label: 'Oyun Ekle' },
  { type: 'EBook', img: 'assets/atolye/e-kitap-ekle.png', label: 'E-Kitap Ekle' },
  { type: 'DigitalContent', img: 'assets/atolye/d-icerigi-ekle.png', label: 'Ders İçeriği Ekle' },
];
const KEY_TO_TYPE: Record<string, ContentType> = { game: 'Game', ebook: 'EBook', lesson: 'DigitalContent' };

/** Prototipteki AccountPages.contentForm görünümünde içerik yükleme (ZIP → güvenlik taraması → AI önerisi → gönder). */
@Component({
  selector: 'da-teacher-upload',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, RouterLink, AccountSideComponent, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="layout">
      <div class="side-col"><da-account-side /></div>
      <div class="layout-main">
        <div class="page-banner"><div class="pb-text">
          <a class="back-link" routerLink="/teacher/contents" [queryParams]="{ tab: typeKey() }"><svg daIcon="arrowLeft"></svg>İçeriklerim</a>
          <h1>İçerik Ekle</h1><p>Hazırladığınız içeriği paylaşarak daha fazla öğrenciye ulaşın.</p></div>
          <img class="pb-art" src="assets/atolye/banner.png" alt="" /></div>

        @if (phase() === 'idle') {
          <div class="type-pick" role="radiogroup" aria-label="İçerik türü">
            @for (o of addImages; track o.type) {
              <label class="type-opt type-opt-img"><input type="radio" name="ctype" [value]="o.type" [checked]="selectedType() === o.type" (change)="selectedType.set(o.type)" />
                <img [src]="o.img" [alt]="o.label" class="type-btn-img" /></label>
            }
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="cf-grid" novalidate>
          <div class="stack">
            @if (phase() !== 'form') {
              <section class="card pad step"><h2><span class="num">1</span>İçerik Dosyası</h2>
                <p class="muted">İçerik dosyasını ZIP (veya tek HTML) olarak yükleyin. Tüm medya dosyaları aynı ZIP içinde olmalıdır. Kapak, ZIP içindeki <b>kapak.png</b> (veya kapak.jpg) dosyasından otomatik alınır. Yükleme sonrası güvenlik taraması yapılır ve başlık, ders, sınıf, kazanım gibi bilgiler yapay zekâ tarafından önerilir.</p>
                <label class="drop" [class.over]="dragOver()"
                  (dragenter)="$event.preventDefault(); dragOver.set(true)" (dragover)="$event.preventDefault(); dragOver.set(true)"
                  (dragleave)="dragOver.set(false)" (drop)="onDrop($event)">
                  <input type="file" hidden accept=".zip,.html,.htm" [disabled]="phase() !== 'idle'" (change)="onFileSelected($event)" />
                  <svg daIcon="cloudUpload"></svg><b>ZIP dosyasını yükleyin</b><small>Sürükleyip bırakın veya seçin</small><span class="btn btn-outline btn-sm">Dosya Seç</span>
                </label>
                @switch (phase()) {
                  @case ('uploading') {
                    <div class="upload-progress" role="status" aria-live="polite">
                      <div class="up-head">
                        <span><svg daIcon="upload"></svg>
                          @if (uploadPercent() < 100) { Dosya yükleniyor… } @else { Dosya alındı, sunucuda doğrulanıyor… }
                        </span>
                        <b>%{{ uploadPercent() }}</b>
                      </div>
                      <div class="up-bar" role="progressbar" aria-label="Yükleme ilerlemesi" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="uploadPercent()">
                        <div class="up-fill" [style.width.%]="uploadPercent()" [class.processing]="uploadPercent() >= 100"></div>
                      </div>
                      <div class="up-foot">
                        <small class="muted">{{ uploadSizeText() }}</small>
                        @if (uploadPercent() < 100) { <button type="button" class="btn btn-outline btn-sm" (click)="cancelUpload()">İptal</button> }
                      </div>
                    </div>
                  }
                  @case ('guardScanning') {
                    <div class="notice scan-status" role="status" aria-live="polite"><svg daIcon="shield"></svg>
                      <div>
                        <div>Güvenlik taraması yapılıyor… <span class="scan-elapsed">{{ scanElapsedText() }}</span></div>
                        <small>{{ scanStatusText() }}</small>
                      </div>
                    </div>
                  }
                  @case ('extracting') { <div class="notice"><svg daIcon="sparkles"></svg> Tarama temiz — yapay zekâ önerileri hazırlanıyor…</div> }
                }
                @if (uploadError()) { <p class="form-error" role="alert">{{ uploadError() }}</p> }
                <p class="hint center">Maksimum dosya boyutu: ZIP {{ maxZipMb }} MB, HTML {{ maxHtmlMb }} MB.</p>
                <div class="sample-zip">
                  <div>
                    <b>Paketi nasıl hazırlayacağınızdan emin değil misiniz?</b>
                    <p class="muted">Örnek oyunu indirip inceleyin: manifest.json, kapak.png, CSS, JS ve ses dosyalarının ZIP içindeki yerleşimini gösterir. Doğrudan yükleyip akışı da deneyebilirsiniz.</p>
                  </div>
                  <a class="btn btn-outline btn-sm" [href]="sampleZipUrl" download="kesir-karsilastirma.zip"><svg daIcon="download"></svg> Örnek ZIP'i indir</a>
                </div>
              </section>
            } @else {
              <div class="notice"><svg daIcon="sparkles"></svg> Aşağıdaki alanlar yapay zekâ tarafından dolduruldu (güven %{{ confidencePct() }}). Dosyanız yüklendi; dilediğiniz değişikliği yapıp gönderin.</div>
              @if (submitError()) { <p class="form-error" role="alert">{{ submitError() }}</p> }

              <section class="card pad step"><h2><span class="num">1</span>Sınıflandırma Bilgileri</h2><p class="muted">İçeriğinizi en iyi tanımlayan bilgileri seçin.</p>
                @if (selectedType() === 'Game') {
                  <div class="fld" id="up-game-kind"><span>Oyun Türü <b class="req">*</b></span>
                    <div class="tags">
                      @for (k of gameKinds; track k) {
                        <button type="button" class="tag" [class.tg-purple]="gameKind() === k" [class.tg-gray]="gameKind() !== k"
                          [attr.aria-pressed]="gameKind() === k" (click)="gameKind.set(k)">{{ k }}</button>
                      }
                    </div>
                  </div>
                }
                <div class="fld"><span>Dersler <b class="req">*</b> @if (badgeLabel('subjects'); as b) { <span [class]="badgeClass('subjects')">{{ b }}</span> }</span>
                  @if (selectedGradeLevels().length === 0 && catalogSubjects().length > 12) {
                    <p class="hint">Sınıf seviyesi seçtiğinizde yalnızca o sınıflarda okutulan dersler listelenir.</p>
                  }
                  <div class="tags">
                    @for (s of visibleSubjects(); track s) {
                      <button type="button" class="tag" [class.tg-purple]="selectedSubjects().includes(s)" [class.tg-gray]="!selectedSubjects().includes(s)"
                        [attr.aria-pressed]="selectedSubjects().includes(s)" (click)="toggleSubject(s); markManual('subjects')">{{ s }}</button>
                    }
                  </div>
                </div>
                <div class="fld"><span>Sınıf Seviyeleri @if (badgeLabel('gradeLevels'); as b) { <span [class]="badgeClass('gradeLevels')">{{ b }}</span> }</span>
                  <div class="tags">
                    @for (g of grades; track g) {
                      <button type="button" class="tag" [class.tg-blue]="selectedGradeLevels().includes(g)" [class.tg-gray]="!selectedGradeLevels().includes(g)"
                        [attr.aria-pressed]="selectedGradeLevels().includes(g)" (click)="toggleGradeLevel(g); markManual('gradeLevels')">{{ g }}. Sınıf</button>
                    }
                  </div>
                </div>
                @if (selectedType() === 'DigitalContent') {
                  <div class="two">
                    <label class="fld"><span>Tema / Ünite <b class="req">*</b></span>
                      <select id="up-theme" [disabled]="!themes().length" (change)="theme.set($any($event.target).value); topic.set('')">
                        <option value="">{{ themes().length ? 'Seçiniz' : 'Önce ders ve sınıf seçin' }}</option>
                        @for (t of themes(); track t.name) { <option [value]="t.name" [selected]="t.name === currentTheme()">{{ t.name }}</option> }
                      </select></label>
                    <label class="fld"><span>Konu (isteğe bağlı)</span>
                      <select id="up-topic" [disabled]="!topics().length" (change)="topic.set($any($event.target).value)">
                        <option value="">{{ topics().length ? 'Seçiniz' : currentTheme() ? 'Bu tema için konu listesi yok' : 'Önce tema / ünite seçin' }}</option>
                        @for (t of topics(); track t) { <option [value]="t" [selected]="t === topic()">{{ t }}</option> }
                      </select></label>
                  </div>
                }
                <div class="fld"><span>Kazanımlar (MEB) @if (selectedType() === 'DigitalContent') { <b class="req">*</b> } @if (badgeLabel('outcomeCodes'); as b) { <span [class]="badgeClass('outcomeCodes')">{{ b }}</span> }</span>
                  @if (outcomeCodes().length === 0) {
                    <p class="hint">Henüz kazanım seçilmedi. Aşağıdaki listeden ekleyebilirsiniz.</p>
                  } @else {
                    <div class="tags">
                      @for (code of outcomeCodes(); track code) {
                        <span class="tag" [class.tg-violet]="isAiSuggestedOutcome(code)" [class.tg-gray]="!isAiSuggestedOutcome(code)" [attr.title]="descOf(code) || null">
                          @if (isAiSuggestedOutcome(code)) { AI · }{{ code }}
                          <button type="button" class="link-btn" aria-label="Kaldır" (click)="removeOutcome(code)"><svg daIcon="x"></svg></button>
                        </span>
                      }
                    </div>
                  }
                  @if (!canBrowseOutcomes()) {
                    <p class="hint">Katalog listesi için önce ders ve sınıf seçin.</p>
                  } @else {
                    <button type="button" class="btn btn-soft btn-sm" (click)="toggleOutcomeCatalog()">
                      <svg [daIcon]="outcomeCatalogExpanded() ? 'chevronDown' : 'chevronRight'"></svg>{{ outcomeCatalogTitle() }}
                      <small>({{ outcomesLoading() ? 'yükleniyor' : selectedCatalogCount() + '/' + catalogOutcomes().length + ' seçili' }})</small>
                    </button>
                    @if (outcomeCatalogExpanded()) {
                      <div class="outcome-list">
                        @if (outcomesLoading()) { <p class="hint">Kazanımlar yükleniyor…</p> }
                        @else if (catalogOutcomes().length === 0) { <p class="hint">Bu ders ve sınıf için kazanım bulunamadı.</p> }
                        @else {
                          @for (o of catalogOutcomes(); track o.code) {
                            <label class="check"><input type="checkbox" [checked]="isOutcomeSelected(o.code)" (change)="toggleOutcome(o)" />
                              <span><b>{{ o.code }}</b> — {{ o.description }}</span></label>
                          }
                        }
                      </div>
                    }
                  }
                </div>
              </section>

              <section class="card pad step"><h2><span class="num">2</span>Temel Bilgiler</h2><p class="muted">İçeriğiniz hakkında genel bilgileri girin.</p>
                <div class="basic-grid"><div class="stack">
                  <label class="fld"><span>Başlık <b class="req">*</b> @if (badgeLabel('title'); as b) { <span [class]="badgeClass('title')">{{ b }}</span> }</span>
                    <input formControlName="title" maxlength="120" placeholder="Örn. Uzay Macerası" (input)="markManual('title')" /></label>
                  <label class="fld"><span>Açıklama @if (badgeLabel('description'); as b) { <span [class]="badgeClass('description')">{{ b }}</span> }</span>
                    <textarea formControlName="description" rows="3" placeholder="İçeriğiniz hakkında kısa bilgi verin." (input)="markManual('description')"></textarea></label>
                  <div class="two">
                    <label class="fld"><span>Tahmini Süre (dk) @if (badgeLabel('durationMinutes'); as b) { <span [class]="badgeClass('durationMinutes')">{{ b }}</span> }</span>
                      <input type="number" min="1" max="120" formControlName="durationMinutes" (input)="markManual('durationMinutes')" /></label>
                    <label class="fld"><span>Zorluk @if (badgeLabel('difficulty'); as b) { <span [class]="badgeClass('difficulty')">{{ b }}</span> }</span>
                      <select formControlName="difficulty" (change)="markManual('difficulty')"><option value="Easy">Kolay</option><option value="Medium">Orta</option><option value="Hard">Zor</option></select></label>
                  </div>
                  <label class="fld"><span>Etiketler @if (badgeLabel('tags'); as b) { <span [class]="badgeClass('tags')">{{ b }}</span> }</span>
                    <input #tagInput placeholder="Etiket yazıp Enter'a basın…" (keydown)="onTagKey($event, tagInput)" /></label>
                  @if (tags().length) {
                    <div class="tags">
                      @for (t of tags(); track t) {
                        <span class="tag tg-teal">{{ t }} <button type="button" class="link-btn" [attr.aria-label]="t + ' etiketini kaldır'" (click)="removeTag(t)"><svg daIcon="x"></svg></button></span>
                      }
                    </div>
                  }
                </div></div>
              </section>
            }
          </div>
          <aside class="stack cf-side">
            <section class="card pad tips"><h3><svg daIcon="bulb"></svg><span>{{ typeLabel() }} Hazırlama İpuçları</span></h3>
              <ul>@for (t of tips(); track $index) { <li>{{ t }}</li> }</ul></section>
            <section class="card pad save-box">
              <button class="btn btn-primary btn-lg btn-block" type="submit" [disabled]="phase() !== 'form' || submitting() || form.invalid">
                <svg daIcon="send"></svg>{{ submitting() ? 'Gönderiliyor…' : saveLabel() }}</button>
              @if (phase() === 'form') { <button type="button" class="btn btn-ghost btn-block" (click)="reset()">Vazgeç ve yeniden yükle</button> }
              <p class="hint center">İçerik, editör ekibine kontrol için gönderilir. Onaylandıktan sonra yayımlanır.</p>
            </section>
          </aside>
        </form>
      </div>
    </div>
  `,
})
export class UploadComponent {
  private readonly api = inject(ApiService);
  private readonly curriculum = inject(CurriculumService);
  private readonly chunkedUpload = inject(ChunkedUploadService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly maxZipMb = MAX_ZIP_MB;
  readonly maxHtmlMb = MAX_HTML_MB;
  /** Doğrulamadan geçen örnek paket (samples/ornek-oyun → scripts/build-sample-game.py). */
  readonly sampleZipUrl = 'ornekler/kesir-karsilastirma.zip';

  // Dersler Catalog'tan yüklenir; yüklenene kadar (ve hata halinde) makul bir fallback gösterilir.
  readonly catalogSubjects = signal<string[]>(['Matematik', 'Türkçe', 'Fen Bilimleri', 'Sosyal Bilgiler', 'İngilizce']);
  /** Ders adı → kazanımı olan sınıf seviyeleri (Catalog /subjects). Bilinmeyen dersler süzülmez. */
  private readonly subjectGrades = signal<Record<string, number[]>>({});
  readonly selectedSubjects = signal<string[]>([]);
  readonly selectedGradeLevels = signal<number[]>([]);
  readonly grades = Array.from({ length: 12 }, (_, i) => i + 1);

  readonly phase = signal<'idle' | 'uploading' | 'guardScanning' | 'extracting' | 'form'>('idle');
  readonly selectedType = signal<ContentType>(KEY_TO_TYPE[inject(ActivatedRoute).snapshot.queryParamMap.get('type') ?? ''] ?? 'Game');
  readonly addImages = ADD_IMAGES;
  readonly typeKey = computed(() => TYPE_META[this.selectedType()].key);
  readonly typeLabel = computed(() => TYPE_META[this.selectedType()].label);
  readonly saveLabel = computed(() => SAVE_LABELS[this.selectedType()]);
  readonly tips = computed(() => TIPS[this.selectedType()]);
  readonly dragOver = signal(false);
  readonly extraction = signal<AiExtractResponse | null>(null);
  readonly draftContentId = signal<string | null>(null);
  readonly uploadError = signal<string | null>(null);
  readonly submitError = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly aiFilled = signal<Set<AiField>>(new Set());
  readonly manualEdited = signal<Set<AiField>>(new Set());

  private guardPollSub: Subscription | null = null;

  /** Guard taraması başladığından beri geçen süre (sn) ve Guard'ın bildirdiği son durum. */
  readonly scanElapsedSec = signal(0);
  readonly guardStatus = signal<string | null>(null);
  /** Durum sorgusu geçici bir sunucu hatası aldı; yeniden deneniyor. */
  readonly pollRetrying = signal(false);
  readonly scanElapsedText = computed(() => {
    const s = this.scanElapsedSec();
    return s < 60 ? `${s} sn` : `${Math.floor(s / 60)} dk ${s % 60} sn`;
  });
  readonly scanStatusText = computed(() => {
    if (this.pollRetrying()) return 'Sunucuya geçici olarak ulaşılamıyor, yeniden deneniyor…';
    const status = this.guardStatus();
    if (!status) {
      return this.scanElapsedSec() >= STALLED_SCAN_SEC
        ? 'Dosya henüz tarayıcıya ulaşmadı. Bu durum sürerse yöneticiye bildirin.'
        : 'Dosya tarayıcıya gönderiliyor…';
    }
    if (status === 'pending_scan') return 'Tarama sırası bekleniyor…';
    if (status === 'scanning') return 'Dosya taranıyor. Büyük paketlerde bu birkaç dakika sürebilir.';
    return `Tarama durumu: ${status}`;
  });
  private uploadSub: Subscription | null = null;

  /** Gönderilen / toplam bayt (yükleme sürerken). */
  readonly uploadProgress = signal<{ loaded: number; total: number } | null>(null);
  readonly uploadPercent = computed(() => {
    const p = this.uploadProgress();
    return p && p.total > 0 ? Math.min(100, Math.floor((p.loaded / p.total) * 100)) : 0;
  });
  readonly uploadSizeText = computed(() => {
    const p = this.uploadProgress();
    return p && p.total > 0 ? `${formatMb(p.loaded)} / ${formatMb(p.total)}` : '';
  });

  readonly form = this.fb.group({
    title: ['', Validators.required],
    description: [''],
    durationMinutes: [null as number | null],
    difficulty: ['Medium'],
  });

  readonly tags = signal<string[]>([]);
  readonly gameKinds = GAME_KINDS;
  readonly gameKind = signal('');
  readonly theme = signal('');
  readonly topic = signal('');
  /** Seçili ders ve sınıfların TYMM tema/üniteleri. */
  readonly themes = this.curriculum.themesFor(computed(() => {
    const ready = this.phase() === 'form' && this.selectedType() === 'DigitalContent' && this.selectedGradeLevels().length > 0;
    return { subjects: ready ? this.selectedSubjects() : [], grades: this.selectedGradeLevels() };
  }));
  /** Ders/sınıf değişince listede kalmayan tema seçimi geçersiz olur. */
  readonly currentTheme = computed(() => (this.themes().some((t) => t.name === this.theme()) ? this.theme() : ''));
  readonly topics = computed(() => topicsOf(this.themes(), this.currentTheme()));
  readonly outcomeCodes = signal<string[]>([]);
  readonly outcomeDescriptions = signal<Record<string, string>>({});
  readonly aiOutcomeCodes = signal<Set<string>>(new Set());
  readonly catalogOutcomes = signal<CatalogOutcome[]>([]);
  readonly outcomesLoading = signal(false);
  readonly outcomeCatalogExpanded = signal(false);

  /** Seçili sınıflarda okutulan dersler (+ zaten seçilmiş olanlar); sınıf seçilmediyse tümü. */
  readonly visibleSubjects = computed(() => {
    const grades = this.selectedGradeLevels();
    const selected = this.selectedSubjects();
    // Listede olmayan seçili ders (ör. yapay zekâ önerisi) de görünür, kaldırılabilir.
    const all = [...new Set([...this.catalogSubjects(), ...selected])];
    if (!grades.length) return all;
    const byName = this.subjectGrades();
    return all.filter((name) => {
      const levels = byName[name];
      return selected.includes(name) || !levels?.length || levels.some((g) => grades.includes(g));
    });
  });

  readonly canBrowseOutcomes = computed(() =>
    this.selectedSubjects().length > 0 && this.selectedGradeLevels().length > 0,
  );

  readonly outcomeCatalogTitle = computed(() => {
    if (!this.canBrowseOutcomes()) return 'Katalogdan kazanım seç';
    const subjects = this.selectedSubjects().join(', ');
    const grades = this.selectedGradeLevels().map((g) => `${g}. Sınıf`).join(', ');
    return `${subjects} · ${grades} kazanımları`;
  });

  readonly selectedCatalogCount = computed(() => {
    const codes = new Set(this.outcomeCodes());
    return this.catalogOutcomes().filter((o) => codes.has(o.code)).length;
  });

  readonly confidencePct = computed(() => {
    const c = this.extraction()?.metadata.confidence ?? 0;
    return Math.round(c * 100);
  });

  constructor() {
    // Sayfadan çıkılınca süren yükleme (XHR) ve tarama sorgulaması durdurulur.
    inject(DestroyRef).onDestroy(() => {
      this.uploadSub?.unsubscribe();
      this.stopGuardPolling();
    });
    // Dersleri katalogdan yükle (yalnızca temel dersler); hata halinde fallback liste kalır.
    this.curriculum.subjects$.subscribe({
      next: (subjects) => {
        if (!subjects.length) return;
        this.catalogSubjects.set(subjects.map((s) => s.name));
        this.subjectGrades.set(Object.fromEntries(subjects.map((s) => [s.name, s.grades ?? []])));
      },
    });
  }

  toggleSubject(name: string): void {
    const cur = this.selectedSubjects();
    this.selectedSubjects.set(cur.includes(name) ? cur.filter((x) => x !== name) : [...cur, name]);
    this.onSubjectOrGradeChange();
  }

  toggleGradeLevel(grade: number): void {
    const cur = this.selectedGradeLevels();
    this.selectedGradeLevels.set(cur.includes(grade) ? cur.filter((x) => x !== grade) : [...cur, grade].sort((a, b) => a - b));
    this.onSubjectOrGradeChange();
  }

  private refreshCatalogOutcomes(): void {
    const subjects = this.selectedSubjects();
    const grades = this.selectedGradeLevels();
    if (!subjects.length || !grades.length) {
      this.catalogOutcomes.set([]);
      this.outcomesLoading.set(false);
      return;
    }
    this.outcomesLoading.set(true);
    const pairs = subjects.flatMap((subject) => grades.map((grade) => ({ subject, grade })));
    forkJoin(
      pairs.map((p) => this.api.get<CatalogOutcome[]>('/catalog/outcomes', { subject: p.subject, grade: p.grade, limit: 500 })),
    ).subscribe({
      next: (results) => {
        const map = new Map<string, CatalogOutcome>();
        for (const list of results) for (const o of list ?? []) map.set(o.code, o);
        this.catalogOutcomes.set(Array.from(map.values()));
        this.outcomesLoading.set(false);
      },
      error: () => {
        this.catalogOutcomes.set([]);
        this.outcomesLoading.set(false);
      },
    });
  }

  descOf(code: string): string { return this.outcomeDescriptions()[code] ?? ''; }

  /** Açıklaması bilinmeyen kazanım kodları için Catalog'tan kod→açıklama çözer (AI ön-dolum). */
  private resolveOutcomeDescriptions(): void {
    const missing = this.outcomeCodes().filter((c) => !this.outcomeDescriptions()[c]);
    if (missing.length === 0) return;
    this.api.get<CatalogOutcome[]>('/catalog/outcomes/by-codes', { codes: missing.join(',') }).subscribe({
      next: (list) => {
        const map = { ...this.outcomeDescriptions() };
        for (const o of list ?? []) map[o.code] = o.description;
        this.outcomeDescriptions.set(map);
      },
    });
  }

  onSubjectOrGradeChange(): void {
    this.outcomeCatalogExpanded.set(false);
    this.refreshCatalogOutcomes();
  }

  toggleOutcomeCatalog(): void {
    this.outcomeCatalogExpanded.update((v) => !v);
  }

  isOutcomeSelected(code: string): boolean {
    return this.outcomeCodes().includes(code);
  }

  isAiSuggestedOutcome(code: string): boolean {
    return this.aiOutcomeCodes().has(code);
  }

  toggleOutcome(o: CatalogOutcome): void {
    if (this.isOutcomeSelected(o.code)) {
      this.removeOutcome(o.code);
    } else {
      this.addOutcomeWithDescription(o);
    }
  }

  private addOutcomeWithDescription(o: CatalogOutcome): void {
    if (this.outcomeCodes().includes(o.code)) return;
    this.outcomeCodes.set([...this.outcomeCodes(), o.code]);
    this.outcomeDescriptions.set({ ...this.outcomeDescriptions(), [o.code]: o.description });
    this.markManual('outcomeCodes');
  }

  onFileSelected(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (input.files && input.files.length > 0) this.handleFile(input.files[0]);
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragOver.set(false);
    const f = e.dataTransfer?.files?.[0];
    if (f) this.handleFile(f);
  }

  private handleFile(file: File): void {
    this.uploadError.set(null);
    this.stopGuardPolling();
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
    if (!['.zip', '.html', '.htm'].includes(ext)) {
      this.uploadError.set('Sadece .zip, .html veya .htm yüklenebilir.');
      return;
    }
    const maxMb = ext === '.zip' ? MAX_ZIP_MB : MAX_HTML_MB;
    if (file.size > maxMb * 1024 * 1024) {
      this.uploadError.set(`Dosya ${maxMb} MB sınırını aşıyor.`);
      return;
    }

    this.phase.set('uploading');
    this.uploadProgress.set({ loaded: 0, total: file.size });
    this.uploadSub?.unsubscribe();
    // Parçalı yükleme: Cloudflare'in istek başına 100 MB sınırına ve proxy zaman aşımlarına takılmaz.
    this.uploadSub = this.chunkedUpload.upload(file, this.selectedType()).subscribe({
      next: (event) => {
        if (event.kind === 'progress') {
          this.uploadProgress.set({ loaded: event.loaded, total: event.total || file.size });
          return;
        }
        const uploaded = event.body;
        this.uploadSub = null;
        this.uploadProgress.set(null);
        this.draftContentId.set(uploaded.contentId);
        this.extraction.set({
          bucket: uploaded.bucket,
          key: uploaded.key,
          manifestEntry: uploaded.manifestEntry,
          fileSizeBytes: uploaded.fileSizeBytes,
          sha256: uploaded.sha256,
          metadata: {
            title: null,
            description: null,
            subject: null,
            gradeLevel: null,
            durationMinutes: null,
            difficulty: null,
            outcomeCodes: [],
            tags: [],
            confidence: 0,
            candidateOutcomeCount: 0,
          },
          filesScanned: 0,
        });
        this.phase.set('guardScanning');
        this.startGuardPolling(uploaded.contentId);
      },
      error: (err) => {
        this.uploadSub = null;
        this.uploadProgress.set(null);
        const r = (err as { error?: { error?: string; detail?: string } })?.error;
        this.uploadError.set(r?.error ?? r?.detail ?? 'Dosya yüklenemedi. Lütfen tekrar deneyin.');
        this.phase.set('idle');
      },
    });
  }

  /** Süren yüklemeyi durdurur (abonelik bırakılınca XHR iptal edilir). */
  cancelUpload(): void {
    this.uploadSub?.unsubscribe();
    this.uploadSub = null;
    this.uploadProgress.set(null);
    this.phase.set('idle');
    this.uploadError.set('Yükleme iptal edildi.');
  }

  private startGuardPolling(contentId: string): void {
    this.stopGuardPolling();
    const startedAt = Date.now();
    this.scanElapsedSec.set(0);
    this.guardStatus.set(null);
    this.pollRetrying.set(false);
    let failingSince: number | null = null;
    this.guardPollSub = timer(0, 2000).pipe(
      switchMap(() => this.api.get<ContentProcessingStatusResponse>(`/contents/${contentId}/processing-status`).pipe(
        // Deploy/yeniden başlatma sırasında gelen 502/503/504 veya bağlantı kopması geçicidir:
        // en fazla POLL_RETRY_WINDOW_MS boyunca bu turu atla ve sormaya devam et.
        catchError((err: unknown) => {
          const now = Date.now();
          failingSince ??= now;
          this.scanElapsedSec.set(Math.floor((now - startedAt) / 1000));
          if (isTransientHttpError(err) && now - failingSince < POLL_RETRY_WINDOW_MS) {
            this.pollRetrying.set(true);
            return EMPTY;
          }
          return throwError(() => err);
        }),
      )),
    ).subscribe({
      next: (status) => {
        failingSince = null;
        this.pollRetrying.set(false);
        this.scanElapsedSec.set(Math.floor((Date.now() - startedAt) / 1000));
        this.guardStatus.set(status.guardScanStatus);
        if (status.guardScanStatus && MANUAL_REVIEW_STATUSES.includes(status.guardScanStatus)) {
          // Manuel inceleme kendiliğinden sonuçlanmaz; beklemeyi bırak, kullanıcıya açıkla.
          this.uploadError.set('Dosya güvenlik taramasında manuel incelemeye alındı. Bu adım yönetici onayı gerektirir; içerik taslak olarak kaydedildi.');
          this.phase.set('idle');
          this.stopGuardPolling();
          return;
        }
        if (status.guardRejected) {
          this.uploadError.set('Dosya Guard güvenlik taramasından geçemedi. Lütfen farklı bir bundle yükleyin.');
          this.phase.set('idle');
          this.stopGuardPolling();
          return;
        }
        if (status.canExtractMetadata) {
          this.stopGuardPolling();
          this.runMetadataExtract(contentId);
        }
      },
      error: () => {
        this.pollRetrying.set(false);
        this.uploadError.set('Güvenlik taramasının durumu alınamadı. Lütfen biraz sonra tekrar deneyin.');
        this.phase.set('idle');
        this.stopGuardPolling();
      },
    });
  }

  private runMetadataExtract(contentId: string): void {
    this.phase.set('extracting');
    this.api.post<MetadataExtractResponse>(`/contents/${contentId}/metadata-extract`, {}).subscribe({
      next: (resp) => {
        const base = this.extraction();
        if (!base) return;
        this.extraction.set({
          ...base,
          metadata: resp.metadata,
          filesScanned: resp.filesScanned,
        });
        this.applyExtraction({
          ...base,
          metadata: resp.metadata,
          filesScanned: resp.filesScanned,
        });
      },
      error: (err) => {
        const r = (err as { error?: { error?: string; detail?: string } })?.error;
        this.uploadError.set(r?.error ?? r?.detail ?? 'AI metadata çıkarımı başarısız.');
        this.phase.set('idle');
      },
    });
  }

  private stopGuardPolling(): void {
    this.guardPollSub?.unsubscribe();
    this.guardPollSub = null;
  }

  private applyExtraction(resp: AiExtractResponse): void {
    this.extraction.set(resp);
    const m = resp.metadata;
    const filled = new Set<AiField>();

    this.form.patchValue({
      title: m.title ?? '',
      description: m.description ?? '',
      durationMinutes: m.durationMinutes ?? null,
      difficulty: m.difficulty ?? 'Medium',
    });
    this.selectedSubjects.set(m.subject ? [m.subject] : []);
    this.selectedGradeLevels.set(m.gradeLevel != null ? [m.gradeLevel] : []);
    if (m.title) filled.add('title');
    if (m.description) filled.add('description');
    if (m.subject) filled.add('subjects');
    if (m.gradeLevel != null) filled.add('gradeLevels');
    if (m.durationMinutes) filled.add('durationMinutes');
    if (m.difficulty) filled.add('difficulty');
    this.tags.set([...m.tags]);
    this.outcomeCodes.set([...m.outcomeCodes]);
    this.aiOutcomeCodes.set(new Set(m.outcomeCodes));
    if (m.outcomeCodes.length > 0) this.resolveOutcomeDescriptions();
    if (m.tags.length > 0) filled.add('tags');
    if (m.outcomeCodes.length > 0) filled.add('outcomeCodes');

    this.aiFilled.set(filled);
    this.manualEdited.set(new Set());
    this.refreshCatalogOutcomes();
    this.phase.set('form');
  }

  markManual(field: AiField): void {
    const m = new Set(this.manualEdited());
    m.add(field);
    this.manualEdited.set(m);
  }

  /** Alan rozetleri prototipteki etiket stilinde: AI önerisi (mor) / Manuel (gri). */
  badgeClass(field: AiField): string {
    return this.manualEdited().has(field) ? 'tag tg-gray' : 'tag tg-violet';
  }
  badgeLabel(field: AiField): string {
    if (this.manualEdited().has(field)) return 'Manuel';
    if (this.aiFilled().has(field)) return 'AI Önerisi';
    return '';
  }

  // ---- Tags ----
  /** Enter veya virgül etiketi ekler. */
  onTagKey(e: KeyboardEvent, input: HTMLInputElement): void {
    if (e.key !== 'Enter' && e.key !== ',') return;
    e.preventDefault();
    this.addTagText(input);
  }

  addTagText(input: HTMLInputElement): void {
    const v = (input.value || '').trim().toLocaleLowerCase('tr');
    if (v && !this.tags().includes(v)) {
      this.tags.set([...this.tags(), v]);
      this.markManual('tags');
    }
    input.value = '';
  }
  removeTag(t: string): void {
    this.tags.set(this.tags().filter((x) => x !== t));
    this.markManual('tags');
  }

  // ---- Outcomes ----
  removeOutcome(code: string): void {
    this.outcomeCodes.set(this.outcomeCodes().filter((x) => x !== code));
    this.markManual('outcomeCodes');
  }

  // ---- Submit ----
  onSubmit(): void {
    if (this.form.invalid || !this.extraction() || !this.draftContentId()) return;
    if (this.selectedType() === 'Game' && !this.gameKind()) {
      this.submitError.set('Oyun türünü seçmelisiniz (Eğitimsel veya Strateji).');
      return;
    }
    if (this.selectedSubjects().length === 0) {
      this.submitError.set('En az bir ders seçmelisiniz.');
      return;
    }
    if (this.selectedType() === 'DigitalContent' && this.outcomeCodes().length === 0) {
      this.submitError.set('Dijital içerik için en az bir kazanım seçilmelidir.');
      return;
    }
    if (this.selectedType() === 'DigitalContent' && this.themes().length > 0 && !this.currentTheme()) {
      this.submitError.set('Tema / ünite seçmelisiniz.');
      return;
    }
    const ext = this.extraction()!;
    const v = this.form.value;
    const contentId = this.draftContentId()!;
    this.submitting.set(true);
    this.submitError.set(null);

    const m = ext.metadata;
    const metadataReq: UpdateMetadataRequest = {
      title: v.title!,
      type: this.selectedType(),
      description: v.description || null,
      subjects: this.selectedSubjects(),
      gradeLevels: this.selectedGradeLevels(),
      outcomeCodes: this.outcomeCodes(),
      tags: this.tags(),
      gameKind: this.gameKind(),
      theme: this.currentTheme(),
      topic: this.topics().includes(this.topic()) ? this.topic() : '',
      durationMinutes: v.durationMinutes ?? null,
      difficulty: v.difficulty ?? null,
      aiSuggestion: {
        subject: m.subject,
        gradeLevel: m.gradeLevel,
        durationMinutes: m.durationMinutes,
        difficulty: m.difficulty,
        outcomeCodes: m.outcomeCodes ?? [],
        tags: m.tags ?? [],
        confidence: m.confidence,
      },
    };

    this.api.put(`/contents/${contentId}/metadata`, metadataReq).subscribe({
      next: () => {
        this.api.post(`/contents/${contentId}/submit`, {}).subscribe({
          next: () => {
            this.submitting.set(false);
            this.toast.show('İçeriğiniz kaydedildi ve editör incelemesine gönderildi.', 'success');
            this.router.navigate(['/teacher/contents'], { queryParams: { tab: this.typeKey() } });
          },
          error: (e) => this.handleSubmitError(e),
        });
      },
      error: (e) => this.handleSubmitError(e),
    });
  }

  private handleSubmitError(e: unknown): void {
    const r = (e as { error?: { detail?: string; title?: string; error?: string } })?.error;
    this.submitError.set(r?.detail ?? r?.title ?? r?.error ?? 'Kaydetme başarısız.');
    this.submitting.set(false);
  }

  reset(): void {
    this.stopGuardPolling();
    this.phase.set('idle');
    this.selectedType.set('Game');
    this.extraction.set(null);
    this.draftContentId.set(null);
    this.form.reset({ difficulty: 'Medium' });
    this.selectedSubjects.set([]);
    this.selectedGradeLevels.set([]);
    this.tags.set([]);
    this.gameKind.set('');
    this.theme.set('');
    this.topic.set('');
    this.outcomeCodes.set([]);
    this.outcomeDescriptions.set({});
    this.aiOutcomeCodes.set(new Set());
    this.catalogOutcomes.set([]);
    this.outcomeCatalogExpanded.set(false);
    this.aiFilled.set(new Set());
    this.manualEdited.set(new Set());
    this.uploadError.set(null);
    this.submitError.set(null);
  }
}
