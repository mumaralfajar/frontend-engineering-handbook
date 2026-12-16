// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TelemetryService } from './core/telemetry.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M17 · Global ErrorHandler &amp; OpenTelemetry Trace</h1>
      <p data-testid="log-count">Log terekam: {{ telemetry.logs().length }}</p>
    </main>
  `,
})
export class AppComponent {
  readonly telemetry = inject(TelemetryService);
}
