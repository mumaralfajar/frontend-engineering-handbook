// File: src/accessible-notice.tsx
import { useEffect, useState } from 'react';

export function AccessibleNotice() {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Info Pengiriman">
      <p>Pengiriman dari gudang Aceh Tengah dan Manado tersedia.</p>
    </div>
  );
}
