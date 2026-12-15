// File: test/sse-resume.test.ts
import { describe, expect, it } from 'vitest';
import { encodeSseEvent, resumeEventsAfter } from '../src/sse-resume';

describe('Latihan 1 — SSE Frame & Last-Event-ID Resume', () => {
  it('melanjutkan event setelah Last-Event-ID dan memformat frame SSE', () => {
    const remaining = resumeEventsAfter([{ id: 1 }, { id: 2 }, { id: 3 }], '2');
    expect(remaining).toEqual([{ id: 3 }]);
    expect(encodeSseEvent(3, 'qris', { status: 'PAID' })).toContain('id: 3\nevent: qris');
  });
});
