// File: src/components/voucher-checker-island.tsx
'use client';

import { useState } from 'react';

export function VoucherCheckerIsland() {
  const [code, setCode] = useState('GAYO15');
  const [result, setResult] = useState('');

  async function handleCheck() {
    const res = await fetch(`/api/v1/vouchers/check?code=${encodeURIComponent(code)}`);
    if (!res.ok) {
      setResult('Voucher tidak ditemukan.');
      return;
    }
    const body = (await res.json()) as { discountIdr: number };
    setResult(`Potongan aktif: Rp ${body.discountIdr.toLocaleString('id-ID')}`);
  }

  return (
    <section>
      <label htmlFor="voucher-input">Kode Voucher</label>
      <input id="voucher-input" value={code} onChange={(e) => setCode(e.target.value)} />
      <button type="button" onClick={handleCheck}>
        Cek Voucher
      </button>
      {result && <p data-testid="voucher-result">{result}</p>}
    </section>
  );
}
