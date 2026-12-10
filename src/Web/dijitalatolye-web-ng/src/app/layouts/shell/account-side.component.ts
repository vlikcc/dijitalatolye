import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthStore } from '@core/auth/auth.store';
import { AuthSession } from '@core/auth/auth-session.service';
import { IconDirective } from '@shared/ui/icon.directive';
import { ToastService } from '@shared/ui/toast.service';
import { accountMenu } from './account-menu';

/** Prototipteki UI.accountSide — hesap menüsü ve "Çıkış Yap" (`.side`). */
@Component({
  selector: 'da-account-side',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <aside class="side">
      <nav aria-label="Hesap menüsü">
        @for (m of menu(); track m.link) {
          <a [routerLink]="m.link" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: !!m.exact }"
             ariaCurrentWhenActive="page"><svg [daIcon]="m.icon"></svg>{{ m.label }}</a>
        }
        <hr /><button type="button" class="side-logout" (click)="logout()"><svg daIcon="logout"></svg>Çıkış Yap</button>
      </nav>
    </aside>
  `,
})
export class AccountSideComponent {
  private readonly auth = inject(AuthStore);
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly menu = computed(() => accountMenu(this.auth));

  logout(): void {
    this.session.logout();
    this.toast.show('Çıkış yapıldı.', 'success');
    this.router.navigate(['/']);
  }
}
