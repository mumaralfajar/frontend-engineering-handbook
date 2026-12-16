// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RuntimeConfigService } from './core/runtime-config.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M22 · Docker &amp; Runtime Config</h1>
      @if (runtime.config(); as cfg) {
        <p data-testid="env-info">
          {{ cfg.environment }} · {{ cfg.apiBaseUrl }} · {{ cfg.branchRegion }}
        </p>
      }
    </main>
  `,
})
export class AppComponent {
  readonly runtime = inject(RuntimeConfigService);
}
