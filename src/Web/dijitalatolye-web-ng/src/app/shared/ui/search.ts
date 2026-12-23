import { Observable, forkJoin, map, of, switchMap } from 'rxjs';
import { ApiService } from '@core/api/api.service';
import { ContentType } from '@core/api/contracts';
import { CardItem } from './content-card.component';

/** /api/search/contents yanıtındaki belge (Search.API ContentSearchDocument). */
export interface SearchDoc {
  id: string;
  contentId?: string;
  title: string;
  description?: string | null;
  slug: string;
  type?: ContentType | null;
  subjects?: string[];
  gradeLevels?: number[];
  outcomeCodes?: string[];
  tags?: string[];
  gameKind?: string | null;
  theme?: string | null;
  topic?: string | null;
  authorName?: string | null;
  publishedAt?: string;
  views?: number;
  likes?: number;
  hasCover?: boolean;
}

export type Facet = Array<{ value: string | number; count: number }>;

export interface SearchResponse {
  items: SearchDoc[];
  total: number;
  facets?: Record<string, Facet>;
}

/** Arama belgesini kart modeline çevirir (favori işlemleri içerik kimliğiyle yapılır). */
export function toCard(d: SearchDoc): CardItem {
  return {
    id: d.contentId ?? d.id,
    title: d.title,
    slug: d.slug,
    type: d.type,
    description: d.description,
    subjects: d.subjects,
    gradeLevels: d.gradeLevels,
    hasCover: d.hasCover,
  };
}

type Params = Record<string, string | number | boolean | undefined | null>;

/** Sunucu en fazla 50'lik sayfa döndürür; istemci tarafı sıralama için eşleşen sonuçların tamamı (en çok 500) toplanır. */
export function searchAll(api: ApiService, params: Params, maxPages = 10): Observable<SearchResponse> {
  const pageSize = 50;
  return api.get<SearchResponse>('/search/contents', { ...params, page: 1, pageSize }).pipe(
    switchMap((first) => {
      const pages = Math.min(maxPages, Math.ceil((first?.total ?? 0) / pageSize));
      if (pages <= 1) return of(first);
      const rest = Array.from({ length: pages - 1 }, (_, i) =>
        api.get<SearchResponse>('/search/contents', { ...params, page: i + 2, pageSize }));
      return forkJoin(rest).pipe(map((more) => ({ ...first, items: [...(first.items ?? []), ...more.flatMap((m) => m.items ?? [])] })));
    }),
  );
}

/** Prototipteki sortList: '' en yeni, 'eski' en eski, 'az' başlığa göre. */
export function sortDocs(list: SearchDoc[], sort: string): SearchDoc[] {
  const s = [...list];
  if (sort === 'eski') s.sort((a, b) => (a.publishedAt ?? '').localeCompare(b.publishedAt ?? ''));
  else if (sort === 'az') s.sort((a, b) => a.title.localeCompare(b.title, 'tr'));
  else s.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
  return s;
}
