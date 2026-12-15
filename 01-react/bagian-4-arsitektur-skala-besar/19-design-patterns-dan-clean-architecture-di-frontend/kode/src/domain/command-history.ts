// File: src/domain/command-history.ts
export interface StateCommand<TState> {
  readonly label: string;
  execute: (state: TState) => TState;
  undo: (state: TState) => TState;
}

export interface CommandHistoryState<TState> {
  current: TState;
  past: readonly StateCommand<TState>[];
  future: readonly StateCommand<TState>[];
}

export function createInitialHistory<TState>(initial: TState): CommandHistoryState<TState> {
  return { current: initial, past: [], future: [] };
}

export function applyCommand<TState>(
  history: CommandHistoryState<TState>,
  command: StateCommand<TState>,
): CommandHistoryState<TState> {
  return {
    current: command.execute(history.current),
    past: [...history.past, command],
    future: [],
  };
}

export function undoCommand<TState>(
  history: CommandHistoryState<TState>,
): CommandHistoryState<TState> {
  const last = history.past[history.past.length - 1];
  if (!last) return history;
  return {
    current: last.undo(history.current),
    past: history.past.slice(0, -1),
    future: [last, ...history.future],
  };
}

export function redoCommand<TState>(
  history: CommandHistoryState<TState>,
): CommandHistoryState<TState> {
  const next = history.future[0];
  if (!next) return history;
  return {
    current: next.execute(history.current),
    past: [...history.past, next],
    future: history.future.slice(1),
  };
}
