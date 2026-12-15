// File: src/booking-summary.tsx
export interface SelectedService {
  readonly id: string;
  readonly name: string;
  readonly priceIdr: number;
}

export function BookingSummary({ items }: { readonly items: readonly SelectedService[] }) {
  // Derived state langsung selama render — nol render ekstra dan nol useEffect
  const totalIdr = items.reduce((acc, item) => acc + item.priceIdr, 0);
  const formattedTotal = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(totalIdr);

  return (
    <section aria-label="Ringkasan Booking">
      <p data-testid="item-count">{items.length} layanan dipilih</p>
      <p data-testid="total-idr">Total: {formattedTotal}</p>
    </section>
  );
}
