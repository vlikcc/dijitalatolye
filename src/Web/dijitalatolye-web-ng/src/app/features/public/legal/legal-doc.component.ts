import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LEGAL_DOCS, LegalKey } from './legal-docs';

interface Para { pre: string; bold: string; rest: string; }

/**
 * Prototipteki legalHtml(key): "2.1. Başlık: metin" veya "Tanım: açıklama" biçimindeki
 * paragraflarda baş kısmı kalın yazar. Metin düz metin olarak basılır (HTML yorumlanmaz).
 */
function para(p: string): Para {
  const m = p.match(/^((?:\d+\.\d+\.|[a-zçğ]\))\s*)?([^.:;]{1,45}:)\s(.*)$/);
  if (m && !/^\d/.test(m[2])) return { pre: m[1] ?? '', bold: m[2], rest: ' ' + m[3] };
  const n = p.match(/^(\d+\.\d+\.|[a-zçğ]\))\s(.*)$/);
  return n ? { pre: '', bold: n[1], rest: ' ' + n[2] } : { pre: '', bold: '', rest: p };
}

@Component({
  selector: 'da-legal-doc',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    @for (s of secs(); track $index) {
      <section>
        <h3>{{ s.h }}</h3>
        @for (p of s.p; track $index) {
          <p>{{ p.pre }}@if (p.bold) {<b>{{ p.bold }}</b>}{{ p.rest }}</p>
        }
      </section>
    }
  `,
})
export class LegalDocComponent {
  readonly doc = input.required<LegalKey>();
  readonly secs = computed(() => (LEGAL_DOCS[this.doc()]?.secs ?? []).map((s) => ({ h: s.h, p: s.p.map(para) })));
}
