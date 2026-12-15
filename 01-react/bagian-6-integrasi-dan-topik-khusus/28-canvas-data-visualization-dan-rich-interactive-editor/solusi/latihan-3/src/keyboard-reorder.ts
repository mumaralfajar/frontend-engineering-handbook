// File: src/keyboard-reorder.ts
export function moveItemByDirection<T>(
  list: readonly T[],
  index: number,
  direction: 'up' | 'down',
): readonly T[] {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || index >= list.length || targetIndex < 0 || targetIndex >= list.length) {
    return list;
  }
  const copy = [...list];
  const current = copy[index]!;
  copy[index] = copy[targetIndex]!;
  copy[targetIndex] = current;
  return copy;
}
