// File: src/css-layout-analyzer.mjs
export function computeBoxMetrics({
  widthPx,
  paddingInline = 0,
  borderInline = 0,
  boxSizing = 'border-box',
}) {
  if (typeof widthPx !== 'number' || Number.isNaN(widthPx) || widthPx < 0) {
    throw new RangeError('widthPx harus berupa angka non-negatif.');
  }
  if (paddingInline < 0 || borderInline < 0) {
    throw new RangeError('paddingInline dan borderInline harus non-negatif.');
  }
  if (boxSizing !== 'border-box' && boxSizing !== 'content-box') {
    throw new RangeError(`boxSizing tidak valid: ${boxSizing}`);
  }

  const chromePx = 2 * paddingInline + 2 * borderInline;
  if (boxSizing === 'content-box') {
    return {
      boxSizing,
      declaredWidthPx: widthPx,
      contentWidthPx: widthPx,
      totalBoxWidthPx: widthPx + chromePx,
      chromePx,
    };
  }

  return {
    boxSizing,
    declaredWidthPx: widthPx,
    contentWidthPx: Math.max(0, widthPx - chromePx),
    totalBoxWidthPx: widthPx,
    chromePx,
  };
}

export function resolveMarginCollapse(
  bottomMarginPx,
  topMarginPx,
  { parentHasFlowRoot = false, flexOrGridParent = false } = {},
) {
  if (flexOrGridParent || parentHasFlowRoot) {
    return {
      effectiveGapPx: bottomMarginPx + topMarginPx,
      collapsed: false,
      rule: flexOrGridParent ? 'flex-or-grid-formatting-context' : 'flow-root-bfc',
    };
  }

  if (bottomMarginPx >= 0 && topMarginPx >= 0) {
    return {
      effectiveGapPx: Math.max(bottomMarginPx, topMarginPx),
      collapsed: true,
      rule: 'max-positive',
    };
  }

  if (bottomMarginPx <= 0 && topMarginPx <= 0) {
    return {
      effectiveGapPx: Math.min(bottomMarginPx, topMarginPx),
      collapsed: true,
      rule: 'min-negative',
    };
  }

  return {
    effectiveGapPx: bottomMarginPx + topMarginPx,
    collapsed: true,
    rule: 'sum-opposite-signs',
  };
}

export function evaluateClamp({
  minPx,
  preferredBasePx = 0,
  preferredVw = 0,
  maxPx,
  viewportWidthPx,
}) {
  if (
    !Number.isFinite(minPx) ||
    !Number.isFinite(maxPx) ||
    !Number.isFinite(preferredBasePx) ||
    !Number.isFinite(preferredVw) ||
    !Number.isFinite(viewportWidthPx)
  ) {
    throw new RangeError('Seluruh parameter evaluateClamp harus berupa angka valid.');
  }
  if (minPx > maxPx) {
    throw new RangeError('minPx tidak boleh lebih besar dari maxPx pada clamp().');
  }
  if (viewportWidthPx < 0) {
    throw new RangeError('viewportWidthPx tidak boleh negatif.');
  }

  const preferredPx = Number((preferredBasePx + (preferredVw / 100) * viewportWidthPx).toFixed(2));
  if (preferredPx <= minPx) {
    return { preferredPx, clampedPx: minPx, activeBound: 'min' };
  }
  if (preferredPx >= maxPx) {
    return { preferredPx, clampedPx: maxPx, activeBound: 'max' };
  }
  return { preferredPx, clampedPx: preferredPx, activeBound: 'preferred' };
}

export function createsStackingContext(node = {}) {
  const reasons = [];
  const zIndex = node.zIndex;
  const hasIntegerZ = Number.isInteger(zIndex);

  if ((node.position === 'relative' || node.position === 'absolute') && hasIntegerZ) {
    reasons.push(`position: ${node.position} dengan z-index: ${zIndex}`);
  }
  if (node.position === 'fixed' || node.position === 'sticky') {
    reasons.push(`position: ${node.position}`);
  }
  if (node.isFlexOrGridItem && hasIntegerZ) {
    reasons.push(`anak flex/grid dengan z-index: ${zIndex}`);
  }
  if (typeof node.opacity === 'number' && node.opacity < 1) {
    reasons.push(`opacity: ${node.opacity} (< 1)`);
  }
  if (node.transform && node.transform !== 'none') {
    reasons.push(`transform: ${node.transform}`);
  }
  if (node.filter && node.filter !== 'none') {
    reasons.push(`filter: ${node.filter}`);
  }
  if (node.isolation === 'isolate') {
    reasons.push('isolation: isolate');
  }
  if (
    typeof node.contain === 'string' &&
    /\b(layout|paint|strict|content)\b/.test(node.contain)
  ) {
    reasons.push(`contain: ${node.contain}`);
  }

  return {
    createsContext: reasons.length > 0,
    effectiveZIndex: hasIntegerZ ? zIndex : 0,
    reasons,
  };
}

function createsFixedContainingBlock(node = {}) {
  return (
    (node.transform && node.transform !== 'none') ||
    (node.filter && node.filter !== 'none') ||
    (node.backdropFilter && node.backdropFilter !== 'none') ||
    (node.perspective && node.perspective !== 'none') ||
    (typeof node.contain === 'string' && /\b(layout|paint|strict|content)\b/.test(node.contain))
  );
}

// ancestorChain diurutkan dari leluhur terluar (saudara competitor) menuju parent terdekat.
export function diagnoseStackingContext({
  ancestorChain = [],
  overlay,
  competitor,
  competitorLaterInDom = false,
}) {
  const contexts = [];
  const clippers = [];
  const isFixed = overlay?.position === 'fixed';

  let fixedCbIdx = -1;
  if (isFixed) {
    for (let i = ancestorChain.length - 1; i >= 0; i -= 1) {
      if (createsFixedContainingBlock(ancestorChain[i])) {
        fixedCbIdx = i;
        break;
      }
    }
  }

  for (let i = 0; i < ancestorChain.length; i += 1) {
    const node = ancestorChain[i];
    const check = createsStackingContext(node);
    if (check.createsContext) {
      contexts.push({
        selector: node.selector,
        effectiveZIndex: check.effectiveZIndex,
        reasons: check.reasons,
      });
    }
    const canClip = !isFixed || (fixedCbIdx !== -1 && i <= fixedCbIdx);
    if (node.overflow && node.overflow !== 'visible' && canClip) {
      clippers.push({ selector: node.selector, overflow: node.overflow });
    }
  }

  const overlayZ = Number.isInteger(overlay?.zIndex) ? overlay.zIndex : 0;
  const competitorZ = Number.isInteger(competitor?.zIndex) ? competitor.zIndex : 0;
  const limitingContext = contexts[0] ?? null;

  const losesByOrderOrZ =
    limitingContext !== null &&
    (limitingContext.effectiveZIndex < competitorZ ||
      (competitorLaterInDom && limitingContext.effectiveZIndex === competitorZ));

  const trappedByStacking = losesByOrderOrZ && overlayZ > competitorZ;

  const clippedByOverflow = clippers.length > 0;
  const recommendations = [];

  if (trappedByStacking) {
    recommendations.push(
      `Pindahkan ${overlay.selector ?? 'overlay'} ke root stacking context (misalnya portal ke akhir <body>).`,
    );
    recommendations.push(
      `Atau naikkan z-index ${limitingContext.selector} di atas ${competitorZ}, atau hapus properti pemicu (${limitingContext.reasons.join(', ')}) jika tidak diperlukan.`,
    );
  }
  if (clippedByOverflow) {
    recommendations.push(
      `Leluhur ${clippers.map((c) => `${c.selector} (overflow: ${c.overflow})`).join(', ')} dapat memotong overlay; gunakan portal atau overflow-x: clip sesuai kebutuhan.`,
    );
  }

  return {
    trapped: trappedByStacking || clippedByOverflow,
    trappedByStacking,
    clippedByOverflow,
    limitingAncestor: limitingContext,
    clippers,
    allAncestorContexts: contexts,
    recommendations,
  };
}

export function analyzeGridTracks({
  containerWidthPx,
  minTrackPx,
  gapPx = 0,
  mode = 'auto-fit',
  itemCount = 1,
}) {
  if (
    !Number.isFinite(containerWidthPx) ||
    containerWidthPx <= 0 ||
    !Number.isFinite(minTrackPx) ||
    minTrackPx <= 0 ||
    !Number.isFinite(gapPx) ||
    gapPx < 0 ||
    !Number.isInteger(itemCount) ||
    itemCount < 0
  ) {
    throw new RangeError('Dimensi grid harus berupa angka valid positif dan itemCount bilangan bulat non-negatif.');
  }
  if (mode !== 'auto-fit' && mode !== 'auto-fill') {
    throw new RangeError(`mode grid harus auto-fit atau auto-fill, diterima: ${mode}`);
  }

  const guardedMin = Math.min(minTrackPx, containerWidthPx);
  const rawSlots = Math.floor((containerWidthPx + gapPx) / (guardedMin + gapPx));
  const totalTrackSlots = Math.max(1, rawSlots);
  const effectiveItems = itemCount === 0 ? 1 : itemCount;
  const occupiedColumns =
    mode === 'auto-fit' ? Math.max(1, Math.min(totalTrackSlots, effectiveItems)) : totalTrackSlots;

  const totalGap = Math.max(0, occupiedColumns - 1) * gapPx;
  const columnWidthPx = Number(((containerWidthPx - totalGap) / occupiedColumns).toFixed(2));

  return {
    mode,
    guardedMinPx: guardedMin,
    totalTrackSlots,
    renderedColumns: occupiedColumns,
    collapsedEmptyTracks: mode === 'auto-fit' ? Math.max(0, totalTrackSlots - occupiedColumns) : 0,
    columnWidthPx,
  };
}
