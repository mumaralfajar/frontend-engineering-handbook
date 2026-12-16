// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'fc-root',
  imports: [RouterOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <nav aria-label="Navigasi FinCore">
        <a routerLink="/customers">Nasabah</a> |
        <a routerLink="/transfers">Transfer</a>
      </nav>
      <router-outlet />
    </main>
  `,
})
export class AppComponent {}
