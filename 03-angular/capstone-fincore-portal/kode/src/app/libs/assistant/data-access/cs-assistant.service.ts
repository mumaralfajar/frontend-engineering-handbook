// File: src/app/libs/assistant/data-access/cs-assistant.service.ts
import { Injectable, signal } from '@angular/core';
import { sanitizeAssistantHtml } from '../../shared/util/fincore-locale.util';
import { containsSensitivePii } from '../../shared/util/fincore-rules.util';

export interface SopCitation {
  readonly docId: string;
  readonly title: string;
}

@Injectable({ providedIn: 'root' })
export class CsAssistantService {
  readonly status = signal<'idle' | 'streaming' | 'done'>('idle');
  readonly answerHtml = signal('');
  readonly citations = signal<readonly SopCitation[]>([]);
  readonly lastApprovedAction = signal<string | null>(null);

  async streamSopResponse(stream: ReadableStream<Uint8Array>): Promise<void> {
    this.status.set('streaming');
    this.answerHtml.set('');
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let raw = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        raw += decoder.decode(value, { stream: true });
        this.answerHtml.set(sanitizeAssistantHtml(raw));
      }
    }
    raw += decoder.decode();
    this.answerHtml.set(sanitizeAssistantHtml(raw));
    this.status.set('done');
  }

  confirmHumanAction(summary: string, reviewerId: string): string {
    if (containsSensitivePii(summary)) {
      throw new Error('BR-04: Ringkasan aksi asisten dilarang memuat NIK 16 digit.');
    }
    if (!reviewerId.trim()) {
      throw new Error('BR-01: Konfirmasi human-in-the-loop wajib menyertakan reviewerId.');
    }
    const audit = `${reviewerId.trim()}::${summary}`;
    this.lastApprovedAction.set(audit);
    return audit;
  }
}
