import { deleteConfirmText } from './status';

describe('deleteConfirmText', () => {
  it('taslak için yalnızca kalıcı silme uyarısı verir', () => {
    expect(deleteConfirmText('Gauss', 'Draft')).toBe('“Gauss” kalıcı olarak silinecek. Bu işlem geri alınamaz.');
  });

  it('yayındaki içerik için yayından kalkma ve ödev uyarısı ekler', () => {
    const t = deleteConfirmText('Gauss', 'Published');
    expect(t).toContain('yayından da kalkar');
    expect(t).toContain('ödevler açılmaz');
  });

  it('incelemedeki içerik için incelemenin iptal edileceğini söyler', () => {
    for (const s of ['Submitted', 'GuardScanning', 'AIReviewing', 'AIReviewed', 'EditorReviewing']) {
      expect(deleteConfirmText('Gauss', s)).toContain('İnceleme süreci iptal edilir.');
    }
  });
});
