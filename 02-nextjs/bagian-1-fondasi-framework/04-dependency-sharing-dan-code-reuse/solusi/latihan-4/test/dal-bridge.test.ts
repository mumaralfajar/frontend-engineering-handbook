// File: test/dal-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { extractDalIdsFromLegacyProps } from '../src/dal-bridge.ts';

describe('Latihan 4 — Migrasi Prop Drilling getServerSideProps ke DAL', () => {
  it('mengekstrak ID produk untuk dipanggil ulang di komponen melalui DAL ter-cache', () => {
    expect(extractDalIdsFromLegacyProps({ initialProducts: [{ id: 'P-1' }] })).toEqual(['P-1']);
  });
});
