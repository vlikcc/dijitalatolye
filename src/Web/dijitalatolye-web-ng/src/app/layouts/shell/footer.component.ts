import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconDirective } from '@shared/ui/icon.directive';
import { ToastService } from '@shared/ui/toast.service';

/** Prototipteki UI.renderFooter — alt bilgi (`.footer`). */
@Component({
  selector: 'da-footer',
  standalone: true,
  imports: [RouterLink, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <footer id="footer" class="footer">
      <div class="footer-inner">
        <div class="f-brand">
          <a class="brand" routerLink="/"><img src="assets/atolye/logo.png" alt="" /><span>Dijital Atölye</span></a>
          <p>Dijital içeriklerle daha iyi yarınlara!</p>
          <div class="socials">
            <a href="#" aria-label="Facebook" (click)="soon($event)"><svg daIcon="facebook"></svg></a>
            <a href="#" aria-label="X" (click)="soon($event)"><svg daIcon="xlogo"></svg></a>
            <a href="#" aria-label="LinkedIn" (click)="soon($event)"><svg daIcon="linkedin"></svg></a>
            <a href="#" aria-label="Instagram" (click)="soon($event)"><svg daIcon="instagram"></svg></a>
          </div>
        </div>
        <div>
          <h3>Destek Olanlar</h3>
          <a href="https://izmir.meb.gov.tr" target="_blank" rel="noopener">İzmir İl Millî Eğitim Müdürlüğü</a>
          <a href="https://www.instagram.com/b_e_s_de/?hl=tr" target="_blank" rel="noopener">Bilim, Eğitim ve Sanat Derneği</a>
        </div>
        <div><h3>Linkler</h3><a routerLink="/developers">İçerik Geliştiriciler</a><a routerLink="/contact">İletişim</a></div>
        <div><h3>Sözleşmeler</h3><a routerLink="/terms">Hizmet Şartları ve Gizlilik Politikası</a><a routerLink="/cookie-policy">Çerez Politikası</a></div>
      </div>
      <div class="footer-bottom"><span>© {{ year }} Dijital Atölye</span><a class="link-btn" routerLink="/kvkk">KVKK ve Verilerim</a></div>
    </footer>
  `,
})
export class FooterComponent {
  private readonly toast = inject(ToastService);
  readonly year = new Date().getFullYear();

  soon(e: Event): void {
    e.preventDefault();
    this.toast.show('Sosyal medya hesap bağlantıları yayın öncesi eklenecek.');
  }
}
