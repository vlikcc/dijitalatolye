import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { ApiService } from '@core/api/api.service';
import { AuthStore } from '@core/auth/auth.store';
import { AuthSession } from '@core/auth/auth-session.service';
import { IconDirective } from '@shared/ui/icon.directive';
import { ToastService } from '@shared/ui/toast.service';
import { fmtDate } from '@shared/ui/atolye';
import { accountMenu } from './account-menu';

interface NotificationItem { id: string; title: string; body: string; url?: string; isRead: boolean; createdAt: string; }

/** Prototipteki UI.renderHeader — üst çubuk (`.topbar`). */
@Component({
  selector: 'da-topbar',
  standalone: true,
  imports: [RouterLink, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <header id="topbar" class="topbar">
      <div class="topbar-inner">
        <a class="brand" routerLink="/" aria-label="Dijital Atölye ana sayfa"><img src="assets/atolye/logo.png" alt="" /><span>Dijital Atölye</span></a>
        <a class="top-link" [class.active]="route() === '/about'" routerLink="/about" [attr.aria-current]="route() === '/about' ? 'page' : null">Hakkımızda</a>
        <form class="top-search" role="search" (submit)="search($event, q.value)">
          <svg daIcon="search"></svg><input #q type="search" name="q" placeholder="İçerik ara..." aria-label="İçerik ara" [value]="query()" />
        </form>
        <div class="top-actions">
          @if (signedIn()) {
            <div class="dd">
              <button type="button" class="icon-btn bell" [attr.aria-expanded]="open() === 'notif'" aria-haspopup="true"
                [attr.aria-label]="'Bildirimler' + (unread() ? ', ' + unread() + ' okunmamış' : '')" (click)="toggle('notif', $event)">
                <svg daIcon="bell"></svg>
                @if (unread()) { <b class="badge">{{ unread() }}</b> }
              </button>
              @if (open() === 'notif') {
                <div class="dd-menu notif-menu" (keydown.escape)="close()">
                  <div class="nm-head"><b>Bildirimler</b>
                    @if (unread()) { <button type="button" class="link-btn" (click)="markAllRead($event)">Tümünü okundu say</button> }
                  </div>
                  @for (n of notifications().slice(0, 8); track n.id) {
                    <a [href]="n.url || '/notifications'" class="nm-item" [class.unread]="!n.isRead" (click)="openNotification(n, $event)">
                      <span class="nm-dot ev-published"><svg daIcon="bell"></svg></span>
                      <span><b>{{ n.title }}</b>@if (n.body) { — {{ n.body }} }<small>{{ fmtDate(n.createdAt, true) }}</small></span>
                    </a>
                  } @empty {
                    <p class="nm-empty">Henüz bildiriminiz yok.</p>
                  }
                </div>
              }
            </div>
            <div class="dd">
              <button type="button" class="avatar-btn" aria-haspopup="true" [attr.aria-expanded]="open() === 'profile'" aria-label="Profil menüsü" (click)="toggle('profile', $event)">
                <span class="avatar" style="width:40px;height:40px;background:#6366f1;font-size:15px">{{ initials() }}</span>
                <span class="avatar-name">{{ name() }}</span><svg daIcon="chevronDown"></svg>
              </button>
              @if (open() === 'profile') {
                <div class="dd-menu profile-menu" role="menu" (keydown.escape)="close()">
                  <div class="pm-head">
                    <span class="avatar" style="width:36px;height:36px;background:#6366f1;font-size:14px">{{ initials() }}</span>
                    <div><b>{{ fullName() }}</b><small>{{ email() }}</small></div>
                  </div>
                  @for (m of menu(); track m.link) {
                    <a role="menuitem" [routerLink]="m.link" [class]="m.cls ?? ''" (click)="close()"><svg [daIcon]="m.icon"></svg>{{ m.label }}</a>
                  }
                  <hr /><button type="button" role="menuitem" class="pm-logout" (click)="logout()"><svg daIcon="power"></svg>Çıkış Yap</button>
                </div>
              }
            </div>
          } @else {
            <a class="nav-link-giris" routerLink="/login">GİRİŞ</a>
            <a class="btn-top-kayit" routerLink="/register">KAYIT OL</a>
          }
        </div>
      </div>
    </header>
  `,
})
export class TopbarComponent {
  private readonly auth = inject(AuthStore);
  private readonly session = inject(AuthSession);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly fmtDate = fmtDate;
  readonly signedIn = this.auth.isAuthenticated;
  readonly email = computed(() => this.auth.email() ?? '');
  /** Kimlik belirtecinde ad bulunmadığından e-postanın yerel kısmı gösterilir. */
  readonly name = computed(() => {
    const dn = this.displayName()?.trim();
    if (dn) return dn.split(/\s+/)[0];
    const local = this.email().split('@')[0] ?? '';
    return local ? local.charAt(0).toLocaleUpperCase('tr') + local.slice(1) : 'Hesabım';
  });
  readonly fullName = computed(() => this.displayName()?.trim() || this.name());
  readonly initials = computed(() => {
    const p = (this.displayName() ?? '').trim().split(/\s+/).filter(Boolean);
    const s = p.length ? p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '') : this.email().charAt(0) || '?';
    return s.toLocaleUpperCase('tr');
  });

  readonly route = signal(this.path(this.router.url));
  readonly query = signal('');
  readonly open = signal<'notif' | 'profile' | null>(null);
  readonly notifications = signal<NotificationItem[]>([]);
  readonly unread = computed(() => this.notifications().filter((n) => !n.isRead).length);

  readonly menu = computed(() => accountMenu(this.auth).filter((m) => m.link !== '/notifications'));

  /** Profilde kayıtlı görünen ad (yoksa e-postadan türetilir). */
  private readonly displayName = signal<string | null>(null);

  constructor() {
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      this.route.set(this.path(e.urlAfterRedirects));
      this.query.set(this.route() === '/discover' ? this.router.parseUrl(e.urlAfterRedirects).queryParams['q'] ?? '' : '');
      this.open.set(null);
      if (this.signedIn()) {
        this.loadNotifications();
        if (this.displayName() === null) {
          this.displayName.set('');
          this.api.get<{ displayName?: string | null }>('/users/me').subscribe({
            next: (p) => this.displayName.set(p?.displayName ?? ''),
            error: () => undefined,
          });
        }
      } else {
        this.displayName.set(null);
      }
    });
  }

  private path(url: string): string {
    return url.split(/[?#]/)[0] || '/';
  }

  search(e: Event, q: string): void {
    e.preventDefault();
    const v = q.trim();
    this.router.navigate(['/discover'], { queryParams: v ? { q: v } : {} });
  }

  toggle(which: 'notif' | 'profile', e: Event): void {
    e.stopPropagation();
    const next = this.open() === which ? null : which;
    this.open.set(next);
    if (next === 'notif') this.loadNotifications();
  }

  close(): void { this.open.set(null); }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    if (!this.open()) return;
    const t = e.target as HTMLElement | null;
    if (!t?.closest('.dd') || !this.host.nativeElement.contains(t)) this.close();
  }

  private loadNotifications(): void {
    this.api.get<NotificationItem[]>('/notifications').subscribe({
      next: (l) => this.notifications.set(l ?? []),
      error: () => this.notifications.set([]),
    });
  }

  openNotification(n: NotificationItem, e: Event): void {
    e.preventDefault();
    if (!n.isRead) {
      this.api.post(`/notifications/${n.id}/read`, {}).subscribe();
      this.notifications.update((l) => l.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
    }
    this.close();
    const url = n.url || '/notifications';
    if (/^https?:\/\//.test(url)) window.location.href = url;
    else this.router.navigateByUrl(url);
  }

  markAllRead(e: Event): void {
    e.stopPropagation();
    for (const n of this.notifications().filter((x) => !x.isRead)) this.api.post(`/notifications/${n.id}/read`, {}).subscribe();
    this.notifications.update((l) => l.map((x) => ({ ...x, isRead: true })));
  }

  logout(): void {
    this.close();
    this.session.logout();
    this.toast.show('Çıkış yapıldı.', 'success');
    this.router.navigate(['/']);
  }
}
