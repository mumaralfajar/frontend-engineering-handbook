// File: src/filter-accounts.ts

export interface SimpleAccount {
  cif: string;
  status: 'ACTIVE' | 'FROZEN';
}

export function filterAccounts(
  accounts: SimpleAccount[],
  status: 'ALL' | 'ACTIVE' | 'FROZEN'
): SimpleAccount[] {
  if (status === 'ALL') return accounts;
  return accounts.filter((a) => a.status === status);
}
