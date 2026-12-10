import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '@core/api/api.service';
import { IconDirective } from '@shared/ui/icon.directive';
import { ToastService } from '@shared/ui/toast.service';
import { SearchResponse } from '@shared/ui/search';

/** İletişim formunun gönderileceği adres (prototipte BESDE sayfasında verilen iletişim adresi). */
export const CONTACT_EMAIL = 'izmirolimpiyat@gmail.com';

/** Prototipteki PublicPages.contact — "Bize Yazın". Sunucu tarafı ileti servisi olmadığından e-posta istemcisinde açılır. */
@Component({
  selector: 'da-contact',
  standalone: true,
  imports: [FormsModule, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container page">
      <div class="contact-grid">
        <section class="card pad contact-info"><h1>Bize Yazın</h1><p>Soru, öneri ve geri bildirimleriniz için formu doldurun; en kısa sürede dönüş yapalım.</p>
          <img src="assets/atolye/iletisim.png" alt="İletişim" class="contact-robot" /></section>
        <form class="card pad form" novalidate (ngSubmit)="send()">
          <p class="form-error" role="alert" [hidden]="!error()">{{ error() }}</p>
          <label class="fld"><span>Ad Soyad <b class="req">*</b></span><input name="name" [(ngModel)]="name" autocomplete="name" required /></label>
          <div class="two">
            <label class="fld"><span>E-posta <b class="req">*</b></span><input name="email" [(ngModel)]="email" type="email" autocomplete="email" required /></label>
            <label class="fld"><span>Telefon</span><input name="phone" [(ngModel)]="phone" type="tel" autocomplete="tel" placeholder="05xx xxx xx xx" /></label>
          </div>
          <label class="fld"><span>Mesaj <b class="req">*</b></span><textarea name="msg" [(ngModel)]="msg" rows="6" maxlength="2000" required></textarea></label>
          <button class="btn btn-primary btn-lg" type="submit"><svg daIcon="send"></svg>Gönder</button>
        </form>
      </div>
    </div>
  `,
})
export class ContactComponent {
  private readonly toast = inject(ToastService);
  readonly error = signal('');
  name = '';
  email = '';
  phone = '';
  msg = '';

  send(): void {
    const name = this.name.trim(), email = this.email.trim(), msg = this.msg.trim();
    if (!name || !msg) { this.error.set('Ad Soyad ve Mesaj alanları zorunludur.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { this.error.set('Geçerli bir e-posta adresi girin.'); return; }
    this.error.set('');
    const body = `${msg}\n\n— ${name}\n${email}${this.phone.trim() ? '\n' + this.phone.trim() : ''}`;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Dijital Atölye — İletişim')}&body=${encodeURIComponent(body)}`;
    this.toast.show('E-posta uygulamanızda mesajınız hazırlandı.', 'success');
  }
}

interface Developer { name: string; count: number; color: string; }
const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#0ea5e9', '#ef4444', '#14b8a6'];

/** Prototipteki PublicPages.developers — içerik üreten eğitimciler (yayımlanmış içeriklerin yazarları). */
@Component({
  selector: 'da-developers',
  standalone: true,
  imports: [RouterLink, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container page">
      <div class="page-banner">
        <div class="pb-text"><h1>Dijital İçerik Geliştiriciler</h1><p>Platformda içerik üreten eğitimcileri takip edin, içeriklerini keşfedin.</p></div>
        <img class="pb-art" src="assets/atolye/banner2.png" alt="" />
      </div>
      <div class="grid grid-4 people">
        @for (u of people(); track u.name) {
          <article class="card person">
            <a class="person-link" [routerLink]="['/discover']" [queryParams]="{ q: u.name }">
              <span class="avatar" [style.width.px]="84" [style.height.px]="84" [style.background]="u.color" [style.font-size.px]="32">{{ initials(u.name) }}</span>
              <h3>{{ u.name }}</h3>
            </a>
            <span class="you">{{ u.count }} içerik</span>
          </article>
        } @empty {
          @if (!loading()) { <div class="empty"><svg daIcon="sparkles"></svg><p>Henüz yayımlanmış içerik bulunmuyor.</p></div> }
        }
      </div>
    </div>
  `,
})
export class DevelopersComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly people = signal<Developer[]>([]);
  readonly loading = signal(true);

  ngOnInit(): void {
    this.api.get<SearchResponse>('/search/contents', { page: 1, pageSize: 50 }).subscribe({
      next: (d) => {
        const counts = new Map<string, number>();
        for (const it of d?.items ?? []) {
          const n = it.authorName?.trim();
          if (n) counts.set(n, (counts.get(n) ?? 0) + 1);
        }
        this.people.set([...counts].sort((a, b) => a[0].localeCompare(b[0], 'tr'))
          .map(([name, count], i) => ({ name, count, color: COLORS[i % COLORS.length] })));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  initials(name: string): string {
    const p = name.split(/\s+/).filter(Boolean);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toLocaleUpperCase('tr');
  }
}
