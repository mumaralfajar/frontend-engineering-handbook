// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MigrationReadinessService } from './core/migration-readiness.service';
import { MigratedAccountCardComponent } from './shared/migrated-account-card.component';

@Component({
  selector: 'fc-root',
  standalone: true,
  imports: [MigratedAccountCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore · Migrasi Standalone, Signals &amp; Zoneless</h1>
      <fc-migrated-account-card [accountName]="accountName()" [balanceIdr]="150000000" />
      <p data-testid="score">Skor Kesiapan: {{ report.scorePercent }}%</p>
    </main>
  `,
})
export class AppComponent {
  private readonly auditor = inject(MigrationReadinessService);
  readonly accountName = signal('PT Maju Jaya');
  readonly report = this.auditor.auditMigrationSource(
    'standalone: true, changeDetection: ChangeDetectionStrategy.OnPush'
  );
}
