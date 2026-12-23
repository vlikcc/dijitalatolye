import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, effect, inject, input, viewChild } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '@core/api/api.service';
import { IconDirective } from './icon.directive';

/** İçerik (iframe) → host arasındaki postMessage sözleşmesi. da-sdk.js bu mesajları üretir. */
interface ContentTrackMessage {
  app: 'dijitalatolye';
  type: 'progress' | 'complete' | 'score';
  outcomeCode?: string;
  score?: number;
  durationSeconds?: number;
}

/**
 * Prototipteki Viewers.frame: izole iframe oynatıcı (`.player`).
 * Oyunların kendi tam ekran düğmesi vardır; bizimki yalnızca diğer türlerde gösterilir.
 * Oynatma, ilerleme ve tamamlama olaylarını Analytics servisine iletir.
 */
@Component({
  selector: 'da-player',
  standalone: true,
  imports: [IconDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="player" #box>
      <!-- GÜVENLİK: İçerik /cdn üzerinden uygulamayla AYNI origin'de servis edilir. Bu yüzden
           sandbox'a allow-same-origin EKLENMEZ; aksi halde güvenilmeyen öğretmen HTML'i uygulamanın
           depolamasına erişebilirdi. allow-scripts ile içerik opaque origin'de çalışır;
           ilerleme bildirimi postMessage (da-sdk.js) ile yapılır. -->
      <iframe #frame class="player-frame" [src]="src()" sandbox="allow-scripts" allow="fullscreen" referrerpolicy="no-referrer" [title]="title() + ' oynatıcı'"></iframe>
      @if (type() && type() !== 'Game') {
        <button type="button" class="icon-btn player-fs" aria-label="Tam ekran" (click)="fullscreen()"><svg daIcon="maximize"></svg></button>
      }
    </div>
  `,
})
export class PlayerComponent implements OnDestroy {
  readonly slug = input.required<string>();
  readonly contentId = input<string | null>(null);
  readonly title = input('');
  readonly type = input<string | null | undefined>(null);
  /** false ise oynatma olayları gönderilmez (ör. editör önizlemesi). */
  readonly track = input(true);

  private readonly api = inject(ApiService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');
  private readonly box = viewChild<ElementRef<HTMLElement>>('box');

  readonly src = computed<SafeResourceUrl>(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(`/api/contents/by-slug/${encodeURIComponent(this.slug())}/play`));

  private startTime = Date.now();
  private trackedId: string | null = null;
  private completedFromContent = false;
  private readonly messageHandler = (e: MessageEvent) => this.onContentMessage(e);

  constructor() {
    window.addEventListener('message', this.messageHandler);
    effect(() => {
      const id = this.contentId();
      if (!this.track() || !id || id === this.trackedId) return;
      this.finish();
      this.trackedId = id;
      this.startTime = Date.now();
      this.completedFromContent = false;
      this.api.post('/analytics/events', { contentId: id, type: 'Play', durationSeconds: 0, source: 'web' }).subscribe();
    });
  }

  fullscreen(): void {
    const el = this.box()?.nativeElement;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    else el.requestFullscreen?.().catch(() => undefined);
  }

  ngOnDestroy(): void {
    window.removeEventListener('message', this.messageHandler);
    this.finish();
  }

  /** İçerik açıkça "complete" göndermediyse süreyle Complete olayı yazılır (eski davranış). */
  private finish(): void {
    if (!this.trackedId || this.completedFromContent) return;
    const durationSeconds = Math.round((Date.now() - this.startTime) / 1000);
    this.api.post('/analytics/events', { contentId: this.trackedId, type: 'Complete', durationSeconds, source: 'web' }).subscribe();
    this.trackedId = null;
  }

  /** İçerikten gelen track mesajlarını doğrulayıp Analytics'e iletir. */
  private onContentMessage(e: MessageEvent): void {
    if (!this.trackedId) return;
    // Yalnızca bizim iframe'imizden gelen, doğru işarete sahip mesajlar kabul edilir.
    if (e.source !== this.frame()?.nativeElement.contentWindow) return;
    const msg = e.data as ContentTrackMessage | null;
    if (!msg || msg.app !== 'dijitalatolye') return;

    let type: 'Progress' | 'Complete';
    switch (msg.type) {
      case 'complete': type = 'Complete'; this.completedFromContent = true; break;
      case 'progress':
      case 'score': type = 'Progress'; break;
      default: return;
    }

    this.api.post('/analytics/events', {
      contentId: this.trackedId,
      type,
      durationSeconds: typeof msg.durationSeconds === 'number' ? Math.round(msg.durationSeconds) : undefined,
      score: typeof msg.score === 'number' ? msg.score : undefined,
      outcomeCode: typeof msg.outcomeCode === 'string' ? msg.outcomeCode : undefined,
      source: 'content',
    }).subscribe();
  }
}
