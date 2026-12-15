// File: test/ai-streaming.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { sanitizeRawHtmlFragment } from '../src/ai/safe-markdown.ts';
import { consumeNdjsonStream } from '../src/ai/stream-client.ts';
import { parseAiToolProposal } from '../src/ai/tool-call-schema.ts';
import { App } from '../src/app.tsx';

afterEach(() => {
  cleanup();
});

describe('Modul 26 — AI Streaming, RAG Citations & Tool Call Safety', () => {
  it('membersihkan payload XSS dari output HTML LLM menggunakan DOMPurify', () => {
    const dirty = '<p>Jadwal aman</p><img src="x" onerror="alert(1)" /><script>alert(2)</script>';
    const clean = sanitizeRawHtmlFragment(dirty);
    expect(clean).toContain('Jadwal aman');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('<script');
  });

  it('memvalidasi tool call proposal dengan Zod 4 dan menolak payload tidak sah', () => {
    expect(
      parseAiToolProposal({
        tool: 'propose_booking',
        tenantSlug: 'klinik-sehat.antrerapi.test',
        slotId: 'SLOT-0930',
        serviceName: 'Poli Umum',
      }),
    ).not.toBeNull();

    expect(parseAiToolProposal({ tool: 'drop_database', tenantSlug: '*' })).toBeNull();
  });

  it('menghentikan pembacaan stream saat AbortController dibatalkan', async () => {
    const controller = new AbortController();
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(encoder.encode(`${JSON.stringify({ type: 'token', text: 'Satu ' })}\n`));
        c.enqueue(encoder.encode(`${JSON.stringify({ type: 'token', text: 'Dua' })}\n`));
        c.close();
      },
    });

    const tokens: string[] = [];
    const res = await consumeNdjsonStream({
      stream,
      signal: controller.signal,
      onEvent: (evt) => {
        if (evt.type === 'token') {
          tokens.push(evt.text);
          controller.abort();
        }
      },
    });

    expect(res.aborted).toBe(true);
    expect(tokens).toEqual(['Satu ']);
  });

  it('merender stream token, sitasi RAG, dan konfirmasi preview tool call di UI', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /tanya asisten ai/i }));
    await waitFor(() => {
      expect(screen.getByTestId('ai-output').textContent).toContain('Poli Umum');
    });
    expect(screen.getByTestId('rag-citations').textContent).toContain('SOP-ANTRE-04');

    await user.click(screen.getByRole('button', { name: /setujui tool call/i }));
    expect(screen.getByTestId('tool-confirmed').textContent).toContain('disetujui pengguna');
  });
});
