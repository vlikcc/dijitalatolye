import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CatalogComponent } from './catalog.component';

describe('CatalogComponent', () => {
  function create(type: string, params: Record<string, string>) {
    const map = convertToParamMap(params);
    TestBed.configureTestingModule({
      imports: [CatalogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { data: of({ type }), queryParamMap: of(map), snapshot: { data: { type }, queryParamMap: map } } }],
    });
    const fixture = TestBed.createComponent(CatalogComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.match((r) => r.url.endsWith('/search/contents')).forEach((r) => r.flush({ total: 0, items: [], facets: {} }));
    http.match((r) => r.url.endsWith('/catalog/subjects')).forEach((r) => r.flush([
      { id: '1', name: 'Fen Bilimleri', code: 'fen', grades: [6] }, { id: '2', name: 'Fizik', code: 'fizik', grades: [9] },
      { id: '3', name: 'Robotik Kodlama', code: 'robotik-kodlama', grades: [6], core: false }]));
    fixture.detectChanges();
    const labels = (k: Parameters<CatalogComponent['optionsFor']>[0]) => fixture.componentInstance.optionsFor(k).map((o) => o.label);
    return { fixture, http, labels };
  }

  it('yayında içerik yokken de ders, tema ve konuyu müfredattan listeler', () => {
    const { fixture, http, labels } = create('DigitalContent',
      { kademe: 'Ortaokul', sinif: '6', ders: 'Fen Bilimleri', tema: 'Işık' });
    expect(labels('ders')).toEqual(['Fen Bilimleri']);

    const themes = http.expectOne((r) => r.url.endsWith('/catalog/themes'));
    expect(themes.request.params.get('grade')).toBe('6');
    themes.flush([{ name: 'Işık', topics: ['Yansıma', 'Aynalar'] }]);
    fixture.detectChanges();
    expect(labels('tema')).toEqual(['Işık']);
    expect(labels('konu')).toEqual(['Yansıma', 'Aynalar']);
  });

  it('oyunlarda yalnızca kademe ve oyun türü filtresi vardır', () => {
    const { fixture } = create('Game', {});
    expect(fixture.componentInstance.defs().map((d) => d.label)).toEqual(['Kademe', 'Oyun Türü']);
  });
});
