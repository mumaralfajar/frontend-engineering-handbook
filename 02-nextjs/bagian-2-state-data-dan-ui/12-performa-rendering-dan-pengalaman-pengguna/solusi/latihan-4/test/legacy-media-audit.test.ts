// File: test/legacy-media-audit.test.ts
import { describe, expect, it } from 'vitest';
import { auditLegacyMediaMarkup } from '../src/legacy-media-audit';

describe('Latihan 4 — Auditor Legacy Media & Script', () => {
  it('mendeteksi <img> tanpa width dan <script src> pemblokir', () => {
    const res = auditLegacyMediaMarkup('<img src="/a.jpg" /><script src="/track.js"></script>');
    expect(res.length).toBe(2);
  });
});
