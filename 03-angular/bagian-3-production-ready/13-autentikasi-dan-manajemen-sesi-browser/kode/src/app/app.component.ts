// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthSessionService } from './core/auth-session.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M13 · Autentikasi &amp; Single-Flight Refresh</h1>
      <p data-testid="auth-status">
        Status: {{ auth.isAuthenticated() ? 'AKTIF' : 'LOGOUT' }}
      </p>
      <button type="button" (click)="auth.clearSession()">Keluar</button>
    </main>
  `,
})
export class AppComponent {
  readonly auth = inject(AuthSessionService);
}
