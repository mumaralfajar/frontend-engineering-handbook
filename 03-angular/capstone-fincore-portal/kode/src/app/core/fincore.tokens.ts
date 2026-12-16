// File: src/app/core/fincore.tokens.ts
import { Injectable, InjectionToken } from '@angular/core';
import { type Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

export interface FinCorePortalConfig {
  bankName: string;
  domain: string;
  defaultBranch: string;
}

export const FINCORE_PORTAL_CONFIG = new InjectionToken<FinCorePortalConfig>(
  'FINCORE_PORTAL_CONFIG',
  {
    providedIn: 'root',
    factory: () => ({
      bankName: 'Bank Nusantara Digital',
      domain: 'fincore.test',
      defaultBranch: 'JKT-01',
    }),
  }
);

export interface CustomerRecord {
  cif: string;
  fullName: string;
  nik: string;
  accountNo: string;
  balanceIdr: number;
}

const MOCK_CUSTOMERS: CustomerRecord[] = [
  {
    cif: 'CIF-1001',
    fullName: 'Siti Rahmawati',
    nik: '3171000000000001',
    accountNo: '101-0001-001',
    balanceIdr: 45000000,
  },
  {
    cif: 'CIF-1002',
    fullName: 'Budi Santoso',
    nik: '3273000000000002',
    accountNo: '101-0002-002',
    balanceIdr: 12500000,
  },
];

@Injectable({ providedIn: 'root' })
export class CustomerDirectoryService {
  searchCustomers(query: string): Observable<CustomerRecord[]> {
    const q = query.trim().toLowerCase();
    const matched = q
      ? MOCK_CUSTOMERS.filter(
          (c) =>
            c.cif.toLowerCase().includes(q) ||
            c.fullName.toLowerCase().includes(q)
        )
      : MOCK_CUSTOMERS;
    const latency = q === 'slow' ? 80 : 10;
    return of(matched).pipe(delay(latency));
  }

  findByCif(cif: string): CustomerRecord | undefined {
    return MOCK_CUSTOMERS.find((c) => c.cif === cif);
  }

  submitTransfer(payload: {
    sourceAccount: string;
    targetAccount: string;
    amountIdr: number;
    idempotencyKey: string;
  }): Observable<{ receiptId: string; idempotencyKey: string }> {
    return of({
      receiptId: `FC-TRX-${payload.idempotencyKey}`,
      idempotencyKey: payload.idempotencyKey,
    }).pipe(delay(40));
  }
}
