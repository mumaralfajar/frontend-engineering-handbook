// File: src/stacking-debugger.mjs
export function detectContextTrigger(el = {}) {
  const triggers = [];
  const hasZ = Number.isInteger(el.zIndex);

  if ((el.position === 'relative' || el.position === 'absolute') && hasZ) {
    triggers.push(`${el.position} + z-index:${el.zIndex}`);
  }
  if (el.position === 'fixed' || el.position === 'sticky') {
    triggers.push(`position:${el.position}`);
  }
  if (typeof el.opacity === 'number' && el.opacity < 1) {
    triggers.push(`opacity:${el.opacity}`);
  }
  if (el.transform && el.transform !== 'none') {
    triggers.push(`transform:${el.transform}`);
  }
  if (el.filter && el.filter !== 'none') {
    triggers.push(`filter:${el.filter}`);
  }
  if (el.isolation === 'isolate') {
    triggers.push('isolation:isolate');
  }
  return {
    createsStackingContext: triggers.length > 0,
    zIndexInParent: hasZ ? el.zIndex : 0,
    triggers,
  };
}

function createsContainingBlockForFixed(node = {}) {
  return (
    (node.transform && node.transform !== 'none') ||
    (node.filter && node.filter !== 'none') ||
    (node.backdropFilter && node.backdropFilter !== 'none') ||
    (node.perspective && node.perspective !== 'none')
  );
}

export function diagnoseTrappedOverlay({
  ancestors = [],
  overlay,
  rival,
  rivalLaterInDom = false,
}) {
  const contextAncestors = [];
  const clippedAncestors = [];
  const isFixed = overlay?.position === 'fixed';

  let fixedCbIdx = -1;
  if (isFixed) {
    for (let i = ancestors.length - 1; i >= 0; i -= 1) {
      if (createsContainingBlockForFixed(ancestors[i])) {
        fixedCbIdx = i;
        break;
      }
    }
  }

  for (let i = 0; i < ancestors.length; i += 1) {
    const node = ancestors[i];
    const info = detectContextTrigger(node);
    if (info.createsStackingContext) {
      contextAncestors.push({
        selector: node.selector,
        zIndexInParent: info.zIndexInParent,
        triggers: info.triggers,
      });
    }
    const canClip = !isFixed || (fixedCbIdx !== -1 && i <= fixedCbIdx);
    if (node.overflow && node.overflow !== 'visible' && canClip) {
      clippedAncestors.push({ selector: node.selector, overflow: node.overflow });
    }
  }

  const blocker = contextAncestors[0] ?? null;
  const effectiveZ = blocker ? blocker.zIndexInParent : (Number.isInteger(overlay?.zIndex) ? overlay.zIndex : 0);
  const losesRank =
    effectiveZ < rival.zIndex || (rivalLaterInDom && effectiveZ === rival.zIndex);
  const isZTrapped = blocker !== null && losesRank && overlay.zIndex > rival.zIndex;

  return {
    winsVisualBattle: !losesRank && clippedAncestors.length === 0,
    isZTrapped,
    blocker,
    clippedAncestors,
    fix: isZTrapped
      ? `Render ${overlay.selector} lewat portal di root atau hilangkan pemicu (${blocker.triggers.join(', ')}) pada ${blocker.selector}.`
      : clippedAncestors.length > 0
        ? `Gunakan portal ke <body> karena ${clippedAncestors.map((c) => c.selector).join(', ')} melakukan clipping overflow.`
        : 'Urutan stacking aman.',
  };
}
