import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Prototipteki authShell(inner): solda görsel, sağda logolu form kartı (`.auth-card`). */
@Component({
  selector: 'da-auth-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="auth-wrap"><div class="auth-card">
      <div class="auth-art"><img src="assets/atolye/login-art.jpg" alt="Öğrenmenin En Eğlenceli Hâli — kız ve robot, ağaç ev önünde" /></div>
      <div class="auth-form"><span class="puzzle pz1"></span><span class="puzzle pz2"></span>
        <img class="auth-logo" src="assets/atolye/logo.png" alt="Dijital Atölye logosu" /><ng-content /></div>
    </div></div>
  `,
})
export class AuthShellComponent {}
