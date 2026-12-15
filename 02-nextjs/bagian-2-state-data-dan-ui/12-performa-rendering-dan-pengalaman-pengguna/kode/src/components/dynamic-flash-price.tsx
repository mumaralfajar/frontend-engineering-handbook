// File: src/components/dynamic-flash-price.tsx
import { connection } from 'next/server';

export async function DynamicFlashPrice() {
  await connection();
  return (
    <p data-testid="flash-price">
      Promo Flash Sale Aktif: Kopi Gayo Rp 79.000 (sisa 12 unit)
    </p>
  );
}
