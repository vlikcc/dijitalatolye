import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MyContentsComponent } from './my-contents.component';

describe('MyContentsComponent filtreleri', () => {
  const item = (id: string, type: string, extra: object = {}) => ({
    id, title: id, type, status: 'Draft', updatedAt: '2026-12-01T00:00:00Z', subjects: ['Matematik'], gradeLevels: [5], hasCover: true, ...extra,
  });

  function create() {
    TestBed.configureTestingModule({
      imports: [MyContentsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MyContentsComponent);
    fixture.detectChanges();
    http.expectOne('/api/contents/mine').flush([
      item('egitim', 'Game', { gameKind: 'Eğitimsel' }),
      item('strateji', 'Game', { gameKind: 'Strateji' }),
      item('turu-yok', 'Game'),
      item('ders-a', 'DigitalContent', { theme: 'GEOMETRİK ŞEKİLLER', topic: 'Açılar' }),
      item('ders-b', 'DigitalContent', { theme: 'GEOMETRİK ŞEKİLLER', topic: 'Üçgenler' }),
      item('ders-c', 'DigitalContent', { theme: 'VERİDEN OLASILIĞA' }),
    ]);
    http.expectOne('/api/catalog/subjects').flush([
      { id: '1', code: 'matematik', name: 'Matematik', grades: [5, 6] },
      { id: '2', code: 'fizik', name: 'Fizik', grades: [9] },
      { id: '3', code: 'robotik-kodlama', name: 'Robotik Kodlama', grades: [5, 6], core: false },
    ]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const texts = (sel: string) => Array.from(el.querySelectorAll(sel)).map((e) => e.textContent!.trim());
    return { fixture, http, c: fixture.componentInstance, texts, labels: () => texts('.filters .sel-label') };
  }

  const ids = (c: MyContentsComponent) => c.list().map((x) => x.id);

  it('oyunlarda yalnızca Kademe ve Oyun Türü gösterilir, türe göre süzer', () => {
    const { c, labels, texts } = create();
    expect(labels()).toEqual(['Kademe', 'Oyun Türü']);
    expect(texts('#mf-tur option')).toEqual(['Tümü', 'Eğitimsel', 'Strateji']);
    expect(c.list().length).toBe(3);
    c.tur.set('Strateji');
    expect(ids(c)).toEqual(['strateji']);
  });

  it('ders içeriklerinde beş filtre zincirleme çalışır', () => {
    const { fixture, http, c, labels, texts } = create();
    c.tur.set('Strateji');
    c.setTab('DigitalContent');
    fixture.detectChanges();
    expect(labels()).toEqual(['Kademe', 'Sınıf', 'Ders', 'Tema / Ünite', 'Konu']);
    expect(ids(c).length).toBe(3);

    c.setFilter('kademe', 'Ortaokul');
    c.setFilter('sinif', '5');
    fixture.detectChanges();
    expect(texts('#mf-ders option')).toEqual(['Tümü', 'Matematik']);

    c.setFilter('ders', 'Matematik');
    fixture.detectChanges();
    const units = http.expectOne((r) => r.url === '/api/catalog/themes');
    expect(units.request.params.get('subject')).toBe('Matematik');
    expect(units.request.params.get('grade')).toBe('5');
    units.flush([{ name: 'GEOMETRİK ŞEKİLLER', topics: ['Açılar', 'Üçgenler'] }, { name: 'VERİDEN OLASILIĞA', topics: [] }]);
    fixture.detectChanges();
    expect(texts('#mf-tema option')).toEqual(['Tümü', 'GEOMETRİK ŞEKİLLER', 'VERİDEN OLASILIĞA']);

    c.setFilter('tema', 'GEOMETRİK ŞEKİLLER');
    fixture.detectChanges();
    expect(texts('#mf-konu option')).toEqual(['Tümü', 'Açılar', 'Üçgenler']);
    c.konu.set('Açılar');
    expect(ids(c)).toEqual(['ders-a']);

    c.setFilter('kademe', '');
    expect(c.konu() + c.tema() + c.ders() + c.sinif()).toBe('');
    expect(ids(c).length).toBe(3);
  });

  it('e-kitapta yalnızca Kademe kalır', () => {
    const { fixture, c, labels } = create();
    c.setTab('EBook');
    fixture.detectChanges();
    expect(labels()).toEqual(['Kademe']);
  });
});
