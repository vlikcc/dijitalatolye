import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '@core/api/api.service';
import { ConfirmService } from './confirm.service';
import { ToastService } from './toast.service';

/** Editör/admin: yayındaki içeriği yayından kaldırma ve yeniden yayına alma (onay + bildirim mesajı). */
@Injectable({ providedIn: 'root' })
export class PublicationService {
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  /** Onay alır ve içeriği yayından kaldırır; başarılıysa true. */
  async unpublish(id: string, title: string): Promise<boolean> {
    const reason = await this.confirm.askWithReason({
      title: 'Yayından kaldır',
      text: `"${title}" katalogdan ve aramadan kaldırılacak, oynatma bağlantısı kapanacak. Yazara bildirim gönderilir.`,
      okText: 'Yayından kaldır',
      danger: true,
      reason: { label: 'Gerekçe (yazara iletilir, isteğe bağlı)', placeholder: 'Örn. içerikte hatalı bilgi var', maxLength: 500 },
    });
    if (reason === null) return false;
    try {
      await firstValueFrom(this.api.post(`/contents/${id}/unpublish`, { reason: reason || null }));
      this.toast.show('İçerik yayından kaldırıldı.', 'success');
      return true;
    } catch (e) {
      this.toast.show(errorText(e, 'İçerik yayından kaldırılamadı.'), 'error');
      return false;
    }
  }

  /** Onay alır ve yayından kaldırılmış içeriği yeniden yayına alır; başarılıysa true. */
  async republish(id: string, title: string): Promise<boolean> {
    const ok = await this.confirm.ask({
      title: 'Yeniden yayınla',
      text: `"${title}" yeniden katalogda ve aramada görünecek.`,
      okText: 'Yeniden yayınla',
    });
    if (!ok) return false;
    try {
      await firstValueFrom(this.api.post(`/contents/${id}/republish`, {}));
      this.toast.show('İçerik yeniden yayında.', 'success');
      return true;
    } catch (e) {
      this.toast.show(errorText(e, 'İçerik yeniden yayınlanamadı.'), 'error');
      return false;
    }
  }
}

function errorText(e: unknown, fallback: string): string {
  const err = (e as { error?: { error?: string } })?.error?.error;
  return typeof err === 'string' && err ? err : fallback;
}
