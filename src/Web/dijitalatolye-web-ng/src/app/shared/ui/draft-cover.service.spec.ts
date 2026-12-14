import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DraftCoverService } from './draft-cover.service';

describe('DraftCoverService', () => {
  let svc: DraftCoverService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    svc = TestBed.inject(DraftCoverService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('paketteki kapağın imzalı URL’ini döndürür', () => {
    let got: string | null | undefined;
    svc.url('abc').subscribe((u) => (got = u));
    http.expectOne('/api/contents/abc/draft-cover-url').flush({ url: 'https://minio/x?sig=1' });
    expect(got).toBe('https://minio/x?sig=1');
  });

  it('kapak yoksa (404) hata vermeden null döndürür', () => {
    let got: string | null | undefined;
    svc.url('abc').subscribe((u) => (got = u));
    http.expectOne('/api/contents/abc/draft-cover-url').flush(null, { status: 404, statusText: 'Not Found' });
    expect(got).toBeNull();
  });
});
