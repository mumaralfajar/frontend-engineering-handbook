// File: src/app/fincore-m5.spec.ts
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { appConfig } from './app.config';
import { ApprovalWorkflowService } from './libs/approval/data-access/approval-workflow.service';
import { ApprovalGridComponent } from './libs/approval/feature/approval-grid.component';
import { CsAssistantService } from './libs/assistant/data-access/cs-assistant.service';
import { FINCORE_NATIVE_FEDERATION_MANIFEST } from './libs/federation/util/native-federation.manifest';
import {
  formatIdrSafe,
  formatIndonesiaTimezone,
} from './libs/shared/util/fincore-locale.util';

describe('FinCore Portal Milestone M5 Final', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('mengaktifkan LOCALE_ID id-ID, format IDR BR-02, dan multi-timezone WIB/WITA/WIT', () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    expect(TestBed.inject(LOCALE_ID)).toBe('id-ID');
    expect(formatIdrSafe(1500000)).toMatch(/Rp\s*1\.500\.000/);
    expect(() => formatIdrSafe(10.5)).toThrow(/BR-02/);
    expect(formatIndonesiaTimezone('2026-08-17T08:15:00Z', 'WIB')).toBe('15.15 WIB');
    expect(formatIndonesiaTimezone('2026-08-17T08:15:00Z', 'WITA')).toBe('16.15 WITA');
    expect(formatIndonesiaTimezone('2026-08-17T08:15:00Z', 'WIT')).toBe('17.15 WIT');
  });

  it('menjalankan approval workflow BR-01 dan navigasi keyboard ApprovalGridComponent', async () => {
    await TestBed.configureTestingModule({
      imports: [ApprovalGridComponent],
      providers: [...appConfig.providers],
    }).compileComponents();

    const workflow = TestBed.inject(ApprovalWorkflowService);
    expect(() => workflow.advanceStage('CIF-501', 'MAKER-01')).toThrow(/BR-01/);
    const checked = workflow.advanceStage('CIF-501', 'CHECKER-09');
    expect(checked.stage).toBe('checked_checker');

    const fixture = TestBed.createComponent(ApprovalGridComponent);
    fixture.detectChanges();
    const grid = fixture.nativeElement.querySelector('[role="grid"]') as HTMLElement;
    const rowsBefore = fixture.nativeElement.querySelectorAll('[role="row"]');
    expect(rowsBefore[0].getAttribute('aria-selected')).toBe('true');

    grid.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();
    const rowsAfter = fixture.nativeElement.querySelectorAll('[role="row"]');
    expect(rowsAfter[1].getAttribute('aria-selected')).toBe('true');
  });

  it('membaca stream SOP asisten CS, membersihkan XSS, menegakkan HITL BR-04 & manifest Native Federation', async () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    const assistant = TestBed.inject(CsAssistantService);
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('<p>SOP: Verifikasi</p>'));
        controller.enqueue(encoder.encode('<script>alert(1)</script>'));
        controller.close();
      },
    });

    await assistant.streamSopResponse(stream);
    expect(assistant.status()).toBe('done');
    expect(assistant.answerHtml()).toContain('<p>SOP: Verifikasi</p>');
    expect(assistant.answerHtml()).not.toContain('<script>');

    expect(() =>
      assistant.confirmHumanAction('NIK 3275012345678901', 'CHK-01')
    ).toThrow(/BR-04/);
    expect(assistant.confirmHumanAction('Buka blokir CIF-501', 'CHK-01')).toBe(
      'CHK-01::Buka blokir CIF-501'
    );

    expect(FINCORE_NATIVE_FEDERATION_MANIFEST[0].remoteName).toBe('reportsRemote');
  });
});
