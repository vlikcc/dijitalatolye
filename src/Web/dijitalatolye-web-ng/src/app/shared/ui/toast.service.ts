import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';
import { IconDirective } from './icon.directive';

export type ToastKind = 'info' | 'success' | 'error';
interface Toast { id: number; msg: string; kind: ToastKind; out: boolean; }

/** Prototipteki UI.toast: sağ altta 3,2 sn görünen kısa bildirim. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly items = signal<Toast[]>([]);
  private seq = 0;

  show(msg: string, kind: ToastKind = 'info'): void {
    const id = ++this.seq;
    this.items.update((l) => [...l, { id, msg, kind, out: false }]);
    setTimeout(() => this.items.update((l) => l.map((t) => (t.id === id ? { ...t, out: true } : t))), 3200);
    setTimeout(() => this.items.update((l) => l.filter((t) => t.id !== id)), 3600);
  }
}

@Component({
  selector: 'da-toast-host',
  standalone: true,
  imports: [IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div id="toast-root" aria-live="polite">
      @for (t of toasts.items(); track t.id) {
        <div class="toast toast-{{ t.kind }}" [class.out]="t.out">
          <svg [daIcon]="t.kind === 'success' ? 'check' : t.kind === 'error' ? 'alert' : 'info'"></svg><span>{{ t.msg }}</span>
        </div>
      }
    </div>
  `,
})
export class ToastHostComponent {
  readonly toasts = inject(ToastService);
}
