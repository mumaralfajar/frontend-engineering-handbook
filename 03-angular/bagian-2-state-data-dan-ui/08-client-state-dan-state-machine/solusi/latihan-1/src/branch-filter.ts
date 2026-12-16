// File: src/branch-filter.ts
export type BranchCode = 'ALL' | 'JKT-01' | 'SBY-02' | 'BDG-03';

export interface BranchFilterState {
  readonly branch: BranchCode;
  readonly history: readonly BranchCode[];
}

export function createBranchFilterModel(initial: BranchCode = 'ALL') {
  let state: BranchFilterState = { branch: initial, history: [initial] };
  return {
    getSnapshot: (): BranchFilterState => state,
    select: (next: BranchCode): BranchFilterState => {
      state = {
        branch: next,
        history: [...state.history, next],
      };
      return state;
    },
    reset: (): BranchFilterState => {
      state = { branch: 'ALL', history: [...state.history, 'ALL'] };
      return state;
    },
  };
}
