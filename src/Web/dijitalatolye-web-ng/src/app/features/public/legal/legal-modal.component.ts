import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, input, output } from '@angular/core';
import { IconDirective } from '@shared/ui/icon.directive';
import { LEGAL_DOCS, LegalKey } from './legal-docs';
import { LegalDocComponent } from './legal-doc.component';

/** Prototipteki legalModal(key): sözleşme metnini pencerede gösterir (Esc / arka plan tıklaması ile kapanır). */
@Component({
  selector: 'da-legal-modal',
  standalone: true,
  imports: [IconDirective, LegalDocComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="modal-backdrop" (mousedown)="$event.target === $event.currentTarget && closed.emit()" (keydown.escape)="closed.emit()">
      <div class="modal legal-modal" role="dialog" aria-modal="true" [attr.aria-label]="title()">
        <div class="modal-head"><h2>{{ title() }}</h2><button type="button" class="icon-btn" aria-label="Kapat" (click)="closed.emit()"><svg daIcon="x"></svg></button></div>
        <div class="modal-body legal-doc"><da-legal-doc [doc]="doc()" /></div>
        <div class="modal-foot"><button #ok type="button" class="btn btn-primary" (click)="closed.emit()">Okudum</button></div>
      </div>
    </div>
  `,
})
export class LegalModalComponent {
  readonly doc = input.required<LegalKey>();
  readonly closed = output<void>();
  readonly title = computed(() => LEGAL_DOCS[this.doc()]?.title ?? '');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterNextRender(() => this.host.nativeElement.parentElement?.querySelector<HTMLButtonElement>('.modal-foot .btn')?.focus());
  }
}
