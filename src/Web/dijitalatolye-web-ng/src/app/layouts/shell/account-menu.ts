import { AuthStore } from '@core/auth/auth.store';
import { IconName } from '@shared/ui/icon-paths';

export interface AccountMenuItem { link: string; icon: IconName; label: string; cls?: string; exact?: boolean; }

/**
 * Prototipteki hesap menüsü (Profilim, İçeriklerim, Favorilerim, Editör Paneli) +
 * bu projede bulunan role özel alanlar. Üst çubuktaki profil menüsü ve hesap sayfalarının sol menüsü ortak kullanır.
 */
export function accountMenu(auth: AuthStore): AccountMenuItem[] {
  const items: AccountMenuItem[] = [];
  if (auth.isTeacher()) {
    items.push(
      { link: '/teacher/profile', icon: 'user', label: 'Profilim' },
      { link: '/teacher/contents', icon: 'book', label: 'İçeriklerim' },
    );
  }
  items.push(
    { link: '/favorites', icon: 'heart', label: 'Favorilerim' },
    { link: '/collections', icon: 'layers', label: 'Koleksiyonlarım' },
  );
  if (auth.isTeacher()) {
    items.push(
      { link: '/teacher/studio', icon: 'sparkles', label: 'AI Stüdyo' },
      { link: '/teacher/classes', icon: 'users', label: 'Sınıflarım' },
      { link: '/teacher/assignments', icon: 'list', label: 'Ödevler' },
    );
  }
  if (auth.isStudent()) {
    items.push(
      { link: '/assignments', icon: 'list', label: 'Ödevlerim' },
      { link: '/progress', icon: 'bars', label: 'İlerlemem' },
    );
  }
  items.push({ link: '/notifications', icon: 'bell', label: 'Bildirimler' });
  if (auth.isEditor()) items.push({ link: '/editor/queue', icon: 'clipboard', label: 'Editör Paneli', cls: 'pm-editor' });
  if (auth.isAdmin()) items.push({ link: '/admin', icon: 'shield', label: 'Yönetim', cls: 'pm-editor', exact: true });
  return items;
}
