// File: src/app/libs/transfer/data-access/transfer-queue.service.ts
import { Injectable, signal } from '@angular/core';
import { formatRupiahBr02 } from '../../shared/util/rupiah.util';

export interface TransferItem {
  readonly id: string;
  readonly amountIdr: number;
}

@Injectable({ providedIn: 'root' })
export class TransferQueueService {
  private readonly itemsSignal = signal<readonly TransferItem[]>([
    { id: 'TX-1801', amountIdr: 2500000 },
  ]);

  readonly items = this.itemsSignal.asReadonly();

  describeItem(item: TransferItem): string {
    return `${item.id} (${formatRupiahBr02(item.amountIdr)})`;
  }
}
