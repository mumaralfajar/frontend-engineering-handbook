// File: src/app/core/ai-assistant.service.ts
import { Injectable, signal } from '@angular/core';

export interface RagCitation {
  readonly docId: string;
  readonly title: string;
  readonly section: string;
}

export interface PendingMcpAction {
  readonly toolName: string;
  readonly summary: string;
  readonly approvedBy?: string;
}

const NIK_PATTERN = /\b\d{16}\b/;

@Injectable({ providedIn: 'root' })
export class AiAssistantService {
  readonly status = signal<'idle' | 'streaming' | 'aborted' | 'done'>('idle');
  readonly answer = signal('');
  readonly citations = signal<readonly RagCitation[]>([]);
  readonly pendingApproval = signal<PendingMcpAction | null>(null);

  async streamTokens(
    stream: ReadableStream<Uint8Array>,
    abortSignal?: AbortSignal
  ): Promise<void> {
    this.status.set('streaming');
    this.answer.set('');
    const reader = stream.getReader();
    const decoder = new TextDecoder();

    const onAbort = () => {
      void reader.cancel();
    };
    abortSignal?.addEventListener('abort', onAbort, { once: true });

    try {
      while (true) {
        if (abortSignal?.aborted) {
          this.status.set('aborted');
          return;
        }
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          const text = decoder.decode(value, { stream: true });
          this.answer.update((prev) => prev + text);
        }
      }
      const tail = decoder.decode();
      if (tail) {
        this.answer.update((prev) => prev + tail);
      }
      this.status.set('done');
    } catch {
      this.status.set(abortSignal?.aborted ? 'aborted' : 'done');
    } finally {
      abortSignal?.removeEventListener('abort', onAbort);
    }
  }

  sanitizeLlmHtml(rawHtml: string): string {
    return rawHtml
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
      .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
      .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
      .replace(/javascript:/gi, 'blocked:');
  }

  setCitations(items: readonly RagCitation[]): void {
    this.citations.set(items);
  }

  requestApproval(toolName: string, summary: string): void {
    if (NIK_PATTERN.test(summary)) {
      throw new Error('BR-04: Ringkasan aksi MCP tidak boleh mengandung NIK 16 digit.');
    }
    this.pendingApproval.set({ toolName, summary });
  }

  confirmApproval(reviewerId: string): PendingMcpAction {
    const trimmed = reviewerId.trim();
    if (!trimmed) {
      throw new Error('BR-01: ID petugas reviewer wajib diisi untuk human-in-the-loop.');
    }
    const current = this.pendingApproval();
    if (!current) {
      throw new Error('Tidak ada aksi MCP yang menunggu persetujuan.');
    }
    const approved: PendingMcpAction = { ...current, approvedBy: trimmed };
    this.pendingApproval.set(approved);
    return approved;
  }
}
