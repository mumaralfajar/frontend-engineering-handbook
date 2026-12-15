// File: src/components/payment-selector.tsx
'use client';

import { useState } from 'react';
import type { PaymentMethod } from '../domain/payment-strategy';

export function PaymentSelector() {
  const [method, setMethod] = useState<PaymentMethod>('QRIS');

  return (
    <section>
      <label htmlFor="method-select">Metode Pembayaran</label>
      <select
        id="method-select"
        value={method}
        onChange={(e) => setMethod(e.target.value as PaymentMethod)}
      >
        <option value="QRIS">QRIS (Gratis Admin)</option>
        <option value="VA_BCA">Virtual Account BCA (+Rp 2.500)</option>
      </select>
    </section>
  );
}
