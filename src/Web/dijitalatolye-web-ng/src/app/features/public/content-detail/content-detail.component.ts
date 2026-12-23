import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '@core/api/api.service';
import { AuthStore } from '@core/auth/auth.store';
import { IconDirective } from '@shared/ui/icon.directive';
import { TypeIconComponent } from '@shared/ui/type-icon.component';
import { CatalogSideComponent } from '@shared/ui/catalog-side.component';
import { CardItem, ContentCardComponent } from '@shared/ui/content-card.component';
import { PlayerComponent } from '@shared/ui/player.component';
import { FavoritesService } from '@shared/ui/favorites.service';
import { ToastService } from '@shared/ui/toast.service';
import { PublicationService } from '@shared/ui/publication.service';
import { SearchDoc, toCard } from '@shared/ui/search';
import { fmtDate, gradeTags, stagesOf, typeMeta } from '@shared/ui/atolye';

interface Comment { id: string; body: string; userId: string; createdAt: string; }

/** Prototipteki CatalogPages.contentView — içerik görüntüleme (bilgi kartı + oynatıcı + benzer içerikler). */
@Component({
  selector: 'da-content-detail',
  standalone: true,
  imports: [FormsModule, RouterLink, IconDirective, TypeIconComponent, CatalogSideComponent, ContentCardComponent, PlayerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    @if (notFound()) {
      <div class="container page"><div class="empty"><svg daIcon="sparkles"></svg><p>İçerik bulunamadı veya henüz yayımlanmadı.</p><a class="btn btn-primary" routerLink="/">Ana sayfaya dön</a></div></div>
    } @else if (content(); as c) {
      <div class="layout layout-catalog layout-view">
        <div class="catalog-top">
          <div class="side-col">
            <da-catalog-side [active]="c.type ?? null" />
            <aside class="card view-info">
              <div class="vi-head">
                <span class="vi-type-badge"><da-type-icon [type]="meta().key" />{{ meta().label }}</span>
                <button type="button" class="fav-btn" [class.on]="fav()" [attr.aria-pressed]="fav()"
                  [attr.aria-label]="fav() ? 'Favorilerden çıkar' : 'Favorilere ekle'" [attr.title]="fav() ? 'Favorilerden çıkar' : 'Favorilere ekle'"
                  (click)="toggleFav()"><svg daIcon="heart"></svg></button>
              </div>
              <h1>{{ c.title }}</h1>
              @if (c.description) { <div class="rich"><p>{{ c.description }}</p></div> }
              <dl class="kv">
                @for (row of info(); track row[0]) { <dt>{{ row[0] }}</dt><dd>{{ row[1] }}</dd> }
                @if (c.publishedAt) { <dt>Yayın tarihi</dt><dd>{{ fmtDate(c.publishedAt) }}</dd> }
              </dl>
              @if (c.outcomeCodes?.length) {
                <div class="tags">
                  @for (code of c.outcomeCodes; track code) {
                    <a class="tag tg-purple" [routerLink]="meta().route" [queryParams]="{ outcome: code }">{{ code }}</a>
                  }
                </div>
              }
              @if (c.authorName) {
                <div class="owner">
                  <a [routerLink]="['/discover']" [queryParams]="{ q: c.authorName }">
                    <span class="avatar" style="width:44px;height:44px;background:#6366f1;font-size:17px">{{ initials(c.authorName) }}</span>
                    <span><small>Hazırlayan</small><b>{{ c.authorName }}</b></span>
                  </a>
                </div>
              }
            </aside>
            @if (canManage()) {
              <aside class="card view-info view-manage">
                <h2>Yayın yönetimi</h2>
                @if (state() === 'Unpublished') {
                  <p class="muted">Bu içerik yayından kaldırıldı; katalogda ve aramada görünmüyor.</p>
                  <button type="button" class="btn btn-primary btn-sm" [disabled]="busy()" (click)="republish()"><svg daIcon="refresh"></svg>Yeniden yayınla</button>
                } @else if (state() === 'Published') {
                  <p class="muted">Yayından kaldırılan içerik katalogdan ve aramadan çıkar, oynatma bağlantısı kapanır.</p>
                  <button type="button" class="btn btn-danger-outline btn-sm" [disabled]="busy()" (click)="unpublish()"><svg daIcon="eye"></svg>Yayından kaldır</button>
                }
                <p class="muted">Silinen içerik geri getirilemez.</p>
                <button type="button" class="btn btn-danger-outline btn-sm" [disabled]="busy()" (click)="remove()"><svg daIcon="trash"></svg>Kalıcı olarak sil</button>
              </aside>
            }
          </div>
          <div class="layout-main">
            <div class="view-grid">
              @if (state() === 'Unpublished') {
                <div class="notice"><svg daIcon="info"></svg> Bu içerik yayından kaldırıldı; oynatıcı kapalı.</div>
              } @else if (c.slug) {
                <section class="card view-main"><da-player [slug]="c.slug" [contentId]="contentId()" [title]="c.title" [type]="c.type" /></section>
              } @else {
                <div class="notice"><svg daIcon="info"></svg> Bu içerik henüz yayında değil; oynatıcı yayımlandıktan sonra açılır.</div>
              }
            </div>
            <section class="card pad comment-box">
              <h2>Yorumlar</h2>
              @if (signedIn()) {
                <form class="form" (ngSubmit)="submitComment()">
                  <label class="fld"><span class="sr-only">Yorumunuz</span>
                    <textarea name="comment" rows="3" maxlength="1000" placeholder="İçerik hakkındaki düşüncelerinizi paylaşın…" [(ngModel)]="newComment"></textarea></label>
                  <div class="actions-bar"><button class="btn btn-primary btn-sm" type="submit" [disabled]="busy() || !newComment.trim()"><svg daIcon="send"></svg>Gönder</button></div>
                </form>
              } @else {
                <p class="muted">Yorum yazmak için <a routerLink="/login" [queryParams]="{ returnUrl: '/contents/' + c.slug }">giriş yapın</a>.</p>
              }
              @for (m of comments(); track m.id) {
                <div class="rr-head"><small class="muted">{{ fmtDate(m.createdAt, true) }}</small></div>
                <p>{{ m.body }}</p>
              } @empty {
                <p class="muted">Henüz yorum yok.</p>
              }
            </section>
          </div>
        </div>
        @if (similar().length) {
          <section class="section">
            <div class="home-yeni-head"><h2 class="home-yeni-title">Benzer İçerikler</h2><span class="home-yeni-line"></span></div>
            <div class="grid grid-5">@for (s of similar(); track s.id) { <da-content-card [item]="s" /> }</div>
          </section>
        }
      </div>
    }
  `,
})
export class ContentDetailComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStore);
  private readonly favorites = inject(FavoritesService);
  private readonly toast = inject(ToastService);
  private readonly publication = inject(PublicationService);

  readonly fmtDate = fmtDate;
  readonly signedIn = this.auth.isAuthenticated;
  readonly content = signal<SearchDoc | null>(null);
  readonly notFound = signal(false);
  readonly comments = signal<Comment[]>([]);
  readonly similar = signal<CardItem[]>([]);
  readonly busy = signal(false);
  /** İçerik durumu: arama dizininden gelenler yayındadır; kimlikle okunanlarda içerik servisinin döndürdüğü durum. */
  readonly state = signal<string>('Published');
  readonly canManage = computed(() => this.auth.isEditor() && !!this.contentId());
  newComment = '';

  readonly meta = computed(() => typeMeta(this.content()?.type));
  readonly contentId = computed(() => { const c = this.content(); return c ? c.contentId ?? c.id : null; });
  readonly fav = computed(() => { const id = this.contentId(); return !!id && this.favorites.ids().has(id); });
  readonly info = computed<Array<[string, string]>>(() => {
    const c = this.content();
    if (!c) return [];
    const rows: Array<[string, string]> = [];
    const stages = stagesOf(c.gradeLevels);
    if (stages.length) rows.push(['Kademe', stages.join(', ')]);
    const grades = gradeTags(c.type, c.gradeLevels);
    if (grades.length) rows.push(['Sınıf', grades.join(', ')]);
    if (c.type === 'DigitalContent' && c.subjects?.length) rows.push(['Ders', c.subjects.join(', ')]);
    if (c.gameKind) rows.push(['Oyun Türü', c.gameKind]);
    if (c.theme) rows.push(['Tema / Ünite', c.theme]);
    if (c.topic) rows.push(['Konu', c.topic]);
    if (c.tags?.length) rows.push(['Etiketler', c.tags.join(', ')]);
    return rows;
  });

  ngOnInit(): void {
    this.favorites.ensureLoaded();
    this.route.paramMap.subscribe((p) => {
      const slug = p.get('slug');
      if (!slug) return;
      this.notFound.set(false);
      this.content.set(null);
      // Kimlikle gelen bağlantılar (ör. bildirimler) içerik servisinden, slug'lar arama dizininden okunur.
      const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
      const path = isGuid ? `/contents/${slug}` : `/search/contents/${encodeURIComponent(slug)}`;
      this.api.get<SearchDoc>(path).subscribe({
        next: (data) => {
          this.content.set(data);
          this.state.set((data as SearchDoc & { state?: string }).state ?? 'Published');
          const id = data.contentId ?? data.id;
          this.loadComments(id);
          this.loadSimilar(id);
        },
        error: () => this.notFound.set(true),
      });
    });
  }

  private loadComments(id: string): void {
    this.api.get<Comment[]>(`/contents/${id}/comments`).subscribe({ next: (data) => this.comments.set(data ?? []) });
  }

  private loadSimilar(id: string): void {
    this.api.get<{ items: SearchDoc[] }>(`/search/more-like-this/${id}`).subscribe({
      next: (data) => this.similar.set((data?.items ?? []).filter((d) => (d.contentId ?? d.id) !== id).slice(0, 5).map(toCard)),
      error: () => this.similar.set([]),
    });
  }

  toggleFav(): void {
    const id = this.contentId();
    if (!id) return;
    if (!this.signedIn()) {
      this.toast.show('Favorilere eklemek için giriş yapın.', 'info');
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.favorites.toggle(id).subscribe({
      next: (on) => this.toast.show(on ? 'Favorilere eklendi.' : 'Favorilerden çıkarıldı.', 'success'),
      error: () => this.toast.show('İşlem şu anda yapılamadı.', 'error'),
    });
  }

  submitComment(): void {
    const id = this.contentId();
    const body = this.newComment.trim();
    if (!id || !body) return;
    this.busy.set(true);
    this.api.post<Comment>(`/contents/${id}/comments`, { body }).subscribe({
      next: (data) => { this.comments.set([data, ...this.comments()]); this.newComment = ''; this.busy.set(false); },
      error: () => { this.busy.set(false); this.toast.show('Yorum gönderilemedi.', 'error'); },
    });
  }

  async unpublish(): Promise<void> {
    const c = this.content(); const id = this.contentId();
    if (!c || !id) return;
    this.busy.set(true);
    if (await this.publication.unpublish(id, c.title)) {
      this.state.set('Unpublished');
      // Slug adresi arama dizininden okunur ve artık açılmaz; sayfa içerik kimliğine geçer.
      this.router.navigate(['/contents', id], { replaceUrl: true });
    }
    this.busy.set(false);
  }

  async republish(): Promise<void> {
    const c = this.content(); const id = this.contentId();
    if (!c || !id) return;
    this.busy.set(true);
    if (await this.publication.republish(id, c.title)) this.state.set('Published');
    this.busy.set(false);
  }

  async remove(): Promise<void> {
    const c = this.content(); const id = this.contentId();
    if (!c || !id) return;
    this.busy.set(true);
    if (await this.publication.remove(id, c.title, this.state())) this.router.navigate(['/discover'], { replaceUrl: true });
    this.busy.set(false);
  }

  initials(name: string): string {
    const p = name.split(/\s+/).filter(Boolean);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toLocaleUpperCase('tr');
  }
}
