// File: src/components/product-card-list.tsx
export interface ProductItem {
  readonly id: string;
  readonly name: string;
  readonly category: 'kopi' | 'kriya';
}

const ITEMS: readonly ProductItem[] = [
  { id: 'P-1', name: 'Kopi Toraja Kalosi', category: 'kopi' },
  { id: 'P-2', name: 'Batik Tulis Lasem', category: 'kriya' },
];

export function ProductCardList({ emptyLabel = 'Belum ada produk' }: { emptyLabel?: string }) {
  if (ITEMS.length === 0) {
    return <p>{emptyLabel}</p>;
  }

  return (
    <ul data-testid="server-product-list">
      {ITEMS.map((item) => (
        <li key={item.id}>
          {item.name} [{item.category}]
        </li>
      ))}
    </ul>
  );
}
