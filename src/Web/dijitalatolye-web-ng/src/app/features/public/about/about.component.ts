import { ChangeDetectionStrategy, Component, ElementRef, signal, viewChild } from '@angular/core';
import { IconDirective } from '@shared/ui/icon.directive';

/** Prototipteki PublicPages.about — Hakkımızda. */
@Component({
  selector: 'da-about',
  standalone: true,
  imports: [IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <section class="about-page">
      <div class="about-container">
        <div class="about-top-hero">
          <div class="about-hero-left">
            <h1 class="about-main-title">Hakkımızda</h1>
            <p class="about-hero-desc">
              Dijital Atölye; İzmir İl Millî Eğitim Müdürlüğü ile Bilim Eğitim ve Sanat Derneği iş birliğinde hayata geçirilen, öğretmenlerin mesleki birikimlerini ve yaratıcı fikirlerini nitelikli dijital eğitim içeriklerine dönüştürmeyi amaçlayan yeni nesil bir eğitim teknolojileri ve içerik geliştirme merkezidir. Kamu otoritesinin saha gücü ile sivil toplumun bilimsel, yenilikçi ve sanatsal vizyonunu aynı çatı altında buluşturan bu yapı, eğitimde dijital dönüşümün en güçlü öznesi olarak öğretmeni merkeze alır.
            </p>
            <p class="about-hero-desc">
              Günümüz dünyasında bilgiye erişim hızlanırken; pedagojik süzgeçten geçmiş, bilimsel olarak doğru ve estetik açıdan güçlü öğrenme materyallerine duyulan ihtiyaç her geçen gün artmaktadır. Dijital Atölye, öğretmenlerimizi dijital içeriklerin yalnızca kullanıcısı olmaktan çıkarıp bu dönüşümün doğrudan tasarımcısı ve öncüsü konumuna taşımak için kurulmuştur.
            </p>
            <button type="button" class="about-cta-btn" id="about-toggle-btn" [attr.aria-expanded]="more()" aria-controls="about-more-section" (click)="toggle()">
              <span>{{ more() ? 'Daha Az Bilgi' : 'Daha Fazla Bilgi' }}</span>
              <svg daIcon="chevronDown" [style.transform]="more() ? 'rotate(180deg)' : 'rotate(0deg)'"></svg>
            </button>
          </div>
          <div class="about-hero-art">
            <img src="assets/atolye/hakkmzd.png" alt="Dijital Atölye öğretmen ekibi">
            <div class="about-script-wrap">
              <p class="about-script-text about-script-wrap-text">Eğitimin Geleceğini<br>Öğretmenlerimizin Üretkenliğiyle Tasarlıyoruz</p>
              <svg class="about-script-swash" viewBox="0 0 260 18" aria-hidden="true">
                <path d="M4 13 Q 120 3 254 8" fill="none" stroke="url(#ab-swash)" stroke-width="3.2" stroke-linecap="round"/>
                <defs>
                  <linearGradient id="ab-swash" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35"/>
                    <stop offset="50%" stop-color="#38bdf8" stop-opacity="0.95"/>
                    <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.2"/>
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </div>
        </div>

        <div id="about-more-section" #moreSection class="about-more-section" [hidden]="!more()">
        <div class="about-cards-row about-cards-2" id="about-details">
          <article class="about-mvd-card">
            <div class="about-mvd-body">
              <h2>Misyonumuz</h2>
              <p>İzmir İl Millî Eğitim Müdürlüğü ile Bilim, Eğitim ve Sanat Derneği iş birliğiyle; öğretmenlerin mesleki birikimlerini, pedagojik deneyimlerini ve yaratıcılıklarını bilimsel temelli, estetik ve etkileşimli dijital eğitim içeriklerine dönüştürmelerini sağlamak. Öğretmenler arası ortak üretim kültürünü ve dijital yetkinlikleri güçlendirerek; yenilikçi eğitim uygulamalarını yaygınlaştırmak, öğrencilerin öğrenme deneyimlerini zenginleştiren nitelikli ve erişilebilir materyalleri eğitim ekosistemiyle buluşturmak.</p>
            </div>
          </article>

          <article class="about-mvd-card">
            <div class="about-mvd-body">
              <h2>Vizyonumuz</h2>
              <p>İzmir’den doğan kamu ve sivil toplum sinerjisiyle, Türkiye’nin eğitimde dijital dönüşümüne yön veren öncü ve referans içerik geliştirme merkezi olmak; öğretmen liderliğinde gelişen, yenilikçi ve sürdürülebilir bir dijital eğitim ekosistemi inşa etmek.</p>
            </div>
          </article>

        </div>

        <section class="about-mvd-card about-values-card">
          <div class="about-mvd-body">
            <h2>Değerlerimiz</h2>
            <ul class="about-values-grid">
              <li><div><b>Öğretmen Liderliği</b><p>Öğretmenlerin saha deneyimini, entelektüel birikimini ve yaratıcı potansiyelini dijital dönüşümün merkezinde konumlandırırız.</p></div></li>
              <li><div><b>Bilimsellik ve Pedagojik Nitelik</b><p>Üretilen her içeriğin bilimsel doğruluğunu, müfredata ve çağdaş pedagojik ilkelere uygunluğunu güvence altına alırız.</p></div></li>
              <li><div><b>Yenilikçilik ve Estetik</b><p>Gelişen eğitim teknolojilerini yakından izlemekle kalmaz; bilimi, eğitim tasarımını ve sanatsal estetiği harmanlayarak özgün öğrenme araçlarına dönüştürürüz.</p></div></li>
              <li><div><b>Kolektif Üretim ve İş Birliği</b><p>Kamu ve sivil toplum gücünü birleştirir; öğretmenler arası akran öğrenmesini, disiplinler arası çalışmayı ve paylaşım kültürünü büyütürüz.</p></div></li>
              <li><div><b>Kapsayıcılık ve Erişilebilirlik</b><p>Dijital öğrenme materyallerini, farklı öğrenme stillerine ve özel ihtiyaçlara sahip tüm öğrencilerin eşit fırsatlarla yararlanabileceği evrensel tasarım ilkeleriyle geliştiririz.</p></div></li>
              <li><div><b>Etik, Telif ve Veri Güvenliği</b><p>Fikri mülkiyet haklarını, öğretmen emeğini, kişisel verilerin gizliliğini ve akademik dürüstlüğü koruruz.</p></div></li>
              <li><div><b>Sürdürülebilirlik ve Ölçeklenebilirlik</b><p>Anlık çözümler yerine; güncellenebilir, uzun ömürlü ve Türkiye genelindeki eğitim ortamlarına uyarlanabilir modeller üretiriz.</p></div></li>
            </ul>
          </div>
        </section>

        <div class="about-bottom-split about-bottom-text">
          <div class="about-team-col">
            <div class="about-team-text">
              <h2>Nasıl Çalışıyoruz?</h2>
              <p>Dijital Atölye, farklı branşlardan öğretmenlerin, eğitim teknologlarının ve tasarım uzmanlarının bir araya geldiği disiplinler arası bir ortak üretim alanıdır. Atölyemizde fikir aşamasından son ürüne kadar tüm süreçler; bilimsel doğruluk, çağdaş pedagojik ilkeler, görsel estetik ve evrensel erişilebilirlik standartları doğrultusunda yürütülür.</p>
              <ul class="about-how-list">
                <li><span class="val-chk"><svg daIcon="check"></svg></span><div><b>Eğitim ve Mentorluk:</b> Öğretmenlerimizin dijital içerik üretimi, öğretim tasarımı ve güncel eğitim teknolojileri alanındaki yetkinliklerini uygulamalı atölyelerle destekleriz.</div></li>
                <li><span class="val-chk"><svg daIcon="check"></svg></span><div><b>Ortak Üretim ve Tasarım:</b> Sınıf içi deneyimleri; bilimsel yaklaşımlar ve sanatsal estetikle harmanlayarak etkileşimli, özgün ve öğrencinin merak duygusunu besleyen materyallere dönüştürürüz.</div></li>
                <li><span class="val-chk"><svg daIcon="check"></svg></span><div><b>Kalite Güvencesi ve Paylaşım:</b> Geliştirilen her içeriği pedagojik, bilimsel ve teknik incelemeden geçirerek tüm eğitim paydaşlarının güvenle kullanabileceği açık ve erişilebilir bir havuzda buluştururuz.</div></li>
              </ul>
            </div>
          </div>

          <div class="about-what-col">
            <div class="about-what-text">
              <h2>İzmir’den Türkiye’ye Uzanan Bir Eğitim Ekosistemi</h2>
              <p>İzmir’in güçlü eğitim kültüründen doğan Dijital Atölye, yerel düzeyde başlattığı bu kolektif üretim hareketini ulusal ölçekte örnek alınan, sürdürülebilir bir modele dönüştürmeyi hedefler. Üretilen her bir dijital materyal; farklı öğrenme stillerine sahip öğrencilerin nitelikli eğitime fırsat eşitliği çerçevesinde ulaşmasına hizmet ederken, öğretmenler arası dayanışma ve paylaşım kültürünü de kalıcı hale getirir.</p>
              <p class="about-team-quote">Telif haklarına, öğretmen emeğine, veri güvenliğine ve akademik dürüstlüğe tavizsiz bağlılığıyla Dijital Atölye; sınıflardaki deneyimi dijital dünyaya taşıyan, geleceğin öğrenme ortamlarını bugünden inşa eden yaşayan bir eğitim laboratuvarıdır.</p>
            </div>
          </div>
        </div>
        </div>
      </div>
    </section>
  `,
})
export class AboutComponent {
  readonly more = signal(false);
  private readonly moreSection = viewChild<ElementRef<HTMLElement>>('moreSection');

  toggle(): void {
    const open = !this.more();
    this.more.set(open);
    if (open) setTimeout(() => this.moreSection()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }
}
