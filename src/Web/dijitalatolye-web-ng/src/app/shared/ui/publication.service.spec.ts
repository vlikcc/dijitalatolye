import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ConfirmService } from './confirm.service';
import { PublicationService } from './publication.service';

describe('PublicationService', () => {
  let svc: PublicationService;
  let confirm: ConfirmService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    svc = TestBed.inject(PublicationService);
    confirm = TestBed.inject(ConfirmService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const tick = () => new Promise((r) => setTimeout(r));

  it('onaylanınca gerekçeyle yayından kaldırır', async () => {
    const done = svc.unpublish('c1', 'Oyun');
    expect(confirm.current()?.reason).toBeTruthy();
    confirm.reason.set('  hatalı bilgi  ');
    confirm.close(true);
    await tick();
    const req = http.expectOne('/api/contents/c1/unpublish');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ reason: 'hatalı bilgi' });
    req.flush({});
    expect(await done).toBeTrue();
  });

  it('gerekçe boşsa null gönderir', async () => {
    const done = svc.unpublish('c1', 'Oyun');
    confirm.close(true);
    await tick();
    const req = http.expectOne('/api/contents/c1/unpublish');
    expect(req.request.body).toEqual({ reason: null });
    req.flush({});
    expect(await done).toBeTrue();
  });

  it('vazgeçilirse istek göndermez', async () => {
    const done = svc.unpublish('c1', 'Oyun');
    confirm.close(false);
    expect(await done).toBeFalse();
    http.expectNone('/api/contents/c1/unpublish');
  });

  it('silme onayında durumu açıklar ve gerekçeyle siler', async () => {
    const done = svc.remove('c3', 'Oyun', 'Published');
    expect(confirm.current()?.text).toContain('yayından da kalkar');
    expect(confirm.current()?.text).toContain('Yazara bildirim');
    confirm.reason.set(' telif ');
    confirm.close(true);
    await tick();
    const req = http.expectOne('/api/contents/c3');
    expect(req.request.method).toBe('DELETE');
    expect(req.request.body).toEqual({ reason: 'telif' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(await done).toBeTrue();
  });

  it('silme reddedilirse false döner', async () => {
    const done = svc.remove('c3', 'Oyun', 'Rejected');
    confirm.close(true);
    await tick();
    http.expectOne('/api/contents/c3').flush(null, { status: 403, statusText: 'Forbidden' });
    expect(await done).toBeFalse();
  });

  it('sunucu reddederse false döner', async () => {
    const done = svc.republish('c2', 'Oyun');
    confirm.close(true);
    await tick();
    http.expectOne('/api/contents/c2/republish').flush({ error: 'durum uygun değil' }, { status: 409, statusText: 'Conflict' });
    expect(await done).toBeFalse();
  });
});
