// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ApprovalWorkflowService } from './core/approval-workflow.service';
import { DynamicFormBuilderService } from './core/dynamic-form-builder.service';
import {
  EnterpriseGridComponent,
  type EnterpriseGridRow,
} from './shared/enterprise-grid.component';

@Component({
  selector: 'fc-root',
  standalone: true,
  imports: [ReactiveFormsModule, EnterpriseGridComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore · Dynamic Forms, Approval FSM &amp; Enterprise Grid</h1>
      <p data-testid="stage">{{ workflow.record().stage }}</p>
      <fc-enterprise-grid [rows]="rows()" />
    </main>
  `,
})
export class AppComponent {
  readonly workflow = inject(ApprovalWorkflowService);
  private readonly formBuilder = inject(DynamicFormBuilderService);
  readonly productForm = this.formBuilder.buildFormGroup([
    { key: 'tenorBulan', required: true, min: 3, initialValue: 12 },
  ]);
  readonly rows = signal<readonly EnterpriseGridRow[]>([
    { cifId: 'CIF-101', customerName: 'Siti Rahma', amountIdr: 5000000, stage: 'draft' },
    { cifId: 'CIF-102', customerName: 'Budi Santoso', amountIdr: 12000000, stage: 'submitted_maker' },
  ]);
}
