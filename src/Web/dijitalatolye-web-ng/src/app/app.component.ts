import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastHostComponent } from '@shared/ui/toast.service';
import { ConfirmHostComponent } from '@shared/ui/confirm.service';

@Component({
  selector: 'da-root',
  standalone: true,
  imports: [RouterOutlet, ToastHostComponent, ConfirmHostComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<router-outlet /><div id="modal-root"><da-confirm-host /></div><da-toast-host />`,
})
export class AppComponent {}
