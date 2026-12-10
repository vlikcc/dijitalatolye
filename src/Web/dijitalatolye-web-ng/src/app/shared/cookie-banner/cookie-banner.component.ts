import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconDirective } from '@shared/ui/icon.directive';

const STORAGE_KEY = 'dijitalatolye-cookie-consent';

/** Prototipteki UI.renderCookie — alt kısımda çerez bildirimi (`.cookie-bar`). */
@Component({
  selector: 'da-cookie-banner',
  standalone: true,
  imports: [RouterLink, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <div class="cookie-bar" role="region" aria-label="Çerez bildirimi">
        <p><svg daIcon="info"></svg> Bu site yalnızca oturumunuzu ve tercihlerinizi hatırlamak için zorunlu çerez ve tarayıcı depolaması kullanır. Analitik veya reklam çerezi kullanılmaz. <a routerLink="/cookie-policy">Çerez Politikası</a></p>
        <button type="button" class="btn btn-primary btn-sm" (click)="accept()">Anladım</button>
      </div>
    }
  `,
})
export class CookieBannerComponent {
  readonly visible = signal(this.isBannerNeeded());

  private isBannerNeeded(): boolean {
    try { return localStorage.getItem(STORAGE_KEY) !== 'accepted'; }
    catch { return false; }
  }

  accept(): void {
    try { localStorage.setItem(STORAGE_KEY, 'accepted'); } catch { /* noop */ }
    this.visible.set(false);
  }
}
