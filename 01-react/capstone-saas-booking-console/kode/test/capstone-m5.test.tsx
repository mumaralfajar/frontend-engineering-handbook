// File: test/capstone-m5.test.tsx
import { describe, expect, it } from 'vitest';
import {
  consumeCapstoneAiStream,
  parseCapstoneToolProposal,
  sanitizeAssistantMarkdown,
} from '../src/ai/capstone-ai-assistant.ts';
import {
  formatCapstoneIdr,
  formatCapstoneOutletTime,
  translateCapstone,
} from '../src/i18n/capstone-i18n.ts';

describe('Capstone AntreRapi M5 — i18n, Multi-Timezone & Streaming AI Assistant', () => {
  it('mendukung switch bahasa ID/EN, format IDR integer, dan konversi WIB/WITA/WIT deterministik', () => {
    expect(translateCapstone('id', 'checkinAction')).toBe('Check-In Pasien');
    expect(translateCapstone('en', 'checkinAction')).toBe('Check-In Patient');

    const idr = formatCapstoneIdr(175000);
    expect(idr).toContain('Rp');
    expect(idr).toContain('175.000');

    const utc = '2026-12-16T02:30:00.000Z';
    expect(formatCapstoneOutletTime(utc, 'Asia/Jakarta')).toBe('09.30 WIB');
    expect(formatCapstoneOutletTime(utc, 'Asia/Makassar')).toBe('10.30 WITA');
    expect(formatCapstoneOutletTime(utc, 'Asia/Jayapura')).toBe('11.30 WIT');
  });

  it('memvalidasi tool call preview Zod 4, menyaring XSS DOMPurify, dan streaming ReadableStream', async () => {
    const clean = sanitizeAssistantMarkdown('<p><strong>Aman</strong></p><img src="x" onerror="alert(1)" />');
    expect(clean).toContain('<strong>Aman</strong>');
    expect(clean).not.toContain('onerror');

    expect(parseCapstoneToolProposal({ tool: 'reschedule_booking', bookingId: 'B1', newSlotIso: '2026-12-16T03:00:00Z', requiresUserConfirmation: false })).toBeNull();

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(encoder.encode(`${JSON.stringify({ type: 'token', text: 'Tersedia ' })}\n`));
        c.enqueue(
          encoder.encode(
            `${JSON.stringify({
              type: 'tool_proposal',
              payload: {
                tool: 'reschedule_booking',
                bookingId: 'BKG-101',
                newSlotIso: '2026-12-16T03:00:00Z',
                requiresUserConfirmation: true,
              },
            })}\n`,
          ),
        );
        c.close();
      },
    });

    const tokens: string[] = [];
    const proposals: unknown[] = [];
    const res = await consumeCapstoneAiStream({
      stream,
      signal: new AbortController().signal,
      onToken: (t) => tokens.push(t),
      onToolProposal: (p) => proposals.push(p),
    });

    expect(res.aborted).toBe(false);
    expect(tokens.join('')).toBe('Tersedia ');
    expect(proposals.length).toBe(1);
  });
});
