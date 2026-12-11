// File: src/scope-and-this.mjs
export function demonstrateTdz() {
  try {
    const readInTdz = () => lateToken;
    const val = readInTdz();
    // Baris di atas melempar ReferenceError karena `lateToken` belum melewati deklarasi `let`.
    let lateToken = 'aktif';
    return { caughtReferenceError: false, val, lateToken };
  } catch (err) {
    return { caughtReferenceError: err instanceof ReferenceError, errorName: err.name };
  }
}

export function demonstratePrimitiveVsReference() {
  const saldoPrimitive = 50000;
  let salinanPrimitive = saldoPrimitive;
  salinanPrimitive += 10000;

  const profil = { nama: 'Sari', poin: 10 };
  const aliasReferensi = profil;
  aliasReferensi.poin = 25;

  return {
    saldoPrimitive,
    salinanPrimitive,
    profilPoinBerubah: profil.poin,
  };
}

export function createCounterFactory(initialValue = 0) {
  let current = initialValue;
  return {
    increment(step = 1) {
      current += step;
      return current;
    },
    decrement(step = 1) {
      current -= step;
      return current;
    },
    value() {
      return current;
    },
  };
}

export function demonstrateLexicalThis() {
  const formatter = {
    prefix: 'ORD',
    format(id) {
      if (!this || typeof this.prefix !== 'string') {
        throw new TypeError('Konteks `this` hilang karena method dipanggil lepas dari objek.');
      }
      return `${this.prefix}-${id}`;
    },
  };

  const detached = formatter.format;
  const bound = formatter.format.bind(formatter);
  const arrowWrapped = (id) => formatter.format(id);

  let detachedError = null;
  try {
    detached(101);
  } catch (err) {
    detachedError = err.message;
  }

  return {
    detachedError,
    boundResult: bound(101),
    arrowResult: arrowWrapped(101),
  };
}

export function createStaleVsFreshHandler(initialCount = 0) {
  const store = { count: initialCount };

  const staleSnapshot = store.count;
  const clickStale = () => {
    store.count = staleSnapshot + 1;
    return store.count;
  };

  const clickFresh = () => {
    store.count = store.count + 1;
    return store.count;
  };

  return {
    clickStale,
    clickFresh,
    getCount: () => store.count,
  };
}
