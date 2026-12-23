import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '@core/api/api.service';
import { IconDirective } from '@shared/ui/icon.directive';
import { PlayerComponent } from '@shared/ui/player.component';
import { SearchDoc } from '@shared/ui/search';

/** Tam sayfa oynatma (ödev bağlantıları vb. için). İçerik detayındaki oynatıcıyla aynı bileşeni kullanır. */
@Component({
  selector: 'da-play',
  standalone: true,
  imports: [RouterLink, IconDirective, PlayerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container page">
      <a class="back-link" [routerLink]="['/contents', slug()]"><svg daIcon="arrowLeft"></svg>İçerik sayfasına dön</a>
      <div class="page-head"><h1>{{ title() || slug() }}</h1></div>
      <section class="card view-main">
        <da-player [slug]="slug()" [contentId]="contentId()" [title]="title() || slug()" [type]="type()" />
      </section>
    </div>
  `,
})
export class PlayComponent implements OnInit {
  /** Rota parametresi (withComponentInputBinding). */
  readonly slug = input('');

  private readonly api = inject(ApiService);
  readonly contentId = signal<string | null>(null);
  readonly title = signal('');
  readonly type = signal<string | null>(null);

  ngOnInit(): void {
    if (!this.slug()) return;
    this.api.get<SearchDoc>(`/search/contents/${encodeURIComponent(this.slug())}`).subscribe({
      next: (d) => { this.contentId.set(d?.contentId ?? d?.id ?? null); this.title.set(d?.title ?? ''); this.type.set(d?.type ?? null); },
    });
  }
}
