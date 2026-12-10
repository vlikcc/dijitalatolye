import { Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, concat, defer, map, mergeMap, of, range, retry, switchMap, tap, throwError, timer } from 'rxjs';
import { ApiService, UploadEvent } from './api.service';
import { BundleUploadResponse, ChunkedUploadSessionResponse } from './contracts';

const SESSIONS = '/contents/bundle-upload/sessions';

type UploadProgress = Extract<UploadEvent<unknown>, { kind: 'progress' }>;

/** Bir parça geçici bir hata alırsa (bağlantı kopması, 502/503/504) en fazla bu kadar yeniden denenir. */
export const CHUNK_RETRY_COUNT = 4;

/** Yeniden denemeler arası bekleme: 1, 2, 4, 8 sn. */
export function chunkRetryDelayMs(attempt: number): number {
  return 1000 * 2 ** (attempt - 1);
}

function isTransient(err: unknown): boolean {
  return err instanceof HttpErrorResponse && [0, 502, 503, 504].includes(err.status);
}

/**
 * Paketi parçalar hâlinde yükler: Cloudflare (Free/Pro) istek başına 100 MB kabul eder ve proxy'ler uzun süren
 * tek istekleri keser. Oturum açılır, parçalar sırayla gönderilir (kopan parça yeniden denenir), sonra sunucu
 * parçaları birleştirip doğrular ve taslak içeriği oluşturur. İlerleme, tüm dosya üzerinden yayınlanır.
 * Abonelik tamamlanmadan bırakılırsa (iptal/hata) sunucudaki yarım oturum silinir.
 */
@Injectable({ providedIn: 'root' })
export class ChunkedUploadService {
  private readonly api = inject(ApiService);

  upload(file: File, type: string): Observable<UploadEvent<BundleUploadResponse>> {
    return defer(() => {
      let uploadId: string | null = null;
      let finished = false;

      const flow = this.api.post<ChunkedUploadSessionResponse>(SESSIONS, { fileName: file.name, size: file.size, type }).pipe(
        tap((s) => { uploadId = s.uploadId; }),
        switchMap((s) => concat(
          of<UploadEvent<BundleUploadResponse>>({ kind: 'progress', loaded: 0, total: file.size }),
          // Parçalar sırayla (eşzamanlılık 1) gönderilir.
          range(0, s.chunkCount).pipe(mergeMap((index) => this.sendChunk(file, s, index), 1)),
          defer(() => this.api.post<BundleUploadResponse>(`${SESSIONS}/${s.uploadId}/complete`, {})).pipe(
            tap(() => { finished = true; }),
            map((body): UploadEvent<BundleUploadResponse> => ({ kind: 'done', body })),
          ),
        )),
      );

      return new Observable<UploadEvent<BundleUploadResponse>>((subscriber) => {
        const sub = flow.subscribe(subscriber);
        return () => {
          sub.unsubscribe();
          // Tamamlanmadan bırakıldıysa (iptal, sayfadan çıkış, hata) sunucudaki parçaları temizle.
          if (!finished && uploadId) {
            this.api.delete(`${SESSIONS}/${uploadId}`).subscribe({ error: () => undefined });
          }
        };
      });
    });
  }

  private sendChunk(file: File, s: ChunkedUploadSessionResponse, index: number): Observable<UploadProgress> {
    const start = index * s.chunkSize;
    const length = Math.min(s.chunkSize, file.size - start);
    const blob = file.slice(start, start + length);
    return this.api.putBinaryWithProgress<unknown>(`${SESSIONS}/${s.uploadId}/chunks/${index}`, blob).pipe(
      retry({
        count: CHUNK_RETRY_COUNT,
        delay: (err, attempt) => (isTransient(err) ? timer(chunkRetryDelayMs(attempt)) : throwError(() => err)),
      }),
      // Parça içi ilerleme tüm dosya üzerinden ifade edilir; parça bitince tam boyu sayılır.
      map((e): UploadProgress => ({
        kind: 'progress',
        loaded: start + (e.kind === 'progress' ? Math.min(e.loaded, length) : length),
        total: file.size,
      })),
    );
  }
}
