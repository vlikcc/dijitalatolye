import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconDirective } from '@shared/ui/icon.directive';
import { LEGAL_DOCS, LEGAL_NAMES, LegalKey } from './legal-docs';
import { LegalDocComponent } from './legal-doc.component';

function scrollTo(host: ElementRef<HTMLElement>, id: string): void {
  host.nativeElement.querySelector<HTMLElement>('#' + id)?.scrollIntoView({ behavior: 'smooth' });
}

/** Prototipteki PublicPages.terms — "Hizmet Şartları ve Gizlilik Politikası": güncel sözleşmelerin tamamı. */
@Component({
  selector: 'da-terms',
  standalone: true,
  imports: [LegalDocComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container page narrow"><article class="card pad legal">
      <h1>Hizmet Şartları ve Gizlilik Politikası</h1>
      <nav class="toc" aria-label="Belgeler">
        @for (d of docs; track d.key) { <a href="#" (click)="$event.preventDefault(); go('doc-' + d.key)">{{ d.title }}</a> }
      </nav>
      @for (d of docs; track d.key) {
        <section class="legal-part" [id]="'doc-' + d.key"><h2>{{ d.title }}</h2><div class="legal-doc"><da-legal-doc [doc]="d.key" /></div></section>
      }
    </article></div>
  `,
})
export class TermsComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly docs = (Object.keys(LEGAL_DOCS) as LegalKey[]).map((key) => ({ key, title: LEGAL_DOCS[key].title }));
  go(id: string): void { scrollTo(this.host, id); }
}

/** Prototipteki PublicPages.legalPage — tek sözleşme sayfası (/agreements/:id). */
@Component({
  selector: 'da-agreement',
  standalone: true,
  imports: [RouterLink, LegalDocComponent, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (doc(); as d) {
      <div class="container page narrow"><article class="card pad legal">
        <nav class="toc">
          @for (k of keys; track k) { <a [routerLink]="['/agreements', k]" [class.active]="k === id()">{{ names[k] }}</a> }
        </nav>
        <h1>{{ d.title }}</h1>
        <div class="legal-doc"><da-legal-doc [doc]="key()" /></div>
      </article></div>
    } @else {
      <div class="container page"><div class="empty"><svg daIcon="sparkles"></svg><p>Belge bulunamadı.</p></div></div>
    }
  `,
})
export class AgreementComponent {
  /** Rota parametresi (withComponentInputBinding). */
  readonly id = input<string>('');
  readonly keys = Object.keys(LEGAL_DOCS) as LegalKey[];
  readonly names = LEGAL_NAMES;
  readonly key = computed(() => this.id() as LegalKey);
  readonly doc = computed(() => LEGAL_DOCS[this.key()] ?? null);
}

/** Prototipteki PublicPages.cookies — Çerez Politikası. */
@Component({
  selector: 'da-cookie-policy',
  standalone: true,
  imports: [RouterLink, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container page narrow"><article class="card pad legal">
      <h1>Çerez Politikası</h1><p class="muted">Son güncelleme: 24 Ekim 2026</p>
      <nav class="toc" aria-label="İçindekiler">
        @for (h of headings; track $index) { <a href="#" (click)="$event.preventDefault(); go('s' + $index)">{{ h }}</a> }
      </nav>
      <section id="s0"><h2>{{ headings[0] }}</h2>
        <p>Çerezler ve tarayıcı depolaması, bir web sitesinin ziyaretiniz sırasında cihazınıza küçük bilgiler kaydetmesini sağlar.</p>
      </section>
      <section id="s1"><h2>{{ headings[1] }}</h2>
        <table class="tbl"><thead><tr><th>Ad</th><th>Tür</th><th>Amaç</th><th>Süre</th></tr></thead><tbody>
          <tr><td>Oturum yenileme çerezi</td><td>Zorunlu (HttpOnly çerez)</td><td>Oturumunuzun güvenle sürdürülmesi</td><td>Oturum süresince</td></tr>
          <tr><td>da-session</td><td>Zorunlu (localStorage)</td><td>Bu tarayıcıda açık oturum olduğunu hatırlama</td><td>Çıkış yapana kadar</td></tr>
          <tr><td>dijitalatolye-cookie-consent</td><td>Zorunlu (localStorage)</td><td>Bu bildirimin kabulü</td><td>Siz silene kadar</td></tr>
        </tbody></table>
        <p>Sitede <b>analitik, reklam veya üçüncü taraf izleme çerezi kullanılmamaktadır.</b> Yazı tipleri sitenin kendi sunucusundan yüklenir.</p>
      </section>
      <section id="s2"><h2>{{ headings[2] }}</h2>
        <p>Zorunlu depolama sitenin çalışması için gereklidir ve kapatılamaz. Tarayıcı ayarlarınızdan site verilerini istediğiniz zaman silebilirsiniz.</p>
        <label class="check"><input type="checkbox" checked disabled /> Zorunlu depolama (her zaman açık)</label>
      </section>
      <section id="s3"><h2>{{ headings[3] }}</h2>
        <p>Sorularınız için <a routerLink="/contact">İletişim</a> sayfasını kullanabilirsiniz. Kişisel verilerinizle ilgili haklarınız için <a routerLink="/kvkk">KVKK ve Verilerim</a> sayfasını ziyaret edin.</p>
      </section>
      <p class="draft-note"><svg daIcon="info"></svg> Bu metin taslaktır; yayına çıkmadan önce mevzuat (KVKK vb.) ve gerçek veri işleme süreçleriyle uyumu hukuken kontrol edilmelidir.</p>
    </article></div>
  `,
})
export class CookiePolicyComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly headings = ['Çerez ve Tarayıcı Depolaması Nedir?', 'Kullandığımız Depolama Türleri', 'Tercihleriniz', 'İletişim'];
  go(id: string): void { scrollTo(this.host, id); }
}
