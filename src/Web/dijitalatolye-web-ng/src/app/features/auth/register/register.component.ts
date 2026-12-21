import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '@core/api/api.service';
import { IconDirective } from '@shared/ui/icon.directive';
import { LegalModalComponent } from '@features/public/legal/legal-modal.component';
import { LegalKey } from '@features/public/legal/legal-docs';
import { extractApiError, startExternalSignIn } from '../auth-helpers';

/** Prototipteki PublicPages.register — kayıt ekranı. */
@Component({
  selector: 'da-register',
  standalone: true,
  imports: [FormsModule, RouterLink, IconDirective, LegalModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
        <section class="reg-hero">
          <div class="reg-inner">
            <div class="reg-left">
              <div class="reg-welcome">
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
                <p class="reg-welcome-sub">
                  Eğlenerek öğren,<br>dijital dünyada keşfet!
                  <svg class="reg-swoosh reg-swoosh-sm" viewBox="0 0 130 14" aria-hidden="true">
                    <path d="M6 10 C 45 4, 90 3, 124 6" stroke="#ffb400" stroke-width="3.5" stroke-linecap="round" fill="none"/>
                  </svg>
                </p>
              </div>
            </div>

            <div class="reg-card">
              <div class="reg-card-head">
                <span class="reg-head-badge" aria-hidden="true">
                  <svg viewBox="0 0 36 36">
                    <circle cx="16" cy="12" r="5" fill="#ffffff"/>
                    <path d="M7.5 26c0-4.4 3.8-8 8.5-8s8.5 3.6 8.5 8v1.5H7.5V26z" fill="#ffffff"/>
                    <path d="M26 17v6M23 20h6" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
                  </svg>
                </span>
                <h2>Kayıt Ol</h2>
              </div>
              <p class="reg-card-sub">Hemen kayıt olarak dijital oyun dünyasına katılın,<br>eğitim dolu maceraya başlayın!</p>

              <form id="reg-form" class="reg-form" novalidate (ngSubmit)="onSubmit(emailInput.value, passwordInput.value, password2Input.value)">
                <p class="form-error" role="alert" [hidden]="!error()">{{ error() }}</p>

                <label class="reg-field">
                  <span class="reg-field-ic" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4.5 20c0-3.8 3.4-6.8 7.5-6.8s7.5 3 7.5 6.8v1H4.5v-1z" fill="currentColor"/></svg>
                  </span>
                  <input id="fullname" name="fullname" type="text" placeholder="Adınız Soyadınız" autocomplete="name" required [(ngModel)]="fullName" />
                </label>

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
                  <input #passwordInput id="password" name="password" [type]="showPw() ? 'text' : 'password'" placeholder="Şifre Oluşturun" autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false" required minlength="8" [(ngModel)]="password" />
                  <button type="button" class="reg-pw-toggle" [attr.aria-label]="showPw() ? 'Şifreyi gizle' : 'Şifreyi göster'" (click)="showPw.set(!showPw())"><svg [daIcon]="showPw() ? 'eye' : 'eyeOff'"></svg></button>
                </label>

                <label class="reg-field">
                  <span class="reg-field-ic" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path fill="currentColor" d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9V6zm3 11c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z"/></svg>
                  </span>
                  <input #password2Input id="password2" name="password2" [type]="showPw2() ? 'text' : 'password'" placeholder="Şifrenizi Tekrar Girin" autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false" required [(ngModel)]="password2" />
                  <button type="button" class="reg-pw-toggle" [attr.aria-label]="showPw2() ? 'Şifreyi gizle' : 'Şifreyi göster'" (click)="showPw2.set(!showPw2())"><svg [daIcon]="showPw2() ? 'eye' : 'eyeOff'"></svg></button>
                </label>


                <label class="reg-field">
                  <span class="reg-field-ic" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3 1 9l11 6 9-4.9V17h2V9L12 3zm-6.8 9.9V17c0 .6.3 1.1.8 1.4C7.4 19.4 9.6 20 12 20s4.6-.6 6-1.6c.5-.3.8-.8.8-1.4v-4.1L12 16.6l-6.8-3.7z"/></svg>
                  </span>
                  <select id="role" name="role" aria-label="Hesap türü" [(ngModel)]="role">
                    <option value="Teacher">Öğretmen hesabı</option>
                    <option value="Student">Öğrenci hesabı</option>
                  </select>
                </label>

                <label class="reg-terms">
                  <input type="checkbox" id="terms" name="terms" [(ngModel)]="terms" />
                  <span><a [routerLink]="['/agreements', 'kullanim']" (click)="openDoc($event, 'kullanim')">Kullanım koşullarını</a>, <a [routerLink]="['/agreements', 'gizlilik']" (click)="openDoc($event, 'gizlilik')">gizlilik politikasını</a> ve <a [routerLink]="['/agreements', 'lisans']" (click)="openDoc($event, 'lisans')">lisans sözleşmesini</a> okudum, kabul ediyorum.</span>
                </label>

                <button class="reg-submit-btn" type="submit" [disabled]="loading()">
                  <svg class="reg-submit-ic" viewBox="0 0 28 24" aria-hidden="true">
                    <circle cx="10" cy="7" r="4" fill="#ffffff"/>
                    <path d="M2.5 19.5c0-3.6 3.3-6.5 7.5-6.5s7.5 2.9 7.5 6.5V21h-15v-1.5z" fill="#ffffff"/>
                    <path d="M21.5 10.5v6M18.5 13.5h6" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
                  </svg>
                  <span>{{ loading() ? 'Hesap oluşturuluyor…' : 'Kayıt Ol' }}</span>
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
                  <span>Google ile Devam Et</span>
                </button>
                <button type="button" class="reg-social-btn" (click)="microsoft()">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="2" y="2" width="9.2" height="9.2" fill="#F25022"/>
                    <rect x="12.8" y="2" width="9.2" height="9.2" fill="#7FBA00"/>
                    <rect x="2" y="12.8" width="9.2" height="9.2" fill="#00A4EF"/>
                    <rect x="12.8" y="12.8" width="9.2" height="9.2" fill="#FFB900"/>
                  </svg>
                  <span>Microsoft ile Devam Et</span>
                </button>
              </div>

              <p class="reg-bottom-login">Zaten hesabınız var mı? <a routerLink="/login">Giriş Yap</a></p>
            </div>
          </div>
        </section>
    @if (doc(); as d) { <da-legal-modal [doc]="d" (closed)="doc.set(null)" /> }
  `,
})
export class RegisterComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  fullName = '';
  email = '';
  password = '';
  password2 = '';
  role: 'Teacher' | 'Student' = 'Teacher';
  terms = false;
  readonly showPw = signal(false);
  readonly showPw2 = signal(false);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly doc = signal<LegalKey | null>(null);

  openDoc(e: Event, key: LegalKey): void {
    e.preventDefault();
    this.doc.set(key);
  }

  /**
   * E-posta ve şifre alanlarının ekranda görünen değerleri esas alınır: parola yöneticileri ve mobil otomatik
   * doldurma (ör. önerilen güçlü şifre) alanı 'input' olayı göndermeden doldurabilir; o durumda ngModel eski
   * değerde kalır ve kullanıcının gördüğünden farklı bir şifre kaydedilir.
   */
  onSubmit(emailValue = this.email, passwordValue = this.password, password2Value = this.password2): void {
    this.email = emailValue.trim();
    this.password = passwordValue;
    this.password2 = password2Value;
    const full = this.fullName.trim().replace(/\s+/g, ' ');
    const pw = this.password;
    if (!full) return this.fail('Adınız ve soyadınız alanını doldurun.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) return this.fail('Geçerli bir e-posta adresi girin.');
    // Sunucudaki kuralla aynı (Identity: en az 8 karakter, büyük harf, küçük harf, rakam).
    if (pw.length < 8 || !/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/\d/.test(pw)) {
      return this.fail('Şifre en az 8 karakter olmalı; en az bir büyük harf (A-Z), bir küçük harf (a-z) ve bir rakam içermelidir.');
    }
    if (pw !== this.password2) return this.fail('Şifreler eşleşmiyor.');
    if (!this.terms) return this.fail('Devam etmek için Kullanım Koşullarını, Gizlilik Politikasını ve Lisans Sözleşmesini onaylayın.');
    this.loading.set(true);
    this.error.set(null);
    this.api.post('/auth/register', { email: this.email, displayName: full, password: pw, role: this.role }).subscribe({
      next: () => this.router.navigate(['/login'], { queryParams: { registered: '1' } }),
      error: (err) => {
        this.fail(extractApiError(err) ?? 'Kayıt başarısız. Lütfen bilgilerinizi kontrol edin.');
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
  }

  google(): void { startExternalSignIn('google'); }

  microsoft(): void { startExternalSignIn('microsoft'); }

  private fail(msg: string): void { this.error.set(msg); }
}
