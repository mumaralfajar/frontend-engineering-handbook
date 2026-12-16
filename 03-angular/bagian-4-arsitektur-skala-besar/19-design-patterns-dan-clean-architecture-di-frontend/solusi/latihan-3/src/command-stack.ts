// File: src/command-stack.ts
export function createTransferCommandStack(initialIds: readonly string[] = []) {
  let current = [...initialIds];
  const undoStack: string[][] = [];

  return {
    getItems: (): readonly string[] => current,
    addDraft: (id: string): void => {
      undoStack.push([...current]);
      current = [...current, id];
    },
    undo: (): boolean => {
      const prev = undoStack.pop();
      if (!prev) return false;
      current = prev;
      return true;
    },
  };
}
