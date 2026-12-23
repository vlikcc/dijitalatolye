import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '@core/api/api.service';
import { ContentType } from '@core/api/contracts';
import { AccountSideComponent } from '@layouts/shell/account-side.component';
import { IconDirective } from '@shared/ui/icon.directive';
import { PagerComponent } from '@shared/ui/form-bits.component';
import { fmtDate, stageClass, stagesOf, typeMeta } from '@shared/ui/atolye';
import { DraftCoverService } from '@shared/ui/draft-cover.service';

interface QueueItem {
  id: string; contentId: string; versionId: string; title: string;
  aiScore: number; aiDecision: string; status: string; priority: number; enqueuedAtUtc: string;
}
interface ContentMeta { id: string; type?: ContentType; description?: string | null; subjects?: string[]; gradeLevels?: number[]; }

/** AI ön inceleme kararı → kuyruk durum rozeti. */
const AI_STATES: Record<string, { label: string; cls: string }> = {
  AutoApproveCandidate: { label: 'AI: Uygun Aday', cls: 'st-published' },
  NeedsReview: { label: 'AI: İncelenmeli', cls: 'st-pending' },
  FlaggedForReview: { label: 'AI: İşaretlendi', cls: 'st-revision' },
  AutoReject: { label: 'AI: Riskli', cls: 'st-rejected' },
};

/** Prototipteki EditorPages.panel — Editör Paneli (işlem bekleyen içerik kuyruğu). */
@Component({
  selector: 'da-editor-queue',
  standalone: true,
  imports: [RouterLink, AccountSideComponent, IconDirective, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="layout">
      <div class="side-col"><da-account-side /></div>
      <div class="layout-main">
        <div class="page-banner"><div class="pb-text"><h1>Editör Paneli</h1><p>Eklenen içerikleri değerlendirip yayınlayın. Yayımlanan içerikler bu listeden çıkar ve genel kataloğa eklenir.</p></div>
          <img class="pb-art" src="assets/atolye/banner.png" alt="" /></div>
        <div class="ed-top">
          <div class="tabs ed-tabs"><span class="tab active">Tümü ({{ items().length }})</span></div>
          <a class="btn btn-ghost btn-sm" routerLink="/editor"><svg daIcon="bars"></svg>Özet</a>
          <a class="btn btn-ghost btn-sm" routerLink="/editor/history"><svg daIcon="clipboard"></svg>Geçmiş</a>
          <span class="grow"></span>
          <label class="sort"><span class="sr-only">Durum</span>
            <select (change)="setState($any($event.target).value)">
              <option value="">Tüm durumlar</option>
              @for (s of stateOptions(); track s.key) { <option [value]="s.key" [selected]="state() === s.key">{{ s.label }} ({{ s.count }})</option> }
            </select></label>
          <label class="search-box"><svg daIcon="search"></svg><input type="search" placeholder="Başlık, ders, kategori ara..." aria-label="Kuyrukta ara" (input)="setQuery($any($event.target).value)" /></label>
        </div>
        <div class="card table-card"><div class="table-scroll"><table class="ed-table">
          <thead><tr><th>Kapak</th><th>Başlık</th><th>Kademe</th><th>Ders</th><th>Kategori</th><th>Eklenme Tarihi</th><th>AI Skoru</th><th>Durum</th></tr></thead>
          <tbody>
            @for (r of pageRows(); track r.item.id) {
              <tr tabindex="0" [attr.data-open]="r.item.id" [attr.aria-label]="r.item.title + ' içeriğini değerlendir'" (click)="open(r.item.id)" (keydown.enter)="open(r.item.id)" (keydown.space)="$event.preventDefault(); open(r.item.id)">
                <td><img class="thumb" [src]="r.cover" alt="" (error)="coverFailed(r.item.contentId)" /></td>
                <td><b>{{ r.item.title }}</b>@if (r.desc) { <small class="clamp1">{{ r.desc }}</small> }</td>
                <td>@for (s of r.stages; track s) { <span class="tag {{ stageCls(s) }}">{{ s }}</span> } @empty { <span class="muted">—</span> }</td>
                <td>@if (r.subject) { <span class="tag tg-green">{{ r.subject }}</span> } @else { <span class="muted">—</span> }</td>
                <td>@if (r.known) { <span class="tag tg-blue">{{ r.meta.label }}</span> } @else { <span class="muted">—</span> }</td>
                <td>{{ fmtDate(r.item.enqueuedAtUtc, true) }}</td>
                <td>{{ r.item.aiScore }}</td>
                <td><span class="status {{ r.badge.cls }}"><i></i>{{ r.badge.label }}</span></td>
              </tr>
            } @empty {
              <tr><td colspan="8"><div class="empty"><svg daIcon="sparkles"></svg><p>{{ loading() ? 'Yükleniyor…' : state() ? 'Bu durumda içerik yok.' : 'İşlem bekleyen içerik yok. Harika iş! 🎉' }}</p></div></td></tr>
            }
          </tbody></table></div>
          <div class="table-foot"><span>Toplam {{ rows().length }} içerik</span>
            <da-pager [total]="rows().length" [page]="page()" [per]="per()" (go)="page.set($event)" />
            <label class="sort">Sayfa başına <select (change)="per.set(+$any($event.target).value); page.set(1)"><option>10</option><option>20</option><option>50</option></select></label>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class EditorQueueComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly draftCovers = inject(DraftCoverService);

  readonly fmtDate = fmtDate;
  readonly stageCls = stageClass;
  readonly items = signal<QueueItem[]>([]);
  readonly metas = signal<Record<string, ContentMeta>>({});
  /** Paketteki kapak (içerik id → imzalı URL); yoksa türün varsayılan görseli. */
  readonly covers = signal<Record<string, string>>({});
  readonly loading = signal(true);
  readonly q = signal('');
  readonly state = signal('');
  readonly page = signal(1);
  readonly per = signal(10);
  private timer?: ReturnType<typeof setInterval>;
  private readonly requested = new Set<string>();
  /** İçeriği silinmiş kayıtlar (içerik servisi 404 döndü); sonraki yenilemelerde de gösterilmez. */
  private readonly deleted = new Set<string>();

  /** Kuyruk satırı: içerik servisinden gelen tür/ders/sınıf bilgisiyle zenginleştirilir. */
  readonly rows = computed(() => {
    const q = this.q().toLocaleLowerCase('tr');
    return this.items()
      .map((item) => {
        const m = this.metas()[item.contentId];
        const meta = typeMeta(m?.type);
        const stages = stagesOf(m?.gradeLevels);
        const subject = m?.type === 'DigitalContent' ? (m.subjects ?? []).join(', ') : '';
        const badge = AI_STATES[item.aiDecision] ?? { label: 'İnceleme Bekliyor', cls: 'st-pending' };
        const cover = this.covers()[item.contentId] ?? meta.cover;
        return { item, meta, cover, known: !!m?.type, stages, subject, desc: m?.description ?? '', badge };
      })
      .filter((r) => !this.state() || r.badge.label === this.state())
      .filter((r) => !q || [r.item.title, r.desc, r.meta.label, r.subject, ...r.stages, r.badge.label].join(' ').toLocaleLowerCase('tr').includes(q))
      // En uzun süredir bekleyen en üstte (prototipteki sıralama).
      .sort((a, b) => a.item.enqueuedAtUtc.localeCompare(b.item.enqueuedAtUtc));
  });
  readonly pageRows = computed(() => {
    const per = this.per();
    const p = Math.min(this.page(), Math.max(1, Math.ceil(this.rows().length / per)));
    return this.rows().slice((p - 1) * per, p * per);
  });
  readonly stateOptions = computed(() => {
    const counts = new Map<string, number>();
    for (const it of this.items()) {
      const l = (AI_STATES[it.aiDecision] ?? { label: 'İnceleme Bekliyor' }).label;
      counts.set(l, (counts.get(l) ?? 0) + 1);
    }
    return [...counts].map(([key, count]) => ({ key, label: key, count }));
  });

  ngOnInit(): void {
    this.load();
    this.timer = setInterval(() => this.load(), 5000);
  }
  ngOnDestroy(): void { if (this.timer) clearInterval(this.timer); }

  setQuery(v: string): void { this.q.set(v.trim()); this.page.set(1); }
  setState(v: string): void { this.state.set(v); this.page.set(1); }
  open(id: string): void { this.router.navigate(['/editor/review', id]); }
  coverFailed(contentId: string): void {
    this.covers.update(({ [contentId]: _, ...rest }) => rest);
  }

  private load(): void {
    this.api.get<QueueItem[]>('/review/queue').subscribe({
      next: (data) => { this.items.set((data ?? []).filter((it) => !this.deleted.has(it.contentId))); this.loading.set(false); this.loadMetas(); },
      error: () => this.loading.set(false),
    });
  }

  private loadMetas(): void {
    for (const it of this.items()) {
      if (this.requested.has(it.contentId)) continue;
      this.requested.add(it.contentId);
      this.api.get<ContentMeta>(`/contents/${it.contentId}`).subscribe({
        next: (m) => this.metas.update((all) => ({ ...all, [it.contentId]: m })),
        error: (e: HttpErrorResponse) => {
          if (e.status !== 404) return;
          this.deleted.add(it.contentId);
          this.items.update((all) => all.filter((x) => x.contentId !== it.contentId));
        },
      });
      this.draftCovers.url(it.contentId).subscribe((url) => {
        if (url) this.covers.update((all) => ({ ...all, [it.contentId]: url }));
      });
    }
  }
}
