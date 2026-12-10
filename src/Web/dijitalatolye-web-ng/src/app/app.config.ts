import { ApplicationConfig, ErrorHandler, provideZoneChangeDetection, importProvidersFrom, provideAppInitializer, inject } from '@angular/core';
import { GlobalErrorHandler } from './shared/error-handler/global-error.handler';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideTranslateService, TranslateModule } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';

import { APP_ROUTES } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { AuthSession } from './core/auth/auth-session.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      APP_ROUTES,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
    ),
    // XHR arka ucu (withFetch yok): yükleme ilerlemesi yalnızca XHR ile raporlanır (500 MB'a varan paketler).
    // Uygulama SSR kullanmadığından fetch'e gerek yok. Angular sürüm yükseltmesinde varsayılan fetch'e
    // dönerse withXhr() eklenmeli.
    provideHttpClient(withInterceptors([authInterceptor])),
    // Sayfa yenilemede oturumu HttpOnly çerezden geri yükle (guard'lar bundan sonra çalışır).
    provideAppInitializer(() => inject(AuthSession).restore()),
    provideAnimationsAsync(),
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    provideTranslateService({ fallbackLang: 'tr', lang: 'tr' }),
    provideTranslateHttpLoader({ prefix: '/assets/i18n/', suffix: '.json' }),
    importProvidersFrom(TranslateModule),
  ],
};
