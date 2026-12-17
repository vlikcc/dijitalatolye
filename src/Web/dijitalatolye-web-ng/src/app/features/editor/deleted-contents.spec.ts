import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { DraftCoverService } from '@shared/ui/draft-cover.service';
import { EditorHistoryComponent } from './history/editor-history.component';
import { EditorQueueComponent } from './queue/editor-queue.component';

describe('Editör paneli: silinen içerikler', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: DraftCoverService, useValue: { url: () => of(null) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  const fail = (id: string, status: number) =>
    http.expectOne(`/api/contents/${id}`).flush(null, { status, statusText: 'hata' });

  it('karar geçmişi silinen içeriği göstermez, geçici hatada kaydı korur', () => {
    const cmp = TestBed.runInInjectionContext(() => new EditorHistoryComponent());
    cmp.ngOnInit();
    http.expectOne('/api/review/history').flush([
      { id: 'r1', contentId: 'silinen' }, { id: 'r2', contentId: 'duran' },
      { id: 'r3', contentId: 'hatali' }, { id: 'r4', contentId: 'silinen' },
    ]);
    fail('silinen', 404);
    http.expectOne('/api/contents/duran').flush({});
    fail('hatali', 500);

    expect(cmp.items().map((i) => i.id)).toEqual(['r2', 'r3']);
    expect(cmp.loading()).toBeFalse();
  });

  it('boş karar geçmişinde yükleme biter', () => {
    const cmp = TestBed.runInInjectionContext(() => new EditorHistoryComponent());
    cmp.ngOnInit();
    http.expectOne('/api/review/history').flush([]);
    expect(cmp.loading()).toBeFalse();
  });

  it('kuyruk silinen içeriği düşürür ve yenilemede geri getirmez', () => {
    jasmine.clock().install();
    try {
      const cmp = TestBed.runInInjectionContext(() => new EditorQueueComponent());
      const queue = [
        { id: 'r1', contentId: 'silinen', title: 'A', enqueuedAtUtc: '2026-12-01' },
        { id: 'r2', contentId: 'duran', title: 'B', enqueuedAtUtc: '2026-12-02' },
      ];
      cmp.ngOnInit();
      http.expectOne('/api/review/queue').flush(queue);
      fail('silinen', 404);
      http.expectOne('/api/contents/duran').flush({ id: 'duran' });
      expect(cmp.items().map((i) => i.id)).toEqual(['r2']);

      jasmine.clock().tick(5000);
      http.expectOne('/api/review/queue').flush(queue);
      expect(cmp.items().map((i) => i.id)).toEqual(['r2']);
      cmp.ngOnDestroy();
    } finally {
      jasmine.clock().uninstall();
    }
  });
});
