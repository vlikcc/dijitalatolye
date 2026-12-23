import { Injectable, Signal, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, forkJoin, map, of, shareReplay, startWith, switchMap } from 'rxjs';
import { ApiService } from '@core/api/api.service';
import { CatalogSubject } from '@core/api/contracts';

export interface ThemeQuery { subjects: string[]; grades: number[]; }
export interface CurriculumTheme { name: string; topics: string[]; }

/** TYMM müfredat seçenekleri (Catalog servisi): dersler, tema/üniteler ve konuları. Yanıtlar oturum boyunca saklanır. */
@Injectable({ providedIn: 'root' })
export class CurriculumService {
  private readonly api = inject(ApiService);
  private readonly cache = new Map<string, Observable<CurriculumTheme[]>>();

  /** Yalnızca temel dersler; seçmeliler ve müzik/spor okulu programları öğretmene sunulmaz. */
  readonly subjects$ = this.api.get<CatalogSubject[]>('/catalog/subjects').pipe(
    map((l) => (l ?? []).filter((s) => s.core !== false && !!s.name)), catchError(() => of([] as CatalogSubject[])), shareReplay(1));

  /** Seçili ders(ler) ve sınıf(lar)ın temaları; aynı adlı temaların konuları birleşir. Sınıf yoksa dersin tüm sınıfları. */
  themes(q: ThemeQuery): Observable<CurriculumTheme[]> {
    if (!q.subjects.length) return of([]);
    const grades: Array<number | undefined> = q.grades.length ? q.grades : [undefined];
    return forkJoin(q.subjects.flatMap((s) => grades.map((g) => this.themesOf(s, g)))).pipe(map((lists) => {
      const merged = new Map<string, Set<string>>();
      for (const t of lists.flat()) {
        const topics = merged.get(t.name) ?? new Set<string>();
        t.topics.forEach((x) => topics.add(x));
        merged.set(t.name, topics);
      }
      return [...merged].map(([name, topics]) => ({ name, topics: [...topics] }));
    }));
  }

  /** `themes` sonucunu sorgu sinyaline bağlar (enjeksiyon bağlamında çağrılır). Sorgu değişince liste önce boşalır. */
  themesFor(query: Signal<ThemeQuery>): Signal<CurriculumTheme[]> {
    return toSignal(
      toObservable(query).pipe(switchMap((q) => this.themes(q).pipe(startWith([] as CurriculumTheme[])))),
      { initialValue: [] as CurriculumTheme[] });
  }

  private themesOf(subject: string, grade?: number): Observable<CurriculumTheme[]> {
    const key = `${subject}|${grade ?? ''}`;
    let r = this.cache.get(key);
    if (!r) {
      r = this.api.get<CurriculumTheme[]>('/catalog/themes', { subject, grade }).pipe(
        map((l) => l ?? []),
        // Hata saklanmaz; sonraki seçimde yeniden denenir.
        catchError(() => { this.cache.delete(key); return of([] as CurriculumTheme[]); }),
        shareReplay(1));
      this.cache.set(key, r);
    }
    return r;
  }
}

/** Seçili temanın konuları. */
export function topicsOf(themes: CurriculumTheme[], name: string): string[] {
  return themes.find((t) => t.name === name)?.topics ?? [];
}
