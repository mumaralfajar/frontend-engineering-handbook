// File: src/immutability-lab.mjs
export function updateCartItemImmutable(state, itemId, newQty) {
  if (!Number.isInteger(newQty) || newQty < 0) {
    throw new RangeError('newQty harus bilangan bulat non-negatif.');
  }
  const index = state.items.findIndex((item) => item.id === itemId);
  if (index === -1) {
    return state;
  }

  return {
    ...state,
    items: state.items.map((item, i) =>
      i === index ? { ...item, qty: newQty } : item,
    ),
  };
}

export function sortProductsSafely(products, by = 'priceAsc') {
  const comparators = {
    priceAsc: (a, b) => a.priceIdr - b.priceIdr,
    priceDesc: (a, b) => b.priceIdr - a.priceIdr,
    nameAsc: (a, b) => a.name.localeCompare(b.name, 'id-ID'),
  };
  const compareFn = comparators[by];
  if (!compareFn) {
    throw new RangeError(`Mode urut tidak dikenal: ${by}`);
  }
  return products.toSorted(compareFn);
}

export function groupOrdersByStatus(orders) {
  return Object.groupBy(orders, (order) => order.status);
}

export function buildProductIndex(products) {
  const bySku = new Map();
  const uniqueTags = new Set();
  for (const product of products) {
    bySku.set(product.sku, product);
    for (const tag of product.tags ?? []) {
      uniqueTags.add(tag);
    }
  }
  return { bySku, uniqueTags: [...uniqueTags] };
}

export function compareEqualityEdgeCases() {
  return {
    tripleEqNaN: NaN === NaN,
    objectIsNaN: Object.is(NaN, NaN),
    tripleEqSignedZero: +0 === -0,
    objectIsSignedZero: Object.is(+0, -0),
  };
}
