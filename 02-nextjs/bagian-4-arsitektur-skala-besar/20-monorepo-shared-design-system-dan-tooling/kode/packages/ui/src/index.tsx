// File: packages/ui/src/index.tsx
import { formatIdr, type PublicProduct } from '@nusamarket/contracts';

export function PriceTag({ product }: { product: PublicProduct }) {
  return (
    <div data-testid="shared-price-tag">
      <strong>{product.name}</strong> — <span>{formatIdr(product.priceIdr)}</span>
    </div>
  );
}
