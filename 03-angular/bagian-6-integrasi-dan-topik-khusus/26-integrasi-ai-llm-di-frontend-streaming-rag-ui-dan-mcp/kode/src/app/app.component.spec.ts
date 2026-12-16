// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { appConfig } from './app.config';
import { AiAssistantService } from './core/ai-assistant.service';

describe('Modul 26 · Asisten CS AI, Streaming RAG & Human-in-the-Loop', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('membaca token ReadableStream ke Signal dan mendukung pembatalan AbortController', async () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    const service = TestBed.inject(AiAssistantService);
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('SOP-01: '));
        controller.enqueue(encoder.encode('Verifikasi KTP cabang.'));
        controller.close();
      },
    });

    await service.streamTokens(stream);
    expect(service.status()).toBe('done');
    expect(service.answer()).toBe('SOP-01: Verifikasi KTP cabang.');

    const ac = new AbortController();
    const pendingStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('Potongan awal'));
      },
    });
    const task = service.streamTokens(pendingStream, ac.signal);
    ac.abort();
    await task;
    expect(service.status()).toBe('aborted');
  });

  it('membersihkan prompt-injection XSS dan menegakkan human-in-the-loop bebas PII BR-04', () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    const service = TestBed.inject(AiAssistantService);

    const sanitized = service.sanitizeLlmHtml(
      '<p>Aman</p><script>alert(1)</script><img src=x onerror="steal()"><a href="javascript:alert(2)">klik</a>'
    );
    expect(sanitized).not.toContain('<script>');
    expect(sanitized).not.toContain('onerror');
    expect(sanitized).not.toContain('javascript:');

    service.setCitations([
      { docId: 'SOP-OPS-09', title: 'Buka Blokir Rekening', section: 'Pasal 3' },
    ]);
    expect(service.citations()).toHaveLength(1);

    expect(() =>
      service.requestApproval('unlock_account', 'Buka blokir NIK 3275012345678901')
    ).toThrow(/BR-04/);

    service.requestApproval('unlock_account', 'Buka blokir CIF-8821');
    expect(() => service.confirmApproval('  ')).toThrow(/BR-01/);
    const approved = service.confirmApproval('CHECKER-07');
    expect(approved.approvedBy).toBe('CHECKER-07');
  });
});
