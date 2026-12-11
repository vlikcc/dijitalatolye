import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TeacherContentDetailComponent } from './teacher-content-detail.component';

describe('TeacherContentDetailComponent — editör notu', () => {
  let fixture: ComponentFixture<TeacherContentDetailComponent>;
  let http: HttpTestingController;

  const base = {
    id: 'c1',
    title: 'Pıtır\'ın Matematik Adaları',
    type: 'Game',
    subjects: ['Matematik'],
    gradeLevels: [2],
    outcomeCodes: [],
    tags: [],
    createdAtUtc: '2026-12-10T18:12:00Z',
    updatedAtUtc: '2026-12-10T18:16:00Z',
  };

  function load(content: Record<string, unknown>): HTMLElement {
    TestBed.configureTestingModule({
      imports: [TeacherContentDetailComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'c1' }) } } },
      ],
    });
    fixture = TestBed.createComponent(TeacherContentDetailComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/contents/c1').flush({ ...base, ...content });
    for (const req of http.match(() => true)) req.flush({});
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  afterEach(() => http.verify());

  it('revizyon istendiğinde editörün notunu gösterir', () => {
    const el = load({ state: 'RevisionRequested', editorNote: 'Ses çok yüksek.\nGiriş ekranını sadeleştirin.' });

    const box = el.querySelector('.editor-note')!;
    expect(box.textContent).toContain('Editörün revizyon notu');
    expect(box.querySelector('.editor-note-text')!.textContent).toBe('Ses çok yüksek.\nGiriş ekranını sadeleştirin.');
  });

  it('revizyon isteğinde not yoksa bunu belirtir', () => {
    const el = load({ state: 'RevisionRequested', editorNote: null });

    expect(el.querySelector('.editor-note-text')!.textContent).toContain('not bırakmadı');
  });

  it('revize edilirken (taslak) not görünmeye devam eder', () => {
    const el = load({ state: 'Draft', editorNote: 'Ses çok yüksek.' });

    expect(el.querySelector('.editor-note')!.textContent).toContain('Ses çok yüksek.');
  });

  it('reddedilen içerikte red gerekçesi olarak gösterilir', () => {
    const el = load({ state: 'Rejected', editorNote: 'Kazanımla ilgisi yok.' });

    const box = el.querySelector('.editor-note')!;
    expect(box.textContent).toContain('Editörün red gerekçesi');
    expect(box.textContent).toContain('Kazanımla ilgisi yok.');
  });

  it('notsuz taslakta ve yayındaki içerikte kutu gösterilmez', () => {
    expect(load({ state: 'Draft', editorNote: null }).querySelector('.editor-note')).toBeNull();
  });

  it('yayındaki içerikte kutu gösterilmez', () => {
    expect(load({ state: 'Published', editorNote: 'eski not' }).querySelector('.editor-note')).toBeNull();
  });
});
