// File: src/money-intl.mjs
export class Money {
  #amountMinor;
  #currency;

  constructor(amountMinor, currency = 'IDR') {
    if (!Number.isSafeInteger(amountMinor)) {
      throw new RangeError('amountMinor harus bilangan bulat aman (integer) untuk mencegah float drift.');
    }
    this.#amountMinor = amountMinor;
    this.#currency = currency;
  }

  get minor() {
    return this.#amountMinor;
  }

  get currency() {
    return this.#currency;
  }

  add(other) {
    if (!(other instanceof Money) || other.currency !== this.#currency) {
      throw new TypeError('Penjumlahan Money wajib memiliki mata uang yang sama.');
    }
    return new Money(this.#amountMinor + other.minor, this.#currency);
  }

  // Hitung persentase dalam basis points (mis. PPN 11% = 1100 bps).
  multiplyBps(bps) {
    if (!Number.isInteger(bps) || bps < 0) {
      throw new RangeError('bps harus bilangan bulat non-negatif.');
    }
    const taxMinor = Math.round((this.#amountMinor * bps) / 10000);
    return new Money(taxMinor, this.#currency);
  }

  equals(other) {
    return other instanceof Money && other.minor === this.#amountMinor && other.currency === this.#currency;
  }

  formatIdr() {
    if (this.#currency !== 'IDR') {
      throw new RangeError('formatIdr() hanya mendukung mata uang IDR.');
    }
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(this.#amountMinor);
  }
}

export function formatDateWib(isoOrDate) {
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError('Tanggal tidak valid.');
  }
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function demonstrateFloatTrap() {
  return {
    floatSum: 0.1 + 0.2,
    isExactThreeTenths: 0.1 + 0.2 === 0.3,
    integerCentsSum: 10 + 20,
  };
}
