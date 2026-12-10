import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TypeKey } from './atolye';

/** Prototipteki UI.typeBadgeIcon — kartlardaki renkli tür ikonları (oyun kolu, e-kitap, ders sayfaları). */
@Component({
  selector: 'da-type-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    @switch (type()) {
      @case ('game') {
        <svg class="type-ic type-ic-game" viewBox="0 0 46 34" aria-hidden="true">
          <defs>
            <linearGradient id="g-game" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#a855f7"/><stop offset="55%" stop-color="#7c3aed"/><stop offset="100%" stop-color="#3b82f6"/>
            </linearGradient>
          </defs>
          <path fill="url(#g-game)" d="M12.5 4C7.2 4 3.5 8.5 2.4 14.8L1 23.2C0.3 27 3.1 30.5 7 30.5c2.5 0 4.7-1.3 6.1-3.5l2.8-4.5h14.2l2.8 4.5c1.4 2.2 3.6 3.5 6.1 3.5 3.9 0 6.7-3.5 6-7.3l-1.4-8.4C42.5 8.5 38.8 4 33.5 4h-21z"/>
          <path fill="#ffffff" d="M12 10h2.8v3.6h3.6v2.8h-3.6V20H12v-3.6H8.4v-2.8H12V10z"/>
          <circle cx="32.5" cy="11.2" r="1.8" fill="#ffffff"/><circle cx="36.3" cy="15" r="1.8" fill="#ffffff"/>
          <circle cx="28.7" cy="15" r="1.8" fill="#ffffff"/><circle cx="32.5" cy="18.8" r="1.8" fill="#ffffff"/>
        </svg>
      }
      @case ('ebook') {
        <svg class="type-ic type-ic-ebook" viewBox="0 0 100 106" aria-hidden="true">
          <defs>
            <linearGradient id="g-ebook" x1="0%" y1="35%" x2="100%" y2="65%">
              <stop offset="0%" stop-color="#a855f7"/><stop offset="48%" stop-color="#8b5cf6"/><stop offset="68%" stop-color="#4361ee"/><stop offset="100%" stop-color="#3b5bdb"/>
            </linearGradient>
            <linearGradient id="g-ebook-sub" x1="0%" y1="30%" x2="100%" y2="70%">
              <stop offset="0%" stop-color="#a855f7"/><stop offset="45%" stop-color="#8b5cf6"/><stop offset="70%" stop-color="#3b5bdb"/><stop offset="100%" stop-color="#364fc7"/>
            </linearGradient>
          </defs>
          <path fill="url(#g-ebook)" d="M26 0h64a10 10 0 0 1 10 10v64a10 10 0 0 1-10 10H54v22L20 82a9 9 0 0 1-4-7.5V10A10 10 0 0 1 26 0z"/>
          <path fill="#ffffff" d="M27 9h60a4 4 0 0 1 4 4v57a4 4 0 0 1-4 4H54V28L27 9z"/>
          <polygon fill="url(#g-ebook-sub)" points="46,17 87,17 87,22.5 50.5,22.5"/>
          <rect x="59.5" y="27.5" width="27.5" height="5.5" fill="url(#g-ebook-sub)"/>
          <rect x="59.5" y="42.5" width="27.5" height="26.5" rx="5.5" fill="url(#g-ebook-sub)"/>
          <path d="M41.5 29.5L8 42.2c-2.6 1-2.8 4.6-.3 5.9l7.7 4-10.2 13.7c-1.7 2.2-1.2 5.4 1.1 7l3.7 2.6c2.2 1.6 5.4 1.1 7-1.1L27.2 60.6l7 5.6c2.2 1.8 5.6.3 5.8-2.6l4.6-31.3c.3-2.3-2-4-4.1-2.8z" fill="#ffffff" stroke="url(#g-ebook)" stroke-width="6.5" stroke-linejoin="round"/>
        </svg>
      }
      @default {
        <svg class="type-ic type-ic-lesson" viewBox="0 0 40 38" aria-hidden="true">
          <defs>
            <linearGradient id="g-lesson" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#a855f7"/><stop offset="55%" stop-color="#7c3aed"/><stop offset="100%" stop-color="#4338ca"/>
            </linearGradient>
          </defs>
          <rect x="4" y="7" width="22" height="26" rx="3.5" transform="rotate(-12 15 20)" fill="#c084fc"/>
          <rect x="11" y="3" width="23" height="27" rx="4" fill="url(#g-lesson)"/>
          <rect x="15" y="8.5" width="10" height="2.5" rx="1" fill="#ffffff"/>
          <rect x="15" y="13.5" width="15" height="2.2" rx="1" fill="#ffffff"/>
          <rect x="15" y="18" width="15" height="2.2" rx="1" fill="#ffffff"/>
          <rect x="15" y="22.5" width="11" height="2.2" rx="1" fill="#ffffff"/>
        </svg>
      }
    }
  `,
})
export class TypeIconComponent {
  readonly type = input.required<TypeKey>();
}
