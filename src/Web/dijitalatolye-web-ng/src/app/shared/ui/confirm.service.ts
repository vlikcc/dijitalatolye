import { ChangeDetectionStrategy, Component, ElementRef, Injectable, effect, inject, signal, viewChild } from '@angular/core';
import { IconDirective } from './icon.directive';

/** Onay penceresinde isteğe bağlı gerekçe alanı. */
export interface ReasonField { label: string; placeholder?: string; maxLength?: number; }
export interface ConfirmOptions { title: string; text: string; okText?: string; danger?: boolean; reason?: ReasonField; }
interface Pending extends ConfirmOptions { resolve: (ok: boolean) => void; }

/** Prototipteki UI.confirmDialog — onay penceresi (`.modal.modal-sm`). */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly current = signal<Pending | null>(null);
  /** Gerekçe alanının anlık değeri (yalnızca `reason` verilen pencerelerde). */
  readonly reason = signal('');

  ask(opts: ConfirmOptions): Promise<boolean> {
    this.current()?.resolve(false);
    this.reason.set('');
    return new Promise((resolve) => this.current.set({ ...opts, resolve }));
  }

  /** Gerekçe alanlı onay: vazgeçilirse null, onaylanırsa kırpılmış gerekçe (boş olabilir). */
  async askWithReason(opts: ConfirmOptions & { reason: ReasonField }): Promise<string | null> {
    const ok = await this.ask(opts);
    return ok ? this.reason().trim() : null;
  }

  close(ok: boolean): void {
    const c = this.current();
    this.current.set(null);
    c?.resolve(ok);
  }
}

@Component({
  selector: 'da-confirm-host',
  standalone: true,
  imports: [IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (svc.current(); as c) {
      <div class="modal-backdrop" (mousedown)="$event.target === $event.currentTarget && svc.close(false)" (keydown.escape)="svc.close(false)">
        <div class="modal modal-sm" role="dialog" aria-modal="true" [attr.aria-label]="c.title">
          <div class="modal-head"><h2>{{ c.title }}</h2><button type="button" class="icon-btn" aria-label="Kapat" (click)="svc.close(false)"><svg daIcon="x"></svg></button></div>
          <div class="modal-body">
            <p>{{ c.text }}</p>
            @if (c.reason; as r) {
              <label class="fld"><span>{{ r.label }}</span>
                <textarea #reasonBox rows="3" [attr.maxlength]="r.maxLength ?? 500" [attr.placeholder]="r.placeholder ?? ''"
                  [value]="svc.reason()" (input)="svc.reason.set($any($event.target).value)"></textarea></label>
            }
          </div>
          <div class="modal-foot">
            <button type="button" class="btn btn-ghost" (click)="svc.close(false)">Vazgeç</button>
            <button #ok type="button" class="btn" [class.btn-danger]="c.danger" [class.btn-primary]="!c.danger" (click)="svc.close(true)">{{ c.okText || 'Onayla' }}</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmHostComponent {
  readonly svc = inject(ConfirmService);
  private readonly ok = viewChild<ElementRef<HTMLButtonElement>>('ok');
  private readonly reasonBox = viewChild<ElementRef<HTMLTextAreaElement>>('reasonBox');

  constructor() {
    // Gerekçe alanı varsa odak oraya, yoksa onay düğmesine gider.
    effect(() => {
      const el = this.reasonBox() ?? this.ok();
      if (el) setTimeout(() => el.nativeElement.focus(), 30);
    });
  }
}
