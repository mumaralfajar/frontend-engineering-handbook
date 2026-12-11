// File: src/tree-updater.mjs
export function updateDepartmentBudget(orgState, deptId, nextBudgetIdr) {
  const exists = orgState.departments.some((d) => d.id === deptId);
  if (!exists) return orgState;

  return {
    ...orgState,
    departments: orgState.departments.map((dept) =>
      dept.id === deptId ? { ...dept, budgetIdr: nextBudgetIdr } : dept,
    ),
  };
}

export function demonstrateShallowCopyVsStructuredClone(original) {
  const shallow = { ...original };
  const deep = structuredClone(original);

  return {
    shallowSharesNested: Object.is(shallow.settings, original.settings),
    deepSharesNested: Object.is(deep.settings, original.settings),
  };
}
