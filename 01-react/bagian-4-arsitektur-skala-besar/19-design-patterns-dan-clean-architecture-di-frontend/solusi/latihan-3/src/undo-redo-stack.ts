// File: src/undo-redo-stack.ts
export interface Command<T> {
  execute: (state: T) => T;
  undo: (state: T) => T;
}

export function createUndoRedoStack<T>(initial: T, maxHistory = 20) {
  let current = initial;
  let past: Command<T>[] = [];
  let future: Command<T>[] = [];

  return {
    getState: () => current,
    execute(cmd: Command<T>) {
      current = cmd.execute(current);
      past = [...past, cmd].slice(-maxHistory);
      future = [];
    },
    undo() {
      const last = past[past.length - 1];
      if (!last) return;
      current = last.undo(current);
      past = past.slice(0, -1);
      future = [last, ...future];
    },
    redo() {
      const next = future[0];
      if (!next) return;
      current = next.execute(current);
      past = [...past, next];
      future = future.slice(1);
    },
  };
}
