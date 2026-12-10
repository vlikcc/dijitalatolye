import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '@core/api/api.service';
import { IconDirective } from '@shared/ui/icon.directive';
import { AuthShellComponent } from '../auth-shell.component';

type Status = 'loading' | 'success' | 'error';

/** E-posta doğrulama sonucu (prototipteki auth kartı görünümünde). */
@Component({
  selector: 'da-verify-email',
  standalone: true,
  imports: [RouterLink, IconDirective, AuthShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <da-auth-shell>
      @switch (status()) {
        @case ('loading') {
          <div class="sent-ic"><svg daIcon="mail"></svg></div>
          <h1>Doğrulanıyor…</h1>
          <p class="auth-sub">E-posta adresiniz doğrulanıyor, lütfen bekleyin.</p>
        }
        @case ('success') {
          <div class="sent-ic"><svg daIcon="check"></svg></div>
          <h1>Doğrulama başarılı</h1>
          <p class="auth-sub">{{ message() }}</p>
          <a class="btn btn-grad btn-lg btn-block" routerLink="/login">Giriş Yap</a>
        }
        @case ('error') {
          <div class="sent-ic"><svg daIcon="alert"></svg></div>
          <h1>Doğrulama başarısız</h1>
          <p class="auth-sub">{{ message() }}</p>
          <a class="btn btn-grad btn-lg btn-block" routerLink="/login">Giriş sayfasına dön</a>
        }
      }
    </da-auth-shell>
  `,
})
export class VerifyEmailComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  readonly status = signal<Status>('loading');
  readonly message = signal<string>('');

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const email = qp.get('email');
    const token = qp.get('token');
    if (!email || !token) {
      this.status.set('error');
      this.message.set('Geçersiz doğrulama bağlantısı.');
      return;
    }
    this.api.post('/auth/verify-email', { email, token }).subscribe({
      next: () => { this.status.set('success'); this.message.set('E-posta adresiniz başarıyla doğrulandı!'); },
      error: (err) => {
        this.status.set('error');
        const r = (err as { error?: { detail?: string } })?.error;
        this.message.set(r?.detail ?? 'Doğrulama başarısız. Token geçersiz veya süresi dolmuş olabilir.');
      },
    });
  }
}
