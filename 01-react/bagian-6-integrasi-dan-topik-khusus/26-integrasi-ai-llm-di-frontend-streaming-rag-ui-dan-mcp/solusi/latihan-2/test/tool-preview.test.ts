// File: test/tool-preview.test.ts
import { describe, expect, it } from 'vitest';
import { validateToolPreview } from '../src/tool-preview.ts';

describe('Latihan 2 — Validator Tool Call Preview Zod 4', () => {
  it('menerima tool call sah yang mewajibkan konfirmasi pengguna', () => {
    expect(
      validateToolPreview({
        tool: 'reschedule_booking',
        bookingId: 'BKG-101',
        requiresUserConfirmation: true,
      }),
    ).not.toBeNull();
  });

  it('menolak tool call berbahaya atau yang mencoba melewati konfirmasi', () => {
    expect(
      validateToolPreview({
        tool: 'reschedule_booking',
        bookingId: 'BKG-101',
        requiresUserConfirmation: false,
      }),
    ).toBeNull();
  });
});
