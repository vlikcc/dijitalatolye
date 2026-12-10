import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '@core/api/api.service';
import { IconDirective } from '@shared/ui/icon.directive';
import { ToastService } from '@shared/ui/toast.service';
import { AuthShellComponent } from '../auth-shell.component';
import { extractApiError } from '../auth-helpers';

/** E-postadaki bağlantıdan yeni şifre belirleme (prototipteki auth kartı görünümünde). */
@Component({
  selector: 'da-reset-password',
  standalone: true,
  imports: [FormsModule, RouterLink, IconDirective, AuthShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <da-auth-shell>
      <h1>Yeni şifre belirle</h1>
      @if (!hasParams()) {
        <p class="auth-sub">Bağlantı eksik veya hatalı görünüyor. Lütfen e-postanızdaki bağlantıyı yeniden açın ya da yeni bir bağlantı isteyin.</p>
        <a class="btn btn-grad btn-lg btn-block" routerLink="/forgot-password">Yeni bağlantı iste</a>
      } @else {
        <p class="auth-sub">Hesabınız için en az 8 karakterli yeni bir şifre belirleyin.</p>
        <form novalidate (ngSubmit)="onSubmit()">
          <p class="form-error" role="alert" [hidden]="!error()">{{ error() }}</p>
          <label class="ifield"><span class="if-ic"><svg daIcon="lock"></svg></span><span class="if-body"><span class="if-label">Yeni şifre</span>
            <input id="password" name="password" [type]="show1() ? 'text' : 'password'" autocomplete="new-password" required [(ngModel)]="password" /></span>
            <button type="button" class="icon-btn pw-toggle" [attr.aria-label]="show1() ? 'Şifreyi gizle' : 'Şifreyi göster'" (click)="show1.set(!show1())"><svg [daIcon]="show1() ? 'eyeOff' : 'eye'"></svg></button></label>
          <label class="ifield"><span class="if-ic"><svg daIcon="lock"></svg></span><span class="if-body"><span class="if-label">Yeni şifre (tekrar)</span>
            <input id="confirm" name="confirm" [type]="show2() ? 'text' : 'password'" autocomplete="new-password" required [(ngModel)]="confirm" /></span>
            <button type="button" class="icon-btn pw-toggle" [attr.aria-label]="show2() ? 'Şifreyi gizle' : 'Şifreyi göster'" (click)="show2.set(!show2())"><svg [daIcon]="show2() ? 'eyeOff' : 'eye'"></svg></button></label>
          <button class="btn btn-grad btn-lg btn-block" type="submit" [disabled]="loading()">{{ loading() ? 'Kaydediliyor…' : 'Şifreyi Değiştir' }}</button>
        </form>
      }
      <p class="auth-alt"><a routerLink="/login"><svg daIcon="arrowLeft"></svg> Giriş sayfasına dön</a></p>
    </da-auth-shell>
  `,
})
export class ResetPasswordComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  password = '';
  confirm = '';
  readonly show1 = signal(false);
  readonly show2 = signal(false);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly hasParams = computed(() => {
    const qp = this.route.snapshot.queryParamMap;
    return !!qp.get('token') && !!qp.get('email');
  });

  onSubmit(): void {
    this.error.set(null);
    if (this.password.length < 8) { this.error.set('Şifre en az 8 karakter olmalı.'); return; }
    if (this.password !== this.confirm) { this.error.set('Şifreler eşleşmiyor.'); return; }

    const email = this.route.snapshot.queryParamMap.get('email')!;
    const token = this.route.snapshot.queryParamMap.get('token')!;

    this.loading.set(true);
    this.api.post('/auth/reset-password', { email, token, newPassword: this.password }).subscribe({
      next: () => {
        this.toast.show('Şifreniz değiştirildi. Yeni şifrenizle giriş yapabilirsiniz.', 'success');
        this.router.navigate(['/login'], { queryParams: { reset: '1' } });
      },
      error: (err) => {
        this.error.set(extractApiError(err) ?? 'Sıfırlama bağlantısı geçersiz veya süresi dolmuş olabilir.');
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
  }
}
