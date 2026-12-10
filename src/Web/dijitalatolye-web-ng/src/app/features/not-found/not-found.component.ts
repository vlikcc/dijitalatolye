import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CookieBannerComponent } from '@shared/cookie-banner/cookie-banner.component';
import { IconDirective } from '@shared/ui/icon.directive';
import { TopbarComponent } from '@layouts/shell/topbar.component';
import { FooterComponent } from '@layouts/shell/footer.component';

/** Prototipteki "Aradığınız sayfa bulunamadı." boş durumu (kendi üst çubuk ve alt bilgisiyle). */
@Component({
  selector: 'da-not-found',
  standalone: true,
  imports: [RouterLink, IconDirective, TopbarComponent, FooterComponent, CookieBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <da-topbar />
    <main id="main" tabindex="-1">
      <div class="container page">
        <div class="empty"><svg daIcon="sparkles"></svg><p>Aradığınız sayfa bulunamadı.</p><a class="btn btn-primary" routerLink="/">Ana sayfaya dön</a></div>
      </div>
    </main>
    <da-footer />
    <da-cookie-banner />
  `,
})
export class NotFoundComponent {}
