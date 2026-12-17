import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpEventType, HttpParams } from '@angular/common/http';
import { Observable, filter, map } from 'rxjs';

export const API_BASE = '/api';

/** İlerlemeli yükleme olayı: gönderilen bayt sayısı veya sunucunun yanıtı. */
export type UploadEvent<T> =
  | { kind: 'progress'; loaded: number; total: number }
  | { kind: 'done'; body: T };

/**
 * HttpClient sarmalayıcı: tüm istek yolları "/api/..." prefix'iyle gider.
 * authInterceptor JWT bearer ekler, 401 olursa refresh akışını tetikler.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  get<T>(path: string, params?: Record<string, string | number | boolean | undefined | null>): Observable<T> {
    return this.http.get<T>(this.url(path), { params: this.toParams(params) });
  }

  post<T>(path: string, body: unknown, params?: Record<string, string | number | boolean | undefined | null>): Observable<T> {
    return this.http.post<T>(this.url(path), body, { params: this.toParams(params) });
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.http.put<T>(this.url(path), body);
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.http.patch<T>(this.url(path), body);
  }

  delete<T>(path: string, body?: unknown): Observable<T> {
    return this.http.delete<T>(this.url(path), { body });
  }

  postFormData<T>(path: string, formData: FormData): Observable<T> {
    return this.http.post<T>(this.url(path), formData);
  }

  /**
   * Multipart yükleme; gönderim ilerlemesini ve ardından yanıtı yayınlar. Aboneliği bırakmak isteği iptal eder.
   * Yükleme ilerlemesi yalnızca XHR arka ucunda raporlanır (app.config: withFetch kullanılmaz).
   */
  postFormDataWithProgress<T>(path: string, formData: FormData): Observable<UploadEvent<T>> {
    return this.http.post<T>(this.url(path), formData, { reportProgress: true, observe: 'events' }).pipe(
      filter((e) => e.type === HttpEventType.UploadProgress || e.type === HttpEventType.Response),
      map((e): UploadEvent<T> => e.type === HttpEventType.UploadProgress
        ? { kind: 'progress', loaded: e.loaded, total: e.total ?? 0 }
        : { kind: 'done', body: (e as { body: T }).body }),
    );
  }

  /** Ham ikili gövdeyi (parçalı yüklemenin bir parçası) PUT eder; gönderim ilerlemesini ve yanıtı yayınlar. */
  putBinaryWithProgress<T>(path: string, body: Blob): Observable<UploadEvent<T>> {
    return this.http.put<T>(this.url(path), body, {
      reportProgress: true,
      observe: 'events',
      headers: { 'Content-Type': 'application/octet-stream' },
    }).pipe(
      filter((e) => e.type === HttpEventType.UploadProgress || e.type === HttpEventType.Response),
      map((e): UploadEvent<T> => e.type === HttpEventType.UploadProgress
        ? { kind: 'progress', loaded: e.loaded, total: e.total ?? 0 }
        : { kind: 'done', body: (e as { body: T }).body }),
    );
  }

  private url(path: string): string {
    const clean = path.startsWith('/') ? path : `/${path}`;
    return `${API_BASE}${clean}`;
  }

  private toParams(p?: Record<string, string | number | boolean | undefined | null>): HttpParams | undefined {
    if (!p) return undefined;
    let params = new HttpParams();
    for (const [k, v] of Object.entries(p)) {
      if (v === undefined || v === null) continue;
      params = params.set(k, String(v));
    }
    return params;
  }
}
