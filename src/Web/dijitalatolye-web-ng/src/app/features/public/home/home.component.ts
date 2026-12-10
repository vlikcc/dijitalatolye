import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '@core/api/api.service';
import { AuthStore } from '@core/auth/auth.store';
import { CardItem, ContentCardComponent } from '@shared/ui/content-card.component';
import { SearchResponse, toCard } from '@shared/ui/search';

/** Prototipteki PublicPages.home — ana sayfa. */
@Component({
  selector: 'da-home',
  standalone: true,
  imports: [RouterLink, ContentCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <section class="home-hero">
      <div class="home-hero-inner">
        <div class="home-hero-top">
          <div class="home-hero-art">
            <img class="home-fig-img" src="assets/atolye/figurler.png" alt="Dijital Atölye karakterleri, kitaplar, robot ve oyunlar" fetchpriority="high" />
            <img class="home-stars-gif" src="assets/atolye/beyaz-yildizlar.gif" alt="" aria-hidden="true" />
          </div>
          <div class="home-hero-text">
            <div class="home-float-icons" aria-hidden="true">
              <span class="hfi-box hfi-1">
                <svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="6" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8.5 10v4M6.5 12h4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="14.6" cy="11" r="1.35" fill="currentColor"/><circle cx="17" cy="13.2" r="1.35" fill="currentColor"/></svg>
              </span>
              <span class="hfi-box hfi-2">
                <svg viewBox="0 0 24 24"><path d="M3 6a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v12.5a1.5 1.5 0 0 0-1.5-1.5H4.5A1.5 1.5 0 0 1 3 15.5V6zm18 0a2 2 0 0 0-2-2h-5a2 2 0 0 0-2 2v12.5a1.5 1.5 0 0 1 1.5-1.5h6a1.5 1.5 0 0 0 1.5-1.5V6z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/></svg>
              </span>
              <span class="hfi-box hfi-3">
                <svg viewBox="0 0 24 24"><polygon points="7.5 4.8 18.8 12 7.5 19.2 7.5 4.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>
              </span>
              <span class="hfi-box hfi-4">
                <svg viewBox="0 0 24 24"><path d="M14 3.5H7.5A2 2 0 0 0 5.5 5.5v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8.5l-4.5-5z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M13.5 3.5V9h5M9 13.5h6M9 17h4.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </span>
            </div>
            <h1 class="home-title">
              <span class="home-title-dark">Öğrenmenin</span>
              <span class="home-title-line2">
                <span class="home-title-script">En Eğlenceli</span>
                <span class="home-title-hali">Hâli</span>
              </span>
            </h1>
            <p class="home-desc">Dijital Atölye; öğretmenlerin ürettiği interaktif eğitsel oyunları ve dijital içerikleri, sınıf-ders-öğrenme çıktısı bazlı, güvenli sandbox ortamında öğrencilerle buluşturur.</p>
            @if (signedIn()) {
              <a class="home-cta-link" routerLink="/discover">Keşfet, oyna ve öğren!</a>
            } @else {
              <a class="home-cta-link" routerLink="/register">Hesap aç, keşfet, oyna ve öğren!</a>
            }
            <div class="home-stats-wrap">
              <img class="home-stats-img" src="assets/atolye/k-12.png" alt="K-12 Tüm Sınıflar İçin, MEB Öğrenme Çıktısı Eşleşmeli, %100 AI Ön İnceleme, Ücretsiz Erişim" />
            </div>
          </div>
        </div>
        <div class="home-explore">
          <div class="home-explore-head">
            <img class="home-haydi-img" src="assets/atolye/haydi.png" alt="Haydi keşfet!" />
          </div>
          <div class="home-cat-buttons">
            <a class="home-cat-btn" routerLink="/digital" aria-label="Ders İçerikleri"><img src="assets/atolye/ders-b.png" alt="Ders İçerikleri" /></a>
            <a class="home-cat-btn" routerLink="/games" aria-label="Oyunlar"><img src="assets/atolye/oyun-b.png" alt="Oyunlar" /></a>
            <a class="home-cat-btn" routerLink="/ebooks" aria-label="E-Kitaplar"><img src="assets/atolye/e-kitap-b.png" alt="E-Kitaplar" /></a>
          </div>
          <div class="home-cizgi-wrap">
            <img class="home-cizgi-img" src="assets/atolye/cizgi.png" alt="" aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>

    @if (latest().length) {
      <section class="container section home-cards-section">
        <div class="home-yeni-head">
          <h3 class="home-yeni-title">Yeni Eklenenler</h3>
          <span class="home-yeni-line"></span>
        </div>
        <div class="grid grid-5" id="latest">
          @for (c of latest(); track c.id) { <da-content-card [item]="c" /> }
        </div>
      </section>
    }
  `,
})
export class HomeComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly signedIn = inject(AuthStore).isAuthenticated;

  /** Vitrin: en son yayımlanan 5 içerik (tek sıra). */
  readonly latest = signal<CardItem[]>([]);

  ngOnInit(): void {
    this.api.get<SearchResponse>('/search/contents', { page: 1, pageSize: 50 }).subscribe({
      next: (data) => {
        const items = [...(data?.items ?? [])]
          .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
          .slice(0, 5)
          .map(toCard);
        this.latest.set(items);
      },
      error: () => this.latest.set([]),
    });
  }
}
