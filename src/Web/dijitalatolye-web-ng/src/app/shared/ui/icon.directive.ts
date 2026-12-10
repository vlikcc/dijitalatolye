import { Directive, ElementRef, effect, inject, input } from '@angular/core';
import { ICON_PATHS, IconName } from './icon-paths';

/**
 * Prototipteki `icon(name)` yardımcısının Angular karşılığı:
 *   <svg daIcon="search"></svg>  →  <svg class="ic" viewBox="0 0 24 24" ...>yollar</svg>
 * DOM çıktısı prototiple aynı olduğundan src/atolye.css'teki `.ic` seçicileri olduğu gibi çalışır.
 */
@Directive({
  selector: 'svg[daIcon]',
  standalone: true,
  host: {
    class: 'ic',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  },
})
export class IconDirective {
  readonly daIcon = input.required<IconName>();
  private readonly el = inject<ElementRef<SVGElement>>(ElementRef);

  constructor() {
    effect(() => {
      // Sabit, kod içi SVG yolları — kullanıcı girdisi değildir.
      this.el.nativeElement.innerHTML = ICON_PATHS[this.daIcon()] ?? '';
    });
  }
}
