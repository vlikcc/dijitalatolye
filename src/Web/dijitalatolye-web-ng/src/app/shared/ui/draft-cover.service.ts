import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { ApiService } from '@core/api/api.service';

/**
 * Yayına alınmamış içeriğin kapağı (sahibi ve editör için). Yayın kapağı paket yayına açılırken
 * seçilir; o zamana kadar Content servisi aynı kuralla paketteki kapak.png'yi kısa ömürlü imzalı
 * URL olarak verir (GET /contents/{id}/draft-cover-url). Pakette kapak yoksa veya erişim yoksa null.
 */
@Injectable({ providedIn: 'root' })
export class DraftCoverService {
  private readonly api = inject(ApiService);

  url(contentId: string): Observable<string | null> {
    return this.api.get<{ url?: string | null }>(`/contents/${encodeURIComponent(contentId)}/draft-cover-url`).pipe(
      map((r) => r?.url || null),
      catchError(() => of(null)),
    );
  }
}
