// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Portal · {{ bankName() }}</h1>
      <p data-testid="branch-summary">
        Cabang: {{ branchCode() }} · Antrean aktif: {{ activeQueue() }} ({{ queueLabel() }})
      </p>
      <button type="button" (click)="addTicket()">Tambah Antrean</button>
    </main>
  `,
})
export class AppComponent {
  readonly bankName = signal('Bank Nusantara Digital');
  readonly branchCode = signal('JKT-01');
  readonly activeQueue = signal(3);
  readonly queueLabel = computed(() =>
    this.activeQueue() >= 5 ? 'Padat' : 'Normal'
  );

  addTicket(): void {
    this.activeQueue.update((n) => n + 1);
  }
}
