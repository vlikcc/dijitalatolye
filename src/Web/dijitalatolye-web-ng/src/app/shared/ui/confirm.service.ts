import { ChangeDetectionStrategy, Component, ElementRef, Injectable, effect, inject, signal, viewChild } from '@angular/core';
import { IconDirective } from './icon.directive';

export interface ConfirmOptions { title: string; text: string; okText?: string; danger?: boolean; }
interface Pending extends ConfirmOptions { resolve: (ok: boolean) => void; }

/** Prototipteki UI.confirmDialog — onay penceresi (`.modal.modal-sm`). */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly current = signal<Pending | null>(null);

  ask(opts: ConfirmOptions): Promise<boolean> {
    this.current()?.resolve(false);
    return new Promise((resolve) => this.current.set({ ...opts, resolve }));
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
          <div class="modal-body"><p>{{ c.text }}</p></div>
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

  constructor() {
    effect(() => {
      const el = this.ok();
      if (el) setTimeout(() => el.nativeElement.focus(), 30);
    });
  }
}
