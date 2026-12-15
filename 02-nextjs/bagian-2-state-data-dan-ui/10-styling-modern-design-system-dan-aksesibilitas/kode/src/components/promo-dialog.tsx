// File: src/components/promo-dialog.tsx
'use client';

import { useEffect, useId, useRef, useState } from 'react';

export function PromoDialog() {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        Lihat Detail Promo
      </button>

      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby={titleId} data-testid="promo-dialog">
          <h2 id={titleId}>Promo Kurasi NusaMarket</h2>
          <p>Gratis ongkir untuk pembelian kopi Gayo minimal Rp 150.000.</p>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              triggerRef.current?.focus();
            }}
          >
            Tutup Dialog
          </button>
        </div>
      )}
    </div>
  );
}
