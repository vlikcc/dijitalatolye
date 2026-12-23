import { ContentType } from '@core/api/contracts';
import { IconName } from './icon-paths';

/** Prototipteki tür anahtarı (CSS sınıflarında kullanılır: type-game, filters-lesson …). */
export type TypeKey = 'game' | 'ebook' | 'lesson';

export interface TypeMeta {
  key: TypeKey;
  label: string;
  plural: string;
  /** Angular rotası (katalog sayfası). */
  route: string;
  icon: IconName;
  /** Kart üzerindeki eylem düğmesi. */
  action: string;
  /** Kullanıcı kapak yüklemez; içerik türüne göre bu kapak gösterilir (prototipteki DEFAULT_COVERS). */
  cover: string;
  /** Katalog sayfası alt başlığı. */
  sub: string;
}

/** Frontend prototipindeki TYPES sabitinin backend içerik türlerine eşlenmiş hâli. */
export const TYPE_META: Record<ContentType, TypeMeta> = {
  Game: {
    key: 'game', label: 'Oyun', plural: 'Oyunlar', route: '/games', icon: 'game', action: 'Oyunu Oyna',
    cover: 'assets/atolye/banner-game.jpg',
    sub: 'Eğitsel ve strateji oyunlarını keşfedin, oynayın ve öğrenin.',
  },
  EBook: {
    key: 'ebook', label: 'E-Kitap', plural: 'E-Kitaplar', route: '/ebooks', icon: 'book', action: 'E-kitabı Oku',
    cover: 'assets/atolye/banner-ebook.jpg',
    sub: 'Öğretmenlerin hazırladığı e-kitapları okuyun.',
  },
  DigitalContent: {
    key: 'lesson', label: 'Ders İçeriği', plural: 'Ders İçerikleri', route: '/digital', icon: 'file', action: 'İçeriği Aç',
    cover: 'assets/atolye/banner-lesson.jpg',
    sub: 'Sınıf, ders ve temaya göre ders içeriklerini bulun.',
  },
};

/** Yayındaki içeriğin kapak görseli (Content servisi: GET /contents/{id}/cover). */
export function coverUrl(contentId: string): string {
  return `/api/contents/${encodeURIComponent(contentId)}/cover`;
}

/** Kenar menüsündeki sıra (prototip: Ders İçerikleri, Oyunlar, E-Kitaplar). */
export const CATALOG_ORDER: ContentType[] = ['DigitalContent', 'Game', 'EBook'];

export function typeMeta(type?: ContentType | string | null): TypeMeta {
  return TYPE_META[(type as ContentType) ?? 'Game'] ?? TYPE_META.Game;
}

/** Kademeler ve kademeye göre sınıf seviyeleri (prototipteki STAGES / STAGE_GRADES). */
export const STAGES = ['Okul Öncesi', 'İlkokul', 'Ortaokul', 'Lise'];
export const STAGE_GRADES: Record<string, number[]> = {
  'İlkokul': [1, 2, 3, 4],
  'Ortaokul': [5, 6, 7, 8],
  'Lise': [9, 10, 11, 12],
};

/** Sınıf seviyesinden kademe adı (0 = okul öncesi). */
export function stageOf(gradeLevels?: number[] | null): string | null {
  if (!gradeLevels?.length) return null;
  const g = Math.min(...gradeLevels);
  if (g <= 0) return 'Okul Öncesi';
  if (g <= 4) return 'İlkokul';
  if (g <= 8) return 'Ortaokul';
  return 'Lise';
}

/** Kademe etiketinin renk sınıfı (prototipteki UI.tags ile aynı eşleme). */
export function stageClass(_stage: string | null): string {
  // Tüm kademeler aynı renk (İlkokul'un rengi); sınıf etiketi mavi, ders etiketi yeşil kalır.
  return 'tg-orange';
}

/** Oyun türleri (Content servisi yalnızca bu değerleri kabul eder). */
export const GAME_KINDS = ['Eğitimsel', 'Strateji'];

export function gradeLabel(g: number): string {
  return g <= 0 ? 'Okul Öncesi' : `${g}. Sınıf`;
}

const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
/** Prototipteki UI.fmtDate: "4 Ara 2026" (isteğe bağlı saatle). */
export function fmtDate(iso?: string | null, withTime = false): string {
  if (!iso) return '';
  const d = new Date(iso);
  const s = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  return withTime ? `${s} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : s;
}
