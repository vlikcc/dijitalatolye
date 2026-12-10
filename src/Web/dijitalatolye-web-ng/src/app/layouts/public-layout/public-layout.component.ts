import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CookieBannerComponent } from '@shared/cookie-banner/cookie-banner.component';
import { TopbarComponent } from '../shell/topbar.component';
import { FooterComponent } from '../shell/footer.component';
import { routeMainClass } from '../shell/main-class';

/** Prototipteki sayfa iskeleti: üst çubuk, `<main>`, alt bilgi ve çerez bildirimi. */
@Component({
  selector: 'da-public-layout',
  standalone: true,
  imports: [RouterOutlet, TopbarComponent, FooterComponent, CookieBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <a class="skip-link" href="#main">İçeriğe geç</a>
    <da-topbar />
    <main id="main" tabindex="-1" [class]="mainClass()"><router-outlet /></main>
    <da-footer />
    <da-cookie-banner />
  `,
})
export class PublicLayoutComponent {
  readonly mainClass = routeMainClass();
}
