import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CookieBannerComponent } from '@shared/cookie-banner/cookie-banner.component';
import { TopbarComponent } from '../shell/topbar.component';
import { FooterComponent } from '../shell/footer.component';
import { AccountSideComponent } from '../shell/account-side.component';
import { routeMainClass, routeOwnLayout } from '../shell/main-class';

/**
 * Oturum açmış kullanıcı alanı. Prototipteki hesap sayfaları gibi: üst çubuk, solda hesap menüsü (`.side`),
 * sağda sayfa içeriği (`.layout-main`), altta alt bilgi.
 * Prototipte karşılığı olan sayfalar (İçeriklerim, Profilim …) yerleşimi kendileri kurar (`data.ownLayout`).
 */
@Component({
  selector: 'da-app-layout',
  standalone: true,
  imports: [RouterOutlet, TopbarComponent, FooterComponent, CookieBannerComponent, AccountSideComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <a class="skip-link" href="#main">İçeriğe geç</a>
    <da-topbar />
    <main id="main" tabindex="-1" [class]="mainClass()">
      @if (ownLayout()) {
        <router-outlet />
      } @else {
        <div class="layout">
          <div class="side-col"><da-account-side /></div>
          <div class="layout-main"><router-outlet /></div>
        </div>
      }
    </main>
    <da-footer />
    <da-cookie-banner />
  `,
})
export class AppLayoutComponent {
  readonly mainClass = routeMainClass('full page-profile');
  readonly ownLayout = routeOwnLayout();
}
