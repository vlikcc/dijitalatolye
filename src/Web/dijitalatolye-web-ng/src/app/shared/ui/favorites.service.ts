import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { ApiService } from '@core/api/api.service';
import { AuthStore } from '@core/auth/auth.store';

/** Kullanıcının favori içerik kimlikleri; kartlardaki kalp düğmeleri bu kümeden beslenir. */
@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);

  readonly ids = signal<ReadonlySet<string>>(new Set());
  private loadedFor: string | null = null;

  /** Oturum başına bir kez yükler. */
  ensureLoaded(): void {
    const who = this.auth.email();
    if (!this.auth.isAuthenticated() || !who || this.loadedFor === who) return;
    this.loadedFor = who;
    this.api.get<Array<{ id: string }>>('/contents/me/favorites').subscribe({
      next: (l) => this.ids.set(new Set((l ?? []).map((c) => c.id))),
      error: () => { this.loadedFor = null; },
    });
  }

  has(id: string): boolean { return this.ids().has(id); }

  /** Favori durumunu değiştirir; yeni durumu döndürür. */
  toggle(id: string): Observable<boolean> {
    const on = !this.has(id);
    const req = on ? this.api.post(`/contents/${id}/favorite`, {}) : this.api.delete(`/contents/${id}/favorite`);
    return req.pipe(
      tap(() => this.ids.update((s) => {
        const n = new Set(s);
        if (on) n.add(id); else n.delete(id);
        return n;
      })),
      map(() => on),
    );
  }
}
