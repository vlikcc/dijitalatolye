import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthStore } from '@core/auth/auth.store';
import { ContentType } from '@core/api/contracts';
import { IconDirective } from './icon.directive';
import { TypeIconComponent } from './type-icon.component';
import { ToastService } from './toast.service';
import { FavoritesService } from './favorites.service';
import { coverUrl, gradeLabel, stageClass, stageOf, typeMeta } from './atolye';

/** Kartın ihtiyaç duyduğu alanlar (arama sonucu, içerik detayı ve benzerleri ortak). */
export interface CardItem {
  id: string;
  title: string;
  slug?: string | null;
  type?: ContentType | string | null;
  description?: string | null;
  subjects?: string[] | null;
  gradeLevels?: number[] | null;
  /** Kapak görseli var mı; yoksa türün varsayılan kapağı gösterilir. */
  hasCover?: boolean | null;
}

/** Prototipteki UI.contentCard — yayımlanmış içerik kartı (`.ccard`). */
@Component({
  selector: 'da-content-card',
  standalone: true,
  imports: [RouterLink, IconDirective, TypeIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <article class="card ccard">
      <div class="ccard-top">
        <div class="ccard-head">
          <a class="ccard-action-btn" [routerLink]="link()">{{ meta().action }}</a>
          <button type="button" class="fav-btn" [class.on]="fav()" [attr.aria-pressed]="fav()"
            [attr.aria-label]="fav() ? 'Favorilerden çıkar' : 'Favorilere ekle'"
            [attr.title]="fav() ? 'Favorilerden çıkar' : 'Favorilere ekle'" (click)="toggleFav($event)">
            <svg daIcon="heart"></svg>
          </button>
        </div>
        <div class="ccard-frame">
          <div class="ccard-cover">
            <a [routerLink]="link()" tabindex="-1" aria-hidden="true">
              <img [src]="cover()" [alt]="item().title" loading="lazy" (error)="coverFailed.set(true)" />
            </a>
          </div>
        </div>
      </div>
      <div class="ccard-body">
        <h3><a [routerLink]="link()">{{ item().title }}</a></h3>
        <div class="ccard-type-row">
          <span class="ccard-type-badge type-{{ meta().key }}"><da-type-icon [type]="meta().key" /><span>{{ meta().label }}</span></span>
        </div>
        <div class="tags">
          @if (stage(); as s) { <span class="tag {{ stageCls() }}">{{ s }}</span> }
          @if (grade(); as g) { <span class="tag tg-blue">{{ g }}</span> }
          @if (subject(); as s) { <span class="tag tg-teal" [attr.title]="s">{{ s }}</span> }
        </div>
        @if (item().description) { <p class="clamp">{{ item().description }}</p> }
      </div>
    </article>
  `,
})
export class ContentCardComponent {
  readonly item = input.required<CardItem>();

  constructor() { inject(FavoritesService).ensureLoaded(); }

  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  private readonly favorites = inject(FavoritesService);
  readonly fav = computed(() => this.favorites.ids().has(this.item().id));
  readonly meta = computed(() => typeMeta(this.item().type));
  /** Kapak yüklenemezse (silinmiş nesne vb.) türün varsayılan kapağına düşülür. */
  readonly coverFailed = signal(false);
  readonly cover = computed(() => this.item().hasCover && !this.coverFailed() ? coverUrl(this.item().id) : this.meta().cover);
  readonly link = computed(() => ['/contents', this.item().slug || this.item().id]);
  readonly stage = computed(() => stageOf(this.item().gradeLevels));
  readonly stageCls = computed(() => stageClass(this.stage()));
  readonly grade = computed(() => {
    const g = this.item().gradeLevels;
    return g?.length === 1 && g[0] > 0 ? gradeLabel(g[0]) : null;
  });
  readonly subject = computed(() => this.item().subjects?.[0] ?? null);

  toggleFav(e: Event): void {
    e.preventDefault();
    if (!this.auth.isAuthenticated()) {
      this.toast.show('Favorilere eklemek için giriş yapın.', 'info');
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.favorites.toggle(this.item().id).subscribe({
      next: (on) => this.toast.show(on ? 'Favorilere eklendi.' : 'Favorilerden çıkarıldı.', 'success'),
      error: () => this.toast.show('İşlem şu anda yapılamadı.', 'error'),
    });
  }
}
