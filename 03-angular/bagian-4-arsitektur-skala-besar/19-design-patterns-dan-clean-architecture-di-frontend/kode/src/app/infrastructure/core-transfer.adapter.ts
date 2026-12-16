// File: src/app/infrastructure/core-transfer.adapter.ts
import { Injectable } from '@angular/core';

export interface CoreTransferDto {
  readonly tx_ref: string;
  readonly amount_idr: number;
  readonly fee_idr: number;
}

export interface CleanTransferReceipt {
  readonly referenceId: string;
  readonly totalDebitIdr: number;
}

@Injectable({ providedIn: 'root' })
export class CoreTransferAdapter {
  toDomainReceipt(dto: CoreTransferDto): CleanTransferReceipt {
    if (!Number.isInteger(dto.amount_idr) || !Number.isInteger(dto.fee_idr)) {
      throw new Error('BR-02: Nominal transfer dan biaya wajib integer.');
    }
    return {
      referenceId: dto.tx_ref,
      totalDebitIdr: dto.amount_idr + dto.fee_idr,
    };
  }
}
