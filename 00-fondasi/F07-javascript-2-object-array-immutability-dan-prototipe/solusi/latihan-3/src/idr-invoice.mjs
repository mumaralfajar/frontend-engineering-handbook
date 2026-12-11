// File: src/idr-invoice.mjs
export function computeIdrInvoice(lines, { discountIdr = 0, vatBps = 1100, issuedAtIso } = {}) {
  if (!Number.isSafeInteger(discountIdr) || discountIdr < 0) {
    throw new RangeError('discountIdr harus bilangan bulat non-negatif aman.');
  }
  if (!Number.isInteger(vatBps) || vatBps < 0) {
    throw new RangeError('vatBps harus bilangan bulat non-negatif.');
  }

  let subtotal = 0;
  for (const line of lines) {
    if (
      !Number.isSafeInteger(line.unitPriceIdr) ||
      line.unitPriceIdr < 0 ||
      !Number.isInteger(line.qty) ||
      line.qty < 0
    ) {
      throw new RangeError('Harga satuan dan qty harus bilangan bulat non-negatif aman.');
    }
    subtotal += line.unitPriceIdr * line.qty;
  }

  const boundedDiscount = Math.min(subtotal, discountIdr);
  const taxable = subtotal - boundedDiscount;
  const vatIdr = Math.round((taxable * vatBps) / 10000);
  const grandTotalIdr = taxable + vatIdr;

  const idrFmt = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  const dateText = issuedAtIso
    ? new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(issuedAtIso))
    : null;

  return {
    subtotalIdr: subtotal,
    discountIdr: boundedDiscount,
    vatIdr,
    grandTotalIdr,
    formattedTotal: idrFmt.format(grandTotalIdr),
    formattedWib: dateText,
  };
}
