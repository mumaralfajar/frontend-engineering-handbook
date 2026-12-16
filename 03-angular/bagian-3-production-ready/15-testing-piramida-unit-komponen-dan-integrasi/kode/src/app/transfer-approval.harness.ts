// File: src/app/transfer-approval.harness.ts
import { ComponentHarness } from '@angular/cdk/testing';
import { MatButtonHarness } from '@angular/material/button/testing';

export class TransferApprovalHarness extends ComponentHarness {
  static hostSelector = 'fc-transfer-approval';

  private readonly getCountEl = this.locatorFor('[data-testid="pending-count"]');

  async approveById(txId: string): Promise<void> {
    const btn = await this.locatorFor(
      MatButtonHarness.with({ text: `Setujui ${txId}` })
    )();
    await btn.click();
  }

  async getPendingText(): Promise<string> {
    const el = await this.getCountEl();
    return el.text();
  }
}
