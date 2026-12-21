import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '@core/api/api.service';
import { AuthStore } from '@core/auth/auth.store';
import { AuthSession } from '@core/auth/auth-session.service';
import { AuthSessionResponse, LoginRequest } from '@core/api/contracts';
import { IconDirective } from '@shared/ui/icon.directive';
import { ToastService } from '@shared/ui/toast.service';
import { externalSignInError, loginError, startExternalSignIn } from '../auth-helpers';

/** Prototipteki PublicPages.login — "Dijital Atölye’ye Hoş Geldiniz!" giriş ekranı. */
@Component({
  selector: 'da-login',
  standalone: true,
  imports: [FormsModule, RouterLink, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
        <section class="reg-hero login-hero">
          <div class="reg-inner login-inner">
            <div class="reg-left login-left">
              <div class="reg-pills">
                <div class="reg-pill">
                  <svg class="reg-pill-ic" viewBox="0 0 42 30" aria-hidden="true">
                    <defs>
                      <linearGradient id="lp-game" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#9333ea"/>
                        <stop offset="60%" stop-color="#6366f1"/>
                        <stop offset="100%" stop-color="#2563eb"/>
                      </linearGradient>
                    </defs>
                    <path fill="url(#lp-game)" d="M11 3C6.3 3 3 7 2 12.6L0.8 20C0.2 23.4 2.7 26.5 6.2 26.5c2.2 0 4.2-1.2 5.4-3.1l2.5-4h12.6l2.5 4c1.2 1.9 3.2 3.1 5.4 3.1 3.5 0 6-3.1 5.4-6.5L38.8 12.6C37.8 7 34.5 3 29.8 3H11z"/>
                    <path fill="#fff" d="M10.6 8.4h2.5v3.2h3.2v2.5h-3.2v3.2h-2.5v-3.2H7.4v-2.5h3.2V8.4z"/>
                    <circle cx="29" cy="9.5" r="1.6" fill="#fff"/>
                    <circle cx="32.4" cy="12.9" r="1.6" fill="#fff"/>
                    <circle cx="25.6" cy="12.9" r="1.6" fill="#fff"/>
                    <circle cx="29" cy="16.3" r="1.6" fill="#fff"/>
                  </svg>
                  <span>Eğitici Oyunlar</span>
                </div>
                <div class="reg-pill">
                  <svg class="reg-pill-ic" viewBox="0 0 32 32" aria-hidden="true">
                    <defs>
                      <linearGradient id="lp-star" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#fde047"/>
                        <stop offset="50%" stop-color="#facc15"/>
                        <stop offset="100%" stop-color="#f59e0b"/>
                      </linearGradient>
                    </defs>
                    <path fill="url(#lp-star)" stroke="#ea580c" stroke-width="0.6" stroke-linejoin="round" d="M16 2.5l4.1 8.3 9.2 1.3-6.6 6.5 1.6 9.1L16 23.4l-8.3 4.3 1.6-9.1-6.6-6.5 9.2-1.3L16 2.5z"/>
                  </svg>
                  <span>Eğlenceli Öğrenme</span>
                </div>
                <div class="reg-pill">
                  <svg class="reg-pill-ic" viewBox="0 0 34 30" aria-hidden="true">
                    <defs>
                      <linearGradient id="lp-bar" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#3b82f6"/>
                        <stop offset="100%" stop-color="#1d4ed8"/>
                      </linearGradient>
                    </defs>
                    <rect x="3" y="17" width="6.5" height="10" rx="1.5" fill="url(#lp-bar)"/>
                    <rect x="13" y="12" width="6.5" height="15" rx="1.5" fill="url(#lp-bar)"/>
                    <rect x="23" y="6" width="6.5" height="21" rx="1.5" fill="url(#lp-bar)"/>
                    <path d="M4 13 L14 8 L25 3" stroke="#60a5fa" stroke-width="2.2" stroke-linecap="round" fill="none"/>
                    <path d="M21 3 H25.5 V7.5" stroke="#60a5fa" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
                  </svg>
                  <span>Gelişim Odaklı İçerikler</span>
                </div>
              </div>
            </div>

            <div class="login-right">
              <div class="reg-welcome login-welcome">
                <h1 class="reg-welcome-title">
                  <span class="reg-welcome-dark">Dijital Atölye’ye</span>
                  <span class="reg-welcome-script-wrap">
                    <span class="reg-welcome-script">Hoş Geldiniz!</span>
                    <svg class="reg-swoosh reg-swoosh-lg" viewBox="0 0 180 24" aria-hidden="true">
                      <path d="M8 14 C 55 6, 120 4, 172 5" stroke="#ffb400" stroke-width="4.5" stroke-linecap="round" fill="none"/>
                      <path d="M28 20 C 75 14, 130 12, 165 12" stroke="#ffb400" stroke-width="3.5" stroke-linecap="round" fill="none"/>
                    </svg>
                  </span>
                </h1>
              </div>

              <div class="reg-card login-card">
              <div class="reg-card-head">
                <span class="reg-head-badge" aria-hidden="true">
                  <svg viewBox="0 0 36 36">
                    <circle cx="18" cy="12" r="5.2" fill="#ffffff"/>
                    <path d="M8.5 27c0-4.8 4.2-8.5 9.5-8.5s9.5 3.7 9.5 8.5v1.5h-19V27z" fill="#ffffff"/>
                  </svg>
                </span>
                <h2>Giriş Yap</h2>
              </div>
              <p class="reg-card-sub">Hesabınıza giriş yaparak oyunlara, e-kitaplara ve<br>ders içeriklerine kaldığınız yerden devam edin!</p>

              <form id="login-form" class="reg-form" novalidate (ngSubmit)="onSubmit(emailInput.value, passwordInput.value)">
                <p class="form-error" role="alert" [hidden]="!error()">{{ error() }}</p>

                <label class="reg-field">
                  <span class="reg-field-ic" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path fill="currentColor" d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4.2l-8 5-8-5V6l8 5 8-5v2.2z"/></svg>
                  </span>
                  <input #emailInput id="email" name="email" type="email" inputmode="email" placeholder="E-posta Adresiniz" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" required [(ngModel)]="email" />
                </label>

                <label class="reg-field">
                  <span class="reg-field-ic" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path fill="currentColor" d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9V6zm3 11c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z"/></svg>
                  </span>
                  <input #passwordInput id="password" name="password" [type]="showPw() ? 'text' : 'password'" placeholder="Şifreniz" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" required [(ngModel)]="password" />
                  <button type="button" class="reg-pw-toggle" [attr.aria-label]="showPw() ? 'Şifreyi gizle' : 'Şifreyi göster'" (click)="showPw.set(!showPw())"><svg [daIcon]="showPw() ? 'eye' : 'eyeOff'"></svg></button>
                </label>

                <div class="login-meta-row">
                  <span></span>
                  <a class="login-forgot-link" routerLink="/forgot-password">Şifremi Unuttum?</a>
                </div>

                <button class="reg-submit-btn" type="submit" [disabled]="loading()">
                  <svg class="reg-submit-ic" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>
                  </svg>
                  <span>{{ loading() ? 'Giriş yapılıyor…' : 'Giriş Yap' }}</span>
                </button>
              </form>

              <div class="reg-divider"><span>veya</span></div>

              <div class="reg-social-row">
                <button type="button" class="reg-social-btn" (click)="google()">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"/>
                    <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"/>
                    <path fill="#FBBC05" d="M5.3 14.8c-.2-.8-.4-1.6-.4-2.5s.2-1.7.4-2.5L1.6 7C.6 9 0 11.2 0 13.5s.6 4.5 1.6 6.5l3.7-2.9z" transform="translate(0 -1.2)"/>
                    <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.7-2.9c-1 .7-2.2 1.1-3.6 1.1-3.1 0-5.8-2.1-6.7-5l-3.7 2.9C3.5 20.4 7.4 23 12 23z"/>
                  </svg>
                  <span>Google ile Giriş Yap</span>
                </button>
                <button type="button" class="reg-social-btn" (click)="microsoft()">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="2" y="2" width="9.2" height="9.2" fill="#F25022"/>
                    <rect x="12.8" y="2" width="9.2" height="9.2" fill="#7FBA00"/>
                    <rect x="2" y="12.8" width="9.2" height="9.2" fill="#00A4EF"/>
                    <rect x="12.8" y="12.8" width="9.2" height="9.2" fill="#FFB900"/>
                  </svg>
                  <span>Microsoft ile Giriş Yap</span>
                </button>
              </div>

              <p class="reg-bottom-login">Hesabınız yok mu? <a routerLink="/register">Kayıt Ol</a></p>
            </div>
            </div>
          </div>
        </section>
  `,
})
export class LoginComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly session = inject(AuthSession);

  email = '';
  password = '';
  readonly showPw = signal(false);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    const qp = this.route.snapshot.queryParamMap;
    if (qp.get('registered')) {
      this.toast.show('Hesabınız oluşturuldu. E-posta adresiniz ve şifrenizle giriş yapabilirsiniz.', 'success');
    }
    const external = qp.get('external');
    if (external === 'success') {
      this.completeExternal();
    } else if (external) {
      this.error.set(externalSignInError(external, qp.get('provider'), qp.get('reason')));
    }
  }

  /** Google/Microsoft dönüşü: sunucu refresh çerezini yazdı; access token alınıp kullanıcı içeri alınır. */
  private completeExternal(): void {
    this.loading.set(true);
    this.session.refresh().subscribe((token) => {
      this.loading.set(false);
      if (!token) {
        this.error.set(externalSignInError('error', this.route.snapshot.queryParamMap.get('provider'), null));
        return;
      }
      this.toast.show('Hoş geldiniz!', 'success');
      this.navigateAfterLogin();
    });
  }

  /**
   * Alanların ekranda görünen değerleri esas alınır: parola yöneticileri ve mobil otomatik doldurma alanı
   * 'input' olayı göndermeden doldurabilir; o durumda ngModel eski değerde kalır ve ekranda doğru görünen
   * bilgi yerine eskisi gönderilir.
   */
  onSubmit(emailValue = this.email, passwordValue = this.password): void {
    this.email = emailValue.trim();
    this.password = passwordValue;
    if (!this.email || !this.password) { this.error.set('E-posta ve şifre alanlarını doldurun.'); return; }
    this.loading.set(true);
    this.error.set(null);
    const body: LoginRequest = { email: this.email, password: this.password };
    this.api.post<AuthSessionResponse>('/auth/login', body).subscribe({
      next: (data) => {
        this.auth.setSession(data.accessToken, data.roles, this.email);
        this.toast.show('Hoş geldiniz!', 'success');
        this.navigateAfterLogin();
      },
      error: (err) => {
        this.error.set(loginError(err));
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
  }

  private navigateAfterLogin(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    const roles = this.auth.roles();
    if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//')) this.router.navigateByUrl(returnUrl);
    else if (roles.some((r) => ['Admin', 'SuperAdmin'].includes(r))) this.router.navigate(['/admin']);
    else if (roles.includes('Editor')) this.router.navigate(['/editor/queue']);
    else if (roles.includes('Student')) this.router.navigate(['/']);
    else this.router.navigate(['/teacher/contents/new']);
  }

  google(): void { startExternalSignIn('google'); }

  microsoft(): void { startExternalSignIn('microsoft'); }
}
