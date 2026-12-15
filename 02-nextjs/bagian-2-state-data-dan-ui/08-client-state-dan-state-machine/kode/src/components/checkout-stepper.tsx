// File: src/components/checkout-stepper.tsx
'use client';

import { useState } from 'react';
import { computeCartTotalIdr } from '../lib/checkout-fsm';
import { useCheckoutStore } from './checkout-store-provider';

export function CheckoutStepper() {
  const machine = useCheckoutStore((s) => s.machine);
  const hydratedCityDraft = useCheckoutStore((s) => s.hydratedCityDraft);
  const dispatch = useCheckoutStore((s) => s.dispatch);
  const [cityInput, setCityInput] = useState(hydratedCityDraft);

  return (
    <section data-testid="checkout-stepper">
      <p data-testid="fsm-step">Tahap aktif: {machine.step}</p>

      {machine.step === 'cart' && (
        <div>
          <p>Total sementara: Rp {computeCartTotalIdr(machine.items).toLocaleString('id-ID')}</p>
          <button
            type="button"
            onClick={() => dispatch({ type: 'PROCEED_TO_SHIPPING' })}
          >
            Lanjut ke Pengiriman
          </button>
        </div>
      )}

      {machine.step === 'shipping' && (
        <div>
          <label htmlFor="city-input">Kota Tujuan</label>
          <input
            id="city-input"
            value={cityInput}
            onChange={(e) => setCityInput(e.target.value)}
          />
          <button
            type="button"
            onClick={() =>
              dispatch({
                type: 'SUBMIT_SHIPPING',
                city: cityInput,
                invoiceId: 'INV-NM-001',
              })
            }
          >
            Buat Tagihan QRIS
          </button>
        </div>
      )}

      {machine.step === 'qris_pending' && (
        <div>
          <p>
            Invoice {machine.invoiceId} untuk pengiriman ke {machine.city} menunggu pembayaran.
          </p>
          <button
            type="button"
            onClick={() => dispatch({ type: 'CONFIRM_QRIS_PAID' })}
          >
            Konfirmasi QRIS Lunas
          </button>
        </div>
      )}

      {machine.step === 'paid' && (
        <p data-testid="paid-banner">
          Pembayaran {machine.invoiceId} lunas: Rp {machine.totalIdr.toLocaleString('id-ID')}
        </p>
      )}

      {machine.step === 'expired' && (
        <div>
          <p>Tagihan kedaluwarsa: {machine.reason}</p>
          <button type="button" onClick={() => dispatch({ type: 'RESET_TO_CART' })}>
            Kembali ke Keranjang
          </button>
        </div>
      )}
    </section>
  );
}
