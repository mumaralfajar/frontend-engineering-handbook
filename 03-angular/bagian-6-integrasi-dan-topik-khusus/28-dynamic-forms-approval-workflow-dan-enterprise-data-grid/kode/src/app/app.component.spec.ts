// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';
import { ApprovalWorkflowService } from './core/approval-workflow.service';
import { DynamicFormBuilderService } from './core/dynamic-form-builder.service';

describe('Modul 28 · Dynamic Forms, Approval FSM & Enterprise Data Grid', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('membangun FormGroup dari skema JSON dan menegakkan BR-01 pada approval FSM', () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    const builder = TestBed.inject(DynamicFormBuilderService);
    const form = builder.buildFormGroup([
      { key: 'plafonIdr', required: true, min: 1000000, initialValue: 500000 },
    ]);
    expect(form.valid).toBe(false);
    form.get('plafonIdr')?.setValue(2500000);
    expect(form.valid).toBe(true);

    const wf = TestBed.inject(ApprovalWorkflowService);
    wf.submitMaker('MAKER-01');
    expect(() => wf.approveChecker('MAKER-01')).toThrow(/BR-01/);
    wf.approveChecker('CHECKER-02');
    expect(() => wf.verifyFinal('CHECKER-02')).toThrow(/BR-01/);
    wf.verifyFinal('VERIFIER-03');
    expect(wf.record().stage).toBe('verified_final');
    expect(wf.record().auditTrail).toEqual([
      'MAKER:MAKER-01',
      'CHECKER:CHECKER-02',
      'VERIFIER:VERIFIER-03',
    ]);
  });

  it('mendukung navigasi keyboard ArrowDown/ArrowUp pada EnterpriseGridComponent', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [...appConfig.providers],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const grid = fixture.nativeElement.querySelector('[role="grid"]') as HTMLElement;
    const rowsBefore = fixture.nativeElement.querySelectorAll('[role="row"]');
    expect(rowsBefore[0].getAttribute('aria-selected')).toBe('true');

    grid.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();
    const rowsAfter = fixture.nativeElement.querySelectorAll('[role="row"]');
    expect(rowsAfter[1].getAttribute('aria-selected')).toBe('true');
  });
});
