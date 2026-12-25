import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '@core/api/api.service';
import { ContentType, formatContentSubjects } from '@core/api/contracts';
import { AccountSideComponent } from '@layouts/shell/account-side.component';
import { IconDirective } from '@shared/ui/icon.directive';
import { ConfirmService } from '@shared/ui/confirm.service';
import { PublicationService } from '@shared/ui/publication.service';
import { ToastService } from '@shared/ui/toast.service';
import { gradeTags, stagesOf, typeMeta } from '@shared/ui/atolye';
import { DraftCoverService } from '@shared/ui/draft-cover.service';
import { CRITERIA } from './criteria';

interface LlmRow { label: string; value: string | null; depth: number; header: boolean; }

/** LLM ham JSON anahtarları → Türkçe etiketler (okunabilir liste için). */
const LLM_LABELS: Record<string, string> = {
  score: 'Puan', summary: 'Özet', rubric: 'Değerlendirme Kriterleri',
  pedagogicalFit: 'Pedagojik Uygunluk', languageQuality: 'Dil Kalitesi',
  safety: 'Güvenlik', accessibility: 'Erişilebilirlik', interactionQuality: 'Etkileşim Kalitesi',
  functionality: 'Çalışma ve Kurgu', instructions: 'Nasıl Oynanır / Yönerge',
  opens: 'Açılıyor mu', devices: 'Cihazlarda Görüntülenme', startPage: 'Giriş Sayfası', fullscreen: 'Tam Ekran',
  sensitivity: 'Toplumsal Hassasiyetler', standalone: 'Harici Bağımlılık',
  rationale: 'Gerekçe', outcomeAlignment: 'Kazanım Uyumu',
  flags: 'Kritik Bulgular', warnings: 'Uyarılar', suggestedRevisions: 'Revizyon Önerileri',
};
const SCALAR_LABELS: Record<string, string> = { low: 'Düşük', medium: 'Orta', high: 'Yüksek' };

interface ReviewItem { id: string; contentId: string; versionId: string; title: string; aiScore: number; aiDecision: string; aiReportId: string; }
interface ModerationReport {
  id: string; score: number; decision: string;
  criticalFlags: string[]; warnings: string[]; externalUrls: string[];
  suggestedCsp: string; llmRawJson: string;
}

interface ContentMeta {
  id: string; type?: ContentType; subjects?: string[]; gradeLevels?: number[]; difficulty?: string | null;
  outcomeCodes: string[]; tags: string[]; aiSuggestionJson?: string | null;
  gameKind?: string | null; theme?: string | null; topic?: string | null;
  source?: 'Upload' | 'AiStudio'; generatedByModel?: string | null;
}

interface AiSuggestion {
  subject?: string | null; gradeLevel?: number | null; durationMinutes?: number | null;
  difficulty?: string | null; outcomeCodes: string[]; tags: string[]; confidence: number;
  gradeLevels?: number[] | null; gameKind?: string | null; theme?: string | null; topic?: string | null;
}

/** Content servisi öneriyi PascalCase anahtarlarla saklar ("OutcomeCodes"); anahtarlar camelCase'e çevrilir. */
function parseSuggestion(json: string): AiSuggestion {
  const raw = JSON.parse(json) as Record<string, unknown>;
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k[0].toLowerCase() + k.slice(1), v])) as unknown as AiSuggestion;
}

type Decision = 'Approved' | 'Rejected' | 'RevisionRequested';

/** Prototipteki EditorPages.review — değerlendirme: geniş önizleme + bilgi, kriterler + karar. */
@Component({
  selector: 'da-editor-review',
  standalone: true,
  imports: [FormsModule, RouterLink, AccountSideComponent, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="layout">
      <div class="side-col"><da-account-side /></div>
      <div class="layout-main">
        <a class="back-link" routerLink="/editor/queue"><svg daIcon="arrowLeft"></svg>Editör Paneli</a>
        @if (!item()) {
          <div class="card pad"><div class="empty"><svg daIcon="sparkles"></svg><p>Yükleniyor…</p></div></div>
        } @else {
          <section class="card review-page">
            <div class="modal-head">
              <span class="rv-ic"><svg [daIcon]="meta().icon"></svg></span>
              <div><h2>{{ item()!.title }}</h2><small>{{ meta().label }} · AI skoru {{ item()!.aiScore }}</small></div>
            </div>
            <div class="rv-grid">
              <div class="rv-preview">
                @if (playUrl()) {
                  <div class="player">
                    <!-- Önizleme sandbox içinde; allow-same-origin YOK (güvenilmeyen öğretmen paketi). -->
                    <iframe class="player-frame" [src]="playUrl()" sandbox="allow-scripts" allow="fullscreen" referrerpolicy="no-referrer" [title]="item()!.title + ' önizleme'"></iframe>
                  </div>
                } @else if (playError()) {
                  <div class="notice"><svg daIcon="alert"></svg> {{ playError() }}</div>
                } @else {
                  <div class="notice"><svg daIcon="info"></svg> Önizleme hazırlanıyor…</div>
                }

                <div class="rv-info card"><img [src]="draftCover() ?? meta().cover" alt="Kapak" (error)="draftCover.set(null)" />
                  <div><h3>{{ item()!.title }}</h3>
                    @if (content()?.source === 'AiStudio') { <span class="tag tg-violet">AI Oyun Stüdyosu ile üretildi{{ content()!.generatedByModel ? ' · ' + content()!.generatedByModel : '' }}</span> }
                    <dl class="kv small">
                      <dt>Kademe</dt><dd>{{ stagesOf(content()?.gradeLevels).join(', ') || '—' }}</dd>
                      @if (gradeTags(content()?.type, content()?.gradeLevels); as g) { @if (g.length) { <dt>Sınıf</dt><dd>{{ g.join(', ') }}</dd> } }
                      @if (content()?.subjects?.length) { <dt>Ders</dt><dd>{{ formatContentSubjects(content()?.subjects) }}</dd> }
                      @if (content()?.gameKind) { <dt>Oyun Türü</dt><dd>{{ content()!.gameKind }}</dd> }
                      @if (content()?.theme) { <dt>Tema / Ünite</dt><dd>{{ content()!.theme }}</dd> }
                      @if (content()?.topic) { <dt>Konu</dt><dd>{{ content()!.topic }}</dd> }
                      @if (isLesson() || content()?.outcomeCodes?.length) { <dt>Kazanımlar</dt><dd>{{ content()?.outcomeCodes?.join(', ') || '—' }}</dd> }
                    </dl>
                  </div>
                </div>

                <section class="card pad">
                  <h3 class="h-sm">AI Raporu</h3>
                  @if (report(); as r) {
                    <p class="small"><b>Skor:</b> {{ r.score }} · <b>Karar:</b> {{ r.decision }}</p>
                    @if (r.criticalFlags.length > 0) {
                      <div class="rv-reports"><h3 class="h-sm"><svg daIcon="flag"></svg>Kritik Bulgular</h3><ul>@for (f of r.criticalFlags; track f) { <li><p>{{ f }}</p></li> }</ul></div>
                    }
                    @if (r.warnings.length > 0) {
                      <div class="notice"><svg daIcon="alert"></svg><div><b>Uyarılar</b><ul>@for (f of r.warnings; track f) { <li>{{ f }}</li> }</ul></div></div>
                    }
                    @if (llmRows().length > 0) {
                      <details class="rv-history"><summary>AI değerlendirme detayı</summary>
                        <ul class="llm-rows">
                          @for (row of llmRows(); track $index) {
                            <li [style.padding-left.px]="row.depth * 14">
                              @if (row.header) { <b>{{ row.label }}</b> }
                              @else if (row.label) { <span class="muted">{{ row.label }}:</span> {{ row.value }} }
                              @else { • {{ row.value }} }
                            </li>
                          }
                        </ul>
                      </details>
                    }
                    @if (llmParseFailed()) { <details class="rv-history"><summary>LLM ham yanıt</summary><pre class="llm-raw">{{ r.llmRawJson }}</pre></details> }
                  } @else {
                    <p class="muted small">Rapor yükleniyor…</p>
                  }
                </section>

                <section class="card pad">
                  <h3 class="h-sm">AI Meta Veri Önerisi @if (ai()) { <small>güven %{{ aiConfidencePct() }}</small> }</h3>
                  @if (!content()) { <p class="muted small">Yükleniyor…</p> }
                  @else if (!ai()) { <p class="muted small">Bu içerik için AI önerisi kaydedilmemiş.</p> }
                  @else {
                    <dl class="kv small">
                      @for (r of aiRows(); track r[0]) { <dt>{{ r[0] }}</dt><dd><b>{{ r[1] || '—' }}</b> (AI: {{ r[2] || '—' }})</dd> }
                    </dl>
                    @if (isLesson()) {
                    <div class="two">
                      <div><p class="sel-label">Kazanımlar — öğretmen</p><div class="tags">@for (c of content()!.outcomeCodes; track c) { <span class="tag tg-gray">{{ c }}</span> } @empty { <span class="muted">—</span> }</div></div>
                      <div><p class="sel-label">Kazanımlar — AI</p><div class="tags">@for (c of ai()!.outcomeCodes; track c) { <span class="tag" [class.tg-green]="content()!.outcomeCodes.includes(c)" [class.tg-amber]="!content()!.outcomeCodes.includes(c)">{{ c }}</span> } @empty { <span class="muted">—</span> }</div></div>
                    </div>
                    @if (outcomesDiffer()) { <button type="button" class="btn btn-soft btn-sm" [disabled]="busy()" (click)="applyOutcomes()">Kazanımları uygula</button> }
                    }
                  }
                </section>
              </div>

              <div class="rv-side">
                <h3 class="h-sm">Değerlendirme Kriterleri <small>({{ meta().label }} için {{ criteria().length }} kriter)</small></h3>
                <div class="legend"><span><svg daIcon="check"></svg>Uygun</span><span><svg daIcon="x"></svg>Uygun Değil</span></div>
                <ol class="crit">
                  @for (k of criteria(); track k.key; let i = $index) {
                    <li><span class="cn">{{ i + 1 }}</span><span class="cq">{{ k.q }}</span>
                      <div class="tri" role="radiogroup" [attr.aria-label]="k.q">
                        <button type="button" data-v="pass" role="radio" title="Uygun" aria-label="Uygun" [class.on]="crit()[k.key] === 'pass'" [attr.aria-checked]="crit()[k.key] === 'pass'" (click)="mark(k.key, 'pass')"><svg daIcon="check"></svg></button>
                        <button type="button" data-v="fail" role="radio" title="Uygun Değil" aria-label="Uygun Değil" [class.on]="crit()[k.key] === 'fail'" [attr.aria-checked]="crit()[k.key] === 'fail'" (click)="mark(k.key, 'fail')"><svg daIcon="x"></svg></button>
                      </div>
                    </li>
                  }
                </ol>
                <label class="fld"><span class="h-sm">Editör Notu</span>
                  <textarea id="rv-comment" rows="3" maxlength="1000" placeholder="İçerik hakkındaki notlarınızı buraya yazın..." [(ngModel)]="comment"></textarea></label>
                <p class="form-error" role="alert" [hidden]="!error()">{{ error() }}</p>
                <div class="rv-actions">
                  <button type="button" class="btn btn-warn-outline" [disabled]="busy()" (click)="decide('RevisionRequested')"><svg daIcon="refresh"></svg>Düzeltme İste</button>
                  <button type="button" class="btn btn-success" [disabled]="busy()" (click)="decide('Approved')"><svg daIcon="check"></svg>Yayınla</button>
                </div>
                <button type="button" class="btn btn-danger-outline btn-block" [disabled]="busy()" (click)="decide('Rejected')"><svg daIcon="x"></svg>Reddet</button>
                <button type="button" class="btn btn-ghost btn-block" [disabled]="busy()" (click)="remove()"><svg daIcon="trash"></svg>Kalıcı olarak sil</button>
              </div>
            </div>
          </section>
        }
      </div>
    </div>
  `,
})
export class EditorReviewComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly publication = inject(PublicationService);
  private readonly draftCovers = inject(DraftCoverService);

  readonly formatContentSubjects = formatContentSubjects;

  readonly item = signal<ReviewItem | null>(null);
  readonly report = signal<ModerationReport | null>(null);
  readonly content = signal<ContentMeta | null>(null);
  readonly ai = signal<AiSuggestion | null>(null);
  readonly isLesson = computed(() => this.content()?.type === 'DigitalContent');
  readonly stagesOf = stagesOf;
  readonly gradeTags = gradeTags;
  readonly playUrl = signal<SafeResourceUrl | null>(null);
  readonly playError = signal<string | null>(null);
  readonly busy = signal(false);
  comment = '';
  readonly error = signal('');

  readonly meta = computed(() => typeMeta(this.content()?.type));
  /** Paketteki kapak (imzalı URL); yoksa türün varsayılan görseli. */
  readonly draftCover = signal<string | null>(null);
  readonly criteria = computed(() => CRITERIA[this.content()?.type ?? 'Game'] ?? []);
  /** Kriter durumları: pass / fail (işaretsizse yok). */
  readonly crit = signal<Record<string, 'pass' | 'fail'>>({});

  mark(key: string, v: 'pass' | 'fail'): void {
    this.crit.update((s) => {
      const n = { ...s };
      if (n[key] === v) delete n[key]; else n[key] = v;
      return n;
    });
  }

  /** LLM ham JSON'ı okunabilir, girintili satırlara dönüştürür. */
  readonly llmRows = computed<LlmRow[]>(() => {
    const raw = this.report()?.llmRawJson;
    if (!raw) return [];
    try {
      const obj = JSON.parse(raw) as unknown;
      if (obj === null || typeof obj !== 'object') return [];
      const rows: LlmRow[] = [];
      this.flattenLlm(obj, 0, rows);
      return rows;
    } catch { return []; }
  });

  readonly llmParseFailed = computed(() => {
    const raw = this.report()?.llmRawJson;
    if (!raw) return false;
    try { JSON.parse(raw); return false; } catch { return true; }
  });

  private prettifyKey(k: string): string {
    return LLM_LABELS[k] ?? k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).trim();
  }

  private formatScalar(v: unknown): string {
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v === 'boolean') return v ? 'Evet' : 'Hayır';
    const s = String(v);
    return SCALAR_LABELS[s] ?? s;
  }

  private flattenLlm(value: unknown, depth: number, rows: LlmRow[]): void {
    if (value === null || typeof value !== 'object') return;
    const isArray = Array.isArray(value);
    const entries: Array<readonly [string, unknown]> = isArray
      ? (value as unknown[]).map((v, i) => [String(i), v] as const)
      : Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) { rows.push({ label: '', value: '—', depth, header: false }); return; }
    for (const [k, v] of entries) {
      const label = isArray ? '' : this.prettifyKey(k);
      if (v !== null && typeof v === 'object') {
        rows.push({ label: label || '•', value: null, depth, header: true });
        this.flattenLlm(v, depth + 1, rows);
      } else {
        rows.push({ label, value: this.formatScalar(v), depth, header: false });
      }
    }
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.api.get<ReviewItem>(`/review/${id}`).subscribe({
      next: (data) => {
        this.item.set(data);
        if (data.aiReportId) {
          this.api.get<ModerationReport>(`/moderation/reports/${data.aiReportId}`).subscribe({
            next: (r) => this.report.set(r),
          });
        }
        if (data.contentId) {
          this.loadContent(data.contentId);
          this.loadPreview(data.contentId);
          this.draftCovers.url(data.contentId).subscribe((url) => this.draftCover.set(url));
        }
      },
    });
  }

  /** Editör inceleme önizlemesi: yayınlanmamış bundle'ı oynanabilir public URL olarak alır. */
  private loadPreview(contentId: string): void {
    this.playError.set(null);
    this.api.get<{ url: string }>(`/contents/${contentId}/preview-url`).subscribe({
      next: (r) => {
        if (!r?.url) { this.playError.set('Önizleme adresi alınamadı.'); return; }
        this.playUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(r.url));
      },
      error: (e) => {
        const msg = (e as { error?: { error?: string; detail?: string } })?.error;
        this.playError.set(msg?.error ?? msg?.detail ?? 'Oyun paketi açılamadı.');
      },
    });
  }

  private loadContent(contentId: string): void {
    this.api.get<ContentMeta>(`/contents/${contentId}`).subscribe({
      next: (c) => {
        this.content.set(c);
        if (c?.aiSuggestionJson) {
          try { this.ai.set(parseSuggestion(c.aiSuggestionJson)); }
          catch { this.ai.set(null); }
        } else {
          this.ai.set(null);
        }
      },
    });
  }

  /** Yalnızca türün kendi alanları: [alan, öğretmenin seçimi, AI önerisi]. */
  readonly aiRows = computed<Array<[string, string, string]>>(() => {
    const c = this.content();
    const a = this.ai();
    if (!c || !a) return [];
    const grades = a.gradeLevels ?? (a.gradeLevel != null ? [a.gradeLevel] : []);
    if (!this.isLesson()) {
      const rows: Array<[string, string, string]> = [['Kademe', stagesOf(c.gradeLevels).join(', '), stagesOf(grades).join(', ')]];
      if (c.type === 'Game') rows.push(['Oyun Türü', c.gameKind ?? '', a.gameKind ?? '']);
      return rows;
    }
    return [
      ['Sınıf', gradeTags(c.type, c.gradeLevels).join(', '), gradeTags(c.type, grades).join(', ')],
      ['Ders', (c.subjects ?? []).join(', '), a.subject ?? ''],
      ['Tema / Ünite', c.theme ?? '', a.theme ?? ''],
      ['Konu', c.topic ?? '', a.topic ?? ''],
    ];
  });

  aiConfidencePct(): number { return Math.round((this.ai()?.confidence ?? 0) * 100); }

  outcomesDiffer(): boolean {
    const cur = this.content()?.outcomeCodes ?? [];
    const sug = this.ai()?.outcomeCodes ?? [];
    return sug.length > 0 && (cur.length !== sug.length || sug.some((c) => !cur.includes(c)));
  }

  applyOutcomes(): void { this.applyEditorMetadata({ outcomeCodes: this.ai()?.outcomeCodes ?? [] }); }

  private applyEditorMetadata(patch: Record<string, unknown>): void {
    const contentId = this.content()?.id;
    if (!contentId) return;
    this.busy.set(true);
    this.api.put(`/contents/${contentId}/editor-metadata`, patch).subscribe({
      next: () => { this.busy.set(false); this.loadContent(contentId); },
      error: () => this.busy.set(false),
    });
  }

  /** Karar vermeden içeriği kalıcı olarak siler; inceleme kaydı da kuyruktan çıkar. */
  async remove(): Promise<void> {
    const it = this.item();
    if (!it) return;
    this.busy.set(true);
    if (await this.publication.remove(it.contentId, it.title, 'EditorReviewing')) this.router.navigate(['/editor/queue']);
    this.busy.set(false);
  }

  /**
   * Prototipteki karar kuralları: düzeltme/ret için en az bir "Uygun Değil" kriteri veya açıklama gerekir;
   * uygun olmayan kriterler öğretmene giden editör notuna madde madde eklenir.
   */
  async decide(decision: Decision): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    const fails = this.criteria().filter((k) => this.crit()[k.key] === 'fail');
    const note = this.comment.trim();
    if (decision !== 'Approved' && !fails.length && !note) {
      this.error.set('Gerekçe gerekli: en az bir kriteri “Uygun Değil” olarak işaretleyin veya açıklama yazın.');
      return;
    }
    if (decision === 'Approved' && fails.length) {
      const ok = await this.confirm.ask({ title: 'Yine de yayınla?', text: `${fails.length} kriter “Uygun Değil” olarak işaretli. İçeriği yine de yayınlamak istiyor musunuz?`, okText: 'Yayınla' });
      if (!ok) return;
    }
    this.error.set('');
    const comment = fails.length
      ? `Düzeltilmesi gereken noktalar:\n${fails.map((k) => '- ' + k.neg).join('\n')}${note ? '\n\n' + note : ''}`
      : note;
    this.busy.set(true);
    this.api.post(`/review/${id}/decision`, { decision, comment }).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.show({ Approved: 'İçerik onaylandı ve yayına alınıyor.', RevisionRequested: 'Düzeltme isteği gönderildi.', Rejected: 'İçerik reddedildi.' }[decision], 'success');
        this.router.navigate(['/editor/queue']);
      },
      error: () => { this.busy.set(false); this.error.set('Karar kaydedilemedi. Lütfen tekrar deneyin.'); },
    });
  }
}
