import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '@core/api/api.service';
import { IconDirective } from '@shared/ui/icon.directive';
import { AuthShellComponent } from '../auth-shell.component';

/** Prototipteki PublicPages.forgot + forgotSent — şifre sıfırlama bağlantısı isteme. */
@Component({
  selector: 'da-forgot-password',
  standalone: true,
  imports: [FormsModule, RouterLink, IconDirective, AuthShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <da-auth-shell>
      @if (sent()) {
        <div class="sent-ic"><svg daIcon="mail"></svg></div>
        <h1>Bağlantı gönderildi</h1>
        <p class="auth-sub">Bu adrese kayıtlı bir hesap varsa <b>{{ masked() }}</b> adresine şifre sıfırlama bağlantısı gönderildi. Gelen kutunuzu ve istenmeyen klasörünü kontrol edin.</p>
        <a class="btn btn-grad btn-lg btn-block" routerLink="/login">Giriş sayfasına dön</a>
      } @else {
        <h1>Şifremi unuttum</h1><p class="auth-sub">Hesabınıza kayıtlı e-posta adresini girin; şifre sıfırlama bağlantısı gönderelim.</p>
        <form novalidate (ngSubmit)="onSubmit()">
          <p class="form-error" role="alert" [hidden]="!error()">{{ error() }}</p>
          <label class="ifield"><span class="if-ic"><svg daIcon="mail"></svg></span><span class="if-body"><span class="if-label">E-posta</span><input id="email" name="email" type="email" autocomplete="email" required [(ngModel)]="email" /></span></label>
          <button class="btn btn-grad btn-lg btn-block" type="submit" [disabled]="loading()">Bağlantı Gönder <svg daIcon="send"></svg></button>
        </form>
        <p class="auth-alt"><a routerLink="/login"><svg daIcon="arrowLeft"></svg> Giriş sayfasına dön</a></p>
      }
    </da-auth-shell>
  `,
})
export class ForgotPasswordComponent {
  private readonly api = inject(ApiService);

  email = '';
  readonly loading = signal(false);
  readonly sent = signal(false);
  readonly error = signal('');
  readonly masked = signal('');

  onSubmit(): void {
    const email = this.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { this.error.set('Geçerli bir e-posta adresi girin.'); return; }
    this.error.set('');
    this.loading.set(true);
    this.masked.set(email.replace(/^(.).*(@.*)$/, '$1***$2'));
    // Hesabın var olup olmadığı açığa çıkarılmaz; her durumda aynı mesaj gösterilir.
    this.api.post('/auth/forgot-password', { email }).subscribe({
      next: () => { this.sent.set(true); this.loading.set(false); },
      error: () => { this.sent.set(true); this.loading.set(false); },
    });
  }
}
