// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { FINCORE_PORTAL_CONFIG } from './core/fincore.tokens';

@Component({
  selector: 'fc-root',
  imports: [RouterOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <header>
        <h1>FinCore Portal · {{ config.bankName }} ({{ config.domain }})</h1>
        <nav aria-label="Navigasi FinCore">
          <a routerLink="/cif">Pencarian CIF</a> |
          <a routerLink="/transfer">Pemindahbukuan</a> |
          <a routerLink="/mutations">Antrean Mutasi</a>
        </nav>
      </header>
      <router-outlet />
    </main>
  `,
})
export class AppComponent {
  readonly config = inject(FINCORE_PORTAL_CONFIG);
}
