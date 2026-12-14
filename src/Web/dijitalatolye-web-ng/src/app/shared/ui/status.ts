import { ContentState } from '@core/api/contracts';

/**
 * İçerik durumu → prototipteki durum rozeti (`.status .st-*`).
 * Prototipte 4 durum vardır (İnceleme Bekliyor, Yayında, Düzeltme İstendi, Yayında Değil);
 * backend'in ara durumları en yakın rozet rengiyle, kendi adlarıyla gösterilir.
 */
export function statusBadge(s: ContentState | string): { label: string; cls: string } {
  switch (s) {
    case 'Published': return { label: 'Yayında', cls: 'st-published' };
    case 'Approved': return { label: 'Onaylandı', cls: 'st-published' };
    case 'RevisionRequested': return { label: 'Düzeltme İstendi', cls: 'st-revision' };
    case 'Rejected': return { label: 'Reddedildi', cls: 'st-rejected' };
    case 'AutoRejected': return { label: 'Otomatik Reddedildi', cls: 'st-rejected' };
    case 'Unpublished': return { label: 'Yayında Değil', cls: 'st-unpublished' };
    case 'Draft': return { label: 'Taslak', cls: 'st-unpublished' };
    case 'GuardScanning': return { label: 'Güvenlik Taraması', cls: 'st-pending' };
    case 'AIReviewing': return { label: 'AI İnceliyor', cls: 'st-pending' };
    case 'EditorReviewing': return { label: 'Editörde', cls: 'st-pending' };
    case 'Submitted':
    case 'AIReviewed':
    default: return { label: 'İnceleme Bekliyor', cls: 'st-pending' };
  }
}

/**
 * Silme onayı metni. Yazar içeriğini her durumda silebilir; yayındaki içerik katalogdan da kalkar ve
 * öğrencilere verilmiş ödevlerde açılmaz, incelemedeki içerik editör kuyruğundan çıkar.
 */
export function deleteConfirmText(title: string, s: ContentState | string): string {
  const base = `“${title}” kalıcı olarak silinecek. Bu işlem geri alınamaz.`;
  switch (s) {
    case 'Published':
    case 'Approved':
      return `${base} İçerik yayından da kalkar; beğeni, yorum ve puanları silinir, bu içerikle verilmiş ödevler açılmaz.`;
    case 'Submitted':
    case 'GuardScanning':
    case 'AIReviewing':
    case 'AIReviewed':
    case 'EditorReviewing':
      return `${base} İnceleme süreci iptal edilir.`;
    default:
      return base;
  }
}
