// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FincoreOverlayService } from './core/fincore-overlay.service';
import { SchematicBlueprintService } from './core/schematic-blueprint.service';

@Component({
  selector: 'fc-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore · CLI Schematics, Builders &amp; CDK Overlay</h1>
      <p data-testid="overlay-state">{{ overlay.isOpen() ? 'Terbuka' : 'Tertutup' }}</p>
    </main>
  `,
})
export class AppComponent {
  readonly overlay = inject(FincoreOverlayService);
  readonly blueprint = inject(SchematicBlueprintService);
}
