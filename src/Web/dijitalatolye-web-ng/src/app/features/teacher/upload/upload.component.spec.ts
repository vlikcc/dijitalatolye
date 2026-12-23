import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { UploadComponent } from './upload.component';
import { AiExtractResponse, BundleUploadResponse, ContentProcessingStatusResponse, MetadataExtractResponse } from '@core/api/contracts';

describe('UploadComponent (Guard-önce upload)', () => {
  let fixture: ComponentFixture<UploadComponent>;
  let component: UploadComponent;
  let http: HttpTestingController;

  const sampleUpload: BundleUploadResponse = {
    contentId: 'content-123',
    versionId: 'v1',
    bucket: 'dijitalatolye-content',
    key: 'u/abc/bundle.zip',
    manifestEntry: 'index.html',
    fileSizeBytes: 12345,
    sha256: 'deadbeef',
    guardScanStatus: null,
    type: 'Game',
  };

  const sampleMetadata: MetadataExtractResponse = {
    bucket: sampleUpload.bucket,
    key: sampleUpload.key,
    manifestEntry: sampleUpload.manifestEntry,
    fileSizeBytes: sampleUpload.fileSizeBytes,
    sha256: sampleUpload.sha256,
    filesScanned: 3,
    metadata: {
      title: 'Doğal Sayılar',
      description: 'Basamak değeri etkinliği',
      gradeLevels: [5],
      gameKind: null,
      subject: 'Matematik',
      theme: 'GEOMETRİK ŞEKİLLER',
      topic: 'Açılar',
      outcomeCodes: ['M.5.1.1.1'],
      confidence: 0.82,
      candidateOutcomeCount: 2,
      rawDraftResponse: null,
      rawOutcomesResponse: null,
    },
  };

  /** Oyunda sunucu yalnızca kademe ve oyun türü önerir. */
  const gameMetadata: MetadataExtractResponse = {
    ...sampleMetadata,
    metadata: {
      ...sampleMetadata.metadata, gradeLevels: [1, 2, 3, 4], gameKind: null,
      subject: null, theme: null, topic: null, outcomeCodes: [], candidateOutcomeCount: 0,
    },
  };

  const guardClean: ContentProcessingStatusResponse = {
    contentId: 'content-123',
    state: 'Draft',
    guardScanStatus: 'clean',
    guardRejected: false,
    canExtractMetadata: true,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [UploadComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimations(),
      ],
    });
    fixture = TestBed.createComponent(UploadComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/catalog/subjects').flush([]);
  });

  afterEach(() => {
    for (const req of http.match(() => true)) {
      const url = req.request.url;
      if (url.includes('/catalog/outcomes/by-codes')) {
        req.flush([{ code: 'M.5.1.1.1', description: 'Doğal sayıları okur' }]);
      } else if (url.includes('/catalog/outcomes')) {
        req.flush([
          { code: 'M.5.1.1.1', description: 'Doğal sayıları okur' },
          { code: 'M.5.1.1.2', description: 'Basamak değerini anlar' },
        ]);
      } else if (url.includes('/catalog/subjects')) {
        req.flush([]);
      }
    }
    http.verify();
  });

  it('idle fazıyla başlar', () => {
    expect(component.phase()).toBe('idle');
    expect(component.extraction()).toBeNull();
  });

  it('örnek ZIP indirme bağlantısı gösterilir', () => {
    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.sample-zip a');
    expect(link).not.toBeNull();
    expect(link!.getAttribute('href')).toBe('ornekler/kesir-karsilastirma.zip');
    expect(link!.getAttribute('download')).toBe('kesir-karsilastirma.zip');
  });

  it('izin verilmeyen uzantı reddedilir', () => {
    const f = new File(['x'], 'evil.exe', { type: 'application/octet-stream' });
    (component as any).handleFile(f);
    expect(component.phase()).toBe('idle');
    expect(component.uploadError()).toContain('Sadece');
  });

  const SESSIONS = '/api/contents/bundle-upload/sessions';
  const CHUNK = 8 * 1024 * 1024;

  /** Parçalı yüklemenin üç adımını (oturum, tek parça, tamamlama) yanıtlar. */
  function flushChunkedUpload(body: BundleUploadResponse = sampleUpload): void {
    http.expectOne(SESSIONS).flush({ uploadId: 'up-1', chunkSize: CHUNK, chunkCount: 1 });
    http.expectOne(`${SESSIONS}/up-1/chunks/0`).flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne(`${SESSIONS}/up-1/complete`).flush(body);
  }

  /** Gerçek bayt ayırmadan büyük dosya taklidi. */
  function fakeFile(name: string, size: number): File {
    const f = new File(['x'], name);
    Object.defineProperty(f, 'size', { value: size });
    return f;
  }

  it('500 MB üstü ZIP reddedilir, istek gönderilmez', () => {
    (component as any).handleFile(fakeFile('oyun.zip', 500 * 1024 * 1024 + 1));
    expect(component.phase()).toBe('idle');
    expect(component.uploadError()).toBe('Dosya 500 MB sınırını aşıyor.');
    http.expectNone(r => r.url.includes('/contents/bundle-upload'));
  });

  it('500 MB sınırındaki ZIP yüklemeye gönderilir', () => {
    (component as any).handleFile(fakeFile('oyun.zip', 500 * 1024 * 1024));
    expect(component.uploadError()).toBeNull();
    expect(component.phase()).toBe('uploading');
    const req = http.expectOne(SESSIONS);
    expect(req.request.body).toEqual({ fileName: 'oyun.zip', size: 500 * 1024 * 1024, type: 'Game' });
  });

  it('parçalar sırayla gönderilir; yüzde tüm dosya üzerinden ilerler, sonda sunucu doğrulaması belirtilir', () => {
    (component as any).handleFile(fakeFile('oyun.zip', 20 * 1024 * 1024));
    http.expectOne(SESSIONS).flush({ uploadId: 'up-1', chunkSize: CHUNK, chunkCount: 3 });
    expect(component.uploadPercent()).toBe(0);

    const c0 = http.expectOne(`${SESSIONS}/up-1/chunks/0`);
    expect(c0.request.method).toBe('PUT');
    expect(c0.request.headers.get('Content-Type')).toBe('application/octet-stream');
    c0.event({ type: HttpEventType.UploadProgress, loaded: 4 * 1024 * 1024, total: CHUNK });
    fixture.detectChanges();
    expect(component.uploadPercent()).toBe(20);
    expect(component.uploadSizeText()).toBe('4 MB / 20 MB');
    const box = (fixture.nativeElement as HTMLElement).querySelector('.upload-progress')!;
    expect(box.textContent).toContain('%20');
    expect(box.querySelector('[role="progressbar"]')!.getAttribute('aria-valuenow')).toBe('20');

    c0.flush(null, { status: 204, statusText: 'No Content' });
    const c1 = http.expectOne(`${SESSIONS}/up-1/chunks/1`);
    c1.event({ type: HttpEventType.UploadProgress, loaded: 4 * 1024 * 1024, total: CHUNK });
    expect(component.uploadPercent()).toBe(60);
    c1.flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne(`${SESSIONS}/up-1/chunks/2`).flush(null, { status: 204, statusText: 'No Content' });

    fixture.detectChanges();
    expect(component.uploadPercent()).toBe(100);
    expect(box.textContent).toContain('sunucuda doğrulanıyor');
    expect(box.querySelector('button')).toBeNull();
    http.expectOne(`${SESSIONS}/up-1/complete`).flush(sampleUpload);
    expect(component.phase()).toBe('guardScanning');
    (component as any).stopGuardPolling();
  });

  it('geçici hata alan parça yeniden denenir', fakeAsync(() => {
    (component as any).handleFile(fakeFile('oyun.zip', 10));
    http.expectOne(SESSIONS).flush({ uploadId: 'up-1', chunkSize: CHUNK, chunkCount: 1 });
    http.expectOne(`${SESSIONS}/up-1/chunks/0`).flush(null, { status: 502, statusText: 'Bad Gateway' });
    expect(component.phase()).toBe('uploading');

    tick(1000);
    http.expectOne(`${SESSIONS}/up-1/chunks/0`).flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne(`${SESSIONS}/up-1/complete`).flush(sampleUpload);
    expect(component.phase()).toBe('guardScanning');
    (component as any).stopGuardPolling();
  }));

  it('kalıcı parça hatası (400) yeniden denenmez; sunucudaki oturum silinir', () => {
    (component as any).handleFile(fakeFile('oyun.zip', 10));
    http.expectOne(SESSIONS).flush({ uploadId: 'up-1', chunkSize: CHUNK, chunkCount: 1 });
    http.expectOne(`${SESSIONS}/up-1/chunks/0`).flush({ error: 'Parça 0 eksik geldi' }, { status: 400, statusText: 'Bad Request' });

    expect(component.phase()).toBe('idle');
    expect(component.uploadError()).toBe('Parça 0 eksik geldi');
    http.expectOne(r => r.method === 'DELETE' && r.url === `${SESSIONS}/up-1`).flush(null);
  });

  it('İptal yüklemeyi durdurur, isteği iptal eder ve sunucudaki oturumu siler', () => {
    (component as any).handleFile(fakeFile('oyun.zip', 10 * 1024 * 1024));
    http.expectOne(SESSIONS).flush({ uploadId: 'up-1', chunkSize: CHUNK, chunkCount: 2 });
    const req = http.expectOne(`${SESSIONS}/up-1/chunks/0`);
    req.event({ type: HttpEventType.UploadProgress, loaded: 1024, total: CHUNK });
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.upload-progress button')!.click();

    expect(req.cancelled).toBeTrue();
    expect(component.phase()).toBe('idle');
    expect(component.uploadError()).toBe('Yükleme iptal edildi.');
    http.expectOne(r => r.method === 'DELETE' && r.url === `${SESSIONS}/up-1`).flush(null);
  });

  it('tek HTML için sınır 50 MB kalır', () => {
    (component as any).handleFile(fakeFile('oyun.html', 50 * 1024 * 1024 + 1));
    expect(component.phase()).toBe('idle');
    expect(component.uploadError()).toBe('Dosya 50 MB sınırını aşıyor.');
  });

  it('geçerli ZIP: upload → guard poll → metadata → form', fakeAsync(() => {
    const f = new File(['zipbytes'], 'bundle.zip', { type: 'application/zip' });
    (component as any).handleFile(f);

    expect(component.phase()).toBe('uploading');
    flushChunkedUpload();
    tick();

    expect(component.phase()).toBe('guardScanning');
    http.expectOne('/api/contents/content-123/processing-status').flush(guardClean);
    tick();

    expect(component.phase()).toBe('extracting');
    http.expectOne('/api/contents/content-123/metadata-extract').flush(sampleMetadata);
    tick();

    expect(component.phase()).toBe('form');
    expect(component.form.value.title).toBe('Doğal Sayılar');
    expect(component.draftContentId()).toBe('content-123');
  }));

  it('submit akışı: metadata PUT → submit', fakeAsync(() => {
    const f = new File(['z'], 'b.zip');
    (component as any).handleFile(f);
    flushChunkedUpload();
    tick();
    http.expectOne('/api/contents/content-123/processing-status').flush(guardClean);
    tick();
    http.expectOne('/api/contents/content-123/metadata-extract').flush(gameMetadata);
    tick();

    const router = TestBed.inject(Router);
    const navSpy = spyOn(router, 'navigate').and.resolveTo(true);

    component.onSubmit();
    http.expectNone('/api/contents/content-123/metadata');
    expect(component.submitError()).toContain('Oyun türünü');

    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).querySelector('form')!.textContent!;
    for (const other of ['Dersler', 'Kazanımlar', 'Tema / Ünite', 'Zorluk', 'Etiketler', 'Tahmini Süre']) expect(text).not.toContain(other);
    http.expectNone((q) => q.url.includes('/catalog/outcomes'));
    const stages = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('#up-stages button'));
    expect(stages.map((x) => [x.textContent!.trim(), x.getAttribute('aria-pressed')])).toEqual(
      [['Okul Öncesi', 'false'], ['İlkokul', 'true'], ['Ortaokul', 'false'], ['Lise', 'false']]);
    stages[2].click();
    const kinds = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('#up-game-kind button'));
    expect(kinds.map((b) => b.textContent!.trim())).toEqual(['Eğitimsel', 'Strateji']);
    kinds[1].click();
    component.onSubmit();

    const meta = http.expectOne('/api/contents/content-123/metadata');
    expect(meta.request.method).toBe('PUT');
    expect(meta.request.body.gameKind).toBe('Strateji');
    expect(meta.request.body.gradeLevels).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(meta.request.body.subjects).toEqual([]);
    expect(meta.request.body.outcomeCodes).toEqual([]);
    meta.flush(null);
    tick();

    const submit = http.expectOne('/api/contents/content-123/submit');
    submit.flush({ id: 'content-123', state: 'Submitted' });
    tick();

    expect(navSpy).toHaveBeenCalledWith(['/teacher/contents'], { queryParams: { tab: 'game' } });
    expect(component.submitting()).toBeFalse();
  }));

  it('ders içeriğinde tema/ünite müfredattan gelir ve zorunludur', fakeAsync(() => {
    component.selectedType.set('DigitalContent');
    (component as any).handleFile(new File(['z'], 'b.zip'));
    flushChunkedUpload();
    tick();
    http.expectOne('/api/contents/content-123/processing-status').flush(guardClean);
    tick();
    http.expectOne('/api/contents/content-123/metadata-extract').flush(sampleMetadata);
    fixture.detectChanges();
    tick();
    const units = http.expectOne((r) => r.url === '/api/catalog/themes');
    expect(units.request.params.get('subject')).toBe('Matematik');
    expect(units.request.params.get('grade')).toBe('5');
    units.flush([{ name: 'GEOMETRİK ŞEKİLLER', topics: ['Açılar'] }, { name: 'VERİDEN OLASILIĞA', topics: [] }]);
    fixture.detectChanges();

    expect(component.currentTheme()).toBe('GEOMETRİK ŞEKİLLER');
    expect(component.badgeLabel('theme')).toBe('AI Önerisi');
    component.theme.set('');
    component.onSubmit();
    expect(component.submitError()).toContain('Tema');

    component.theme.set('GEOMETRİK ŞEKİLLER');
    component.topic.set('Açılar');
    component.onSubmit();
    const meta = http.expectOne('/api/contents/content-123/metadata');
    expect(meta.request.body).toEqual(jasmine.objectContaining({ gameKind: '', theme: 'GEOMETRİK ŞEKİLLER', topic: 'Açılar' }));
    meta.flush(null, { status: 500, statusText: 'x' });
  }));

  it('Guard reddi idle fazına döner', fakeAsync(() => {
    const f = new File(['z'], 'b.zip');
    (component as any).handleFile(f);
    flushChunkedUpload();
    tick();

    http.expectOne('/api/contents/content-123/processing-status').flush({
      ...guardClean,
      guardScanStatus: 'policy_rejected',
      guardRejected: true,
      canExtractMetadata: false,
    });
    tick();

    expect(component.phase()).toBe('idle');
    expect(component.uploadError()).toContain('Guard');
  }));

  it('tarama sürerken geçen süre ve Guard durumu gösterilir', fakeAsync(() => {
    (component as any).handleFile(new File(['z'], 'b.zip'));
    flushChunkedUpload();
    tick();
    http.expectOne('/api/contents/content-123/processing-status').flush({ ...guardClean, guardScanStatus: null, canExtractMetadata: false });
    expect(component.scanStatusText()).toContain('gönderiliyor');

    tick(64000);
    for (const req of http.match('/api/contents/content-123/processing-status').filter(r => !r.cancelled)) {
      req.flush({ ...guardClean, guardScanStatus: 'scanning', canExtractMetadata: false });
    }
    fixture.detectChanges();
    expect(component.phase()).toBe('guardScanning');
    expect(component.scanElapsedText()).toBe('1 dk 4 sn');
    const notice = (fixture.nativeElement as HTMLElement).querySelector('.scan-status')!;
    expect(notice.textContent).toContain('1 dk 4 sn');
    expect(notice.textContent).toContain('taranıyor');
    (component as any).stopGuardPolling();
  }));

  it('dosya 3 dakikadır Guard\'a ulaşmadıysa uyarı gösterilir', fakeAsync(() => {
    (component as any).handleFile(new File(['z'], 'b.zip'));
    flushChunkedUpload();
    tick(180000);
    for (const req of http.match('/api/contents/content-123/processing-status').filter(r => !r.cancelled)) {
      req.flush({ ...guardClean, guardScanStatus: null, canExtractMetadata: false });
    }
    expect(component.scanStatusText()).toContain('henüz tarayıcıya ulaşmadı');
    (component as any).stopGuardPolling();
  }));

  it('geçici 502 hatasında vazgeçmez, sormaya devam eder ve iyileşir', fakeAsync(() => {
    (component as any).handleFile(new File(['z'], 'b.zip'));
    flushChunkedUpload();
    tick();
    http.expectOne('/api/contents/content-123/processing-status')
      .flush({ title: 'Bad Gateway' }, { status: 502, statusText: 'Bad Gateway' });

    expect(component.phase()).toBe('guardScanning');
    expect(component.uploadError()).toBeNull();
    expect(component.scanStatusText()).toContain('yeniden deneniyor');

    tick(2000);
    http.expectOne('/api/contents/content-123/processing-status')
      .flush({ ...guardClean, guardScanStatus: 'scanning', canExtractMetadata: false });
    expect(component.pollRetrying()).toBeFalse();
    expect(component.scanStatusText()).toContain('taranıyor');
    (component as any).stopGuardPolling();
  }));

  it('geçici hatalar 3 dakikadan uzun sürerse vazgeçer', fakeAsync(() => {
    (component as any).handleFile(new File(['z'], 'b.zip'));
    flushChunkedUpload();
    for (let elapsed = 0; elapsed <= 182000 && component.phase() === 'guardScanning'; elapsed += 2000) {
      tick(elapsed === 0 ? 0 : 2000);
      for (const req of http.match('/api/contents/content-123/processing-status').filter(r => !r.cancelled)) {
        req.flush(null, { status: 503, statusText: 'Service Unavailable' });
      }
    }
    expect(component.phase()).toBe('idle');
    expect(component.uploadError()).toContain('durumu alınamadı');
  }));

  it('kalıcı hata (500) hemen bildirilir', fakeAsync(() => {
    (component as any).handleFile(new File(['z'], 'b.zip'));
    flushChunkedUpload();
    tick();
    http.expectOne('/api/contents/content-123/processing-status')
      .flush({ title: 'err' }, { status: 500, statusText: 'Server Error' });
    expect(component.phase()).toBe('idle');
    expect(component.uploadError()).toContain('durumu alınamadı');
  }));

  it('manuel incelemeye alınan dosyada bekleme durur', fakeAsync(() => {
    (component as any).handleFile(new File(['z'], 'b.zip'));
    flushChunkedUpload();
    tick();
    http.expectOne('/api/contents/content-123/processing-status').flush({
      ...guardClean, guardScanStatus: 'yara_manual_review', guardRejected: false, canExtractMetadata: false,
    });
    tick(10000);

    expect(component.phase()).toBe('idle');
    expect(component.uploadError()).toContain('manuel incelemeye');
    http.expectNone('/api/contents/content-123/processing-status');
  }));

  it('sınıf seçilince yalnızca o sınıflarda okutulan dersler listelenir', () => {
    component.catalogSubjects.set(['Matematik', 'Robotik Kodlama', 'Fizik', 'Seçmeli Müzik (Ud)']);
    (component as any).subjectGrades.set({
      Matematik: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      'Robotik Kodlama': [5, 6, 7, 8],
      Fizik: [9, 10, 11, 12],
      'Seçmeli Müzik (Ud)': [],
    });
    expect(component.visibleSubjects().length).toBe(4);

    component.toggleGradeLevel(6);
    expect(component.visibleSubjects()).toEqual(['Matematik', 'Robotik Kodlama', 'Seçmeli Müzik (Ud)']);

    component.toggleSubject('Matematik');
    component.toggleGradeLevel(6);
    component.toggleGradeLevel(10);
    expect(component.visibleSubjects()).toEqual(['Matematik', 'Fizik', 'Seçmeli Müzik (Ud)']);
  });

  it('ders ve sınıf seçilince katalog kazanımları yüklenir', fakeAsync(() => {
    component.selectedType.set('DigitalContent');
    const f = new File(['z'], 'b.zip');
    (component as any).handleFile(f);
    flushChunkedUpload();
    tick();
    http.expectOne('/api/contents/content-123/processing-status').flush(guardClean);
    tick();
    http.expectOne('/api/contents/content-123/metadata-extract').flush(sampleMetadata);
    tick();

    expect(component.canBrowseOutcomes()).toBeTrue();
    expect(component.isAiSuggestedOutcome('M.5.1.1.1')).toBeTrue();

    const byCodesReq = http.expectOne((r) => r.url.includes('/catalog/outcomes/by-codes'));
    byCodesReq.flush([{ code: 'M.5.1.1.1', description: 'Doğal sayıları okur' }]);
    tick();

    const catalogReq = http.expectOne((r) =>
      r.url.includes('/catalog/outcomes') &&
      !r.url.includes('by-codes') &&
      r.params.get('subject') === 'Matematik' &&
      r.params.get('grade') === '5',
    );
    catalogReq.flush([
      { code: 'M.5.1.1.1', description: 'Doğal sayıları okur' },
      { code: 'M.5.1.1.2', description: 'Basamak değerini anlar' },
    ]);
    tick();

    expect(component.selectedCatalogCount()).toBe(1);
    component.toggleOutcomeCatalog();
    expect(component.outcomeCatalogExpanded()).toBeTrue();

    component.toggleOutcome({ code: 'M.5.1.1.2', description: 'Basamak değerini anlar' });
    expect(component.outcomeCodes()).toEqual(['M.5.1.1.1', 'M.5.1.1.2']);
    expect(component.isOutcomeSelected('M.5.1.1.2')).toBeTrue();
  }));
});
