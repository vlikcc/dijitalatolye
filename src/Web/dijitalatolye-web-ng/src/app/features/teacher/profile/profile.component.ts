import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '@core/api/api.service';
import { AuthStore } from '@core/auth/auth.store';
import { StudioCredential, StudioService, studioErrorMessage } from '@core/api/studio.service';
import { AccountSideComponent } from '@layouts/shell/account-side.component';
import { IconDirective } from '@shared/ui/icon.directive';
import { ConfirmService } from '@shared/ui/confirm.service';
import { ToastService } from '@shared/ui/toast.service';

interface UserProfile {
  displayName?: string | null;
  fullName?: string | null;
  bio?: string | null;
  subject?: string | null;
  schoolName?: string | null;
  city?: string | null;
}

const ROLE_LABELS: Record<string, string> = { Teacher: 'Öğretmen', Student: 'Öğrenci', Editor: 'Editör', Admin: 'Yönetici', SuperAdmin: 'Yönetici' };
const BIO_MAX = 500;

/** Prototipteki AccountPages.profile — Profilim. */
@Component({
  selector: 'da-profile',
  standalone: true,
  imports: [FormsModule, AccountSideComponent, IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="layout">
      <div class="side-col">
        <da-account-side />
        <div class="profile-side-art"><img src="assets/atolye/profil.png" alt="Profil" /></div>
      </div>
      <div class="layout-main">
        <div class="page-banner"><div class="pb-text"><h1>Profilim</h1><p>Kişisel bilgilerinizi buradan yönetebilirsiniz.</p></div><img class="pb-art" src="assets/atolye/banner.png" alt="" /></div>
        <form novalidate (ngSubmit)="onSubmit()">
          <div class="profile-grid">
            <section class="card pad form"><h2 class="h-card">Kişisel Bilgiler</h2>
              <p class="form-error" role="alert" [hidden]="!error()">{{ error() }}</p>
              <div class="two">
                <label class="fld"><span>Adınız</span><span class="with-ic"><svg daIcon="user"></svg><input name="first" required autocomplete="given-name" [(ngModel)]="first" /></span></label>
                <label class="fld"><span>Soyadınız</span><span class="with-ic"><svg daIcon="user"></svg><input name="last" required autocomplete="family-name" [(ngModel)]="last" /></span></label>
              </div>
              <div class="two">
                <label class="fld"><span>E-posta Adresi</span><span class="with-ic"><svg daIcon="mail"></svg><input name="email" type="email" [value]="email()" readonly aria-readonly="true" /></span></label>
                <label class="fld"><span>Şehir</span><span class="with-ic"><svg daIcon="pin"></svg><input name="city" autocomplete="address-level2" [(ngModel)]="city" /></span></label>
              </div>
              <div class="two">
                <label class="fld"><span>Rolünüz</span><span class="with-ic"><svg daIcon="briefcase"></svg><input name="role" [value]="roleLabel()" readonly aria-readonly="true" /></span></label>
                <label class="fld"><span>Okul Adı</span><span class="with-ic"><svg daIcon="building"></svg><input name="school" [(ngModel)]="school" /></span></label>
              </div>
              <div class="two">
                <label class="fld"><span>Branşınız</span><span class="with-ic"><svg daIcon="cap"></svg><input name="subject" placeholder="Örn. Fen Bilimleri" [(ngModel)]="subject" /></span></label>
              </div>
            </section>
            <div class="stack">
              <section class="card pad"><h2 class="h-card">Profil Fotoğrafı</h2><p class="muted">Profil fotoğrafı yükleme yakında eklenecek; şimdilik adınızın baş harfleri gösterilir.</p>
                <div class="photo-row"><span class="avatar" style="width:110px;height:110px;background:#8b5cf6;font-size:42px">{{ initials() }}</span></div>
              </section>
              <section class="card pad bio-card"><label class="fld"><span class="h-card">Biyografi</span>
                <textarea name="bio" rows="4" [attr.maxlength]="bioMax" [(ngModel)]="bio"></textarea><small class="counter">{{ bio.length }} / {{ bioMax }}</small></label></section>
            </div>
          </div>
          <div class="card actions-bar">
            <button type="button" class="btn btn-danger-outline" (click)="deleteAccount()"><svg daIcon="trash"></svg>Hesabı Sil</button>
            <span class="grow"></span>
            <button type="button" class="btn btn-ghost" (click)="reset()">İptal</button>
            <button type="submit" class="btn btn-primary" [disabled]="saving()"><svg daIcon="check"></svg>{{ saving() ? 'Kaydediliyor…' : 'Profil Güncelle' }}</button>
          </div>
        </form>

        @if (isTeacher()) {
          <section class="card pad form" aria-labelledby="evren-key-title">
            <h2 class="h-card" id="evren-key-title">Yapay Zekâ Anahtarım (EVREN)</h2>
            <p class="muted">AI Oyun Stüdyosu'nda platform anahtarı yerine kendi EVREN anahtarınızı kullanabilirsiniz; bu durumda platformun günlük
              üretim sınırı size uygulanmaz. Anahtar sunucuda şifreli saklanır ve size bir daha gösterilmez.
              <a href="https://evren.ssyz.org.tr/api-keys" target="_blank" rel="noopener">EVREN'den anahtar oluşturun ↗</a></p>
            @if (credential()?.hasKey) {
              <div class="file-chip"><svg daIcon="lock"></svg><span><b>Kayıtlı anahtar</b><small>••••{{ credential()!.last4 }}</small></span>
                <button type="button" class="btn btn-danger-outline btn-sm" [disabled]="keyBusy()" (click)="removeKey()">Anahtarı sil</button></div>
            }
            <div class="two">
              <label class="fld"><span>EVREN API anahtarı</span><span class="with-ic"><svg daIcon="lock"></svg>
                <input id="evren-key" type="password" autocomplete="off" name="evrenKey" [(ngModel)]="apiKey" [placeholder]="credential()?.hasKey ? 'Yeni anahtarla değiştir' : 'evren_…'" /></span></label>
              <div class="fld"><span>&nbsp;</span><button type="button" class="btn btn-primary" [disabled]="keyBusy() || apiKey.trim().length < 8" (click)="saveKey()">
                <svg daIcon="check"></svg>{{ keyBusy() ? 'Doğrulanıyor…' : 'Doğrula ve Kaydet' }}</button></div>
            </div>
            @if (keyMessage()) { <p [class]="keyError() ? 'form-error' : 'notice'" role="status">{{ keyMessage() }}</p> }
          </section>
        }
      </div>
    </div>
  `,
})
export class ProfileComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);
  private readonly studio = inject(StudioService);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  readonly bioMax = BIO_MAX;
  readonly email = computed(() => this.auth.email() ?? '');
  readonly isTeacher = this.auth.isTeacher;
  readonly roleLabel = computed(() => [...new Set(this.auth.roles().map((r) => ROLE_LABELS[r] ?? r))].join(', ') || '—');

  first = '';
  last = '';
  city = '';
  school = '';
  subject = '';
  bio = '';
  private loaded: UserProfile = {};
  readonly saving = signal(false);
  readonly error = signal('');
  readonly nameSig = signal('');
  readonly initials = computed(() => {
    const p = this.nameSig().split(/\s+/).filter(Boolean);
    const s = p.length ? (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')) : (this.email()[0] ?? '?');
    return s.toLocaleUpperCase('tr');
  });

  readonly credential = signal<StudioCredential | null>(null);
  readonly keyBusy = signal(false);
  readonly keyMessage = signal<string | null>(null);
  readonly keyError = signal(false);
  apiKey = '';

  ngOnInit(): void {
    this.api.get<UserProfile>('/users/me').subscribe({
      next: (p) => { this.loaded = p ?? {}; this.reset(); },
      error: () => this.reset(),
    });
    if (this.isTeacher()) this.studio.credential().subscribe({ next: (c) => this.credential.set(c) });
  }

  /** Formu sunucudaki son değerlere döndürür (prototipteki "İptal"). */
  reset(): void {
    const p = this.loaded;
    const full = (p.fullName || p.displayName || '').trim().replace(/\s+/g, ' ');
    const i = full.lastIndexOf(' ');
    this.first = i > 0 ? full.slice(0, i) : full;
    this.last = i > 0 ? full.slice(i + 1) : '';
    this.city = p.city ?? '';
    this.school = p.schoolName ?? '';
    this.subject = p.subject ?? '';
    this.bio = p.bio ?? '';
    this.nameSig.set(full);
    this.error.set('');
  }

  onSubmit(): void {
    const first = this.first.trim(), last = this.last.trim();
    if (!first || !last) { this.error.set('Ad ve soyad alanları zorunludur.'); return; }
    this.error.set('');
    this.saving.set(true);
    const full = `${first} ${last}`;
    // PUT /users/me gönderilmeyen alanları boşaltır; bu yüzden tüm profil alanları birlikte gönderilir.
    const body = { displayName: full, fullName: full, schoolName: this.school.trim() || null, bio: this.bio.slice(0, BIO_MAX), subject: this.subject.trim() || null, city: this.city.trim() || null };
    this.api.put('/users/me', body).subscribe({
      next: () => {
        this.loaded = { ...this.loaded, ...body };
        this.nameSig.set(full);
        this.saving.set(false);
        this.toast.show('Profiliniz güncellendi.', 'success');
      },
      error: () => { this.saving.set(false); this.error.set('Profil kaydedilemedi. Lütfen tekrar deneyin.'); },
    });
  }

  async deleteAccount(): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Hesabı sil', text: 'Hesap silme talebiniz KVKK süreciyle işlenir. Devam etmek için silme sayfasına yönlendirileceksiniz.', okText: 'Devam Et', danger: true });
    if (ok) this.router.navigate(['/account/delete']);
  }

  saveKey(): void {
    const key = this.apiKey.trim();
    if (key.length < 8) return;
    this.keyBusy.set(true);
    this.keyMessage.set(null);
    this.studio.saveCredential(key).subscribe({
      next: (c) => {
        this.credential.set(c);
        this.apiKey = '';
        this.keyError.set(false);
        this.keyMessage.set('Anahtar doğrulandı ve kaydedildi.');
        this.keyBusy.set(false);
      },
      error: (e) => {
        this.keyError.set(true);
        this.keyMessage.set(studioErrorMessage(e, 'Anahtar kaydedilemedi.'));
        this.keyBusy.set(false);
      },
    });
  }

  async removeKey(): Promise<void> {
    if (!(await this.confirm.ask({ title: 'Anahtarı sil', text: 'Kayıtlı EVREN anahtarınız silinsin mi?', okText: 'Sil', danger: true }))) return;
    this.keyBusy.set(true);
    this.studio.deleteCredential().subscribe({
      next: () => {
        this.credential.set({ hasKey: false });
        this.keyError.set(false);
        this.keyMessage.set('Anahtar silindi.');
        this.keyBusy.set(false);
      },
      error: (e) => {
        this.keyError.set(true);
        this.keyMessage.set(studioErrorMessage(e, 'Anahtar silinemedi.'));
        this.keyBusy.set(false);
      },
    });
  }
}
