// File: src/app/features/mutations/mutation-queue.harness.ts
import { ComponentHarness } from '@angular/cdk/testing';
import { MatButtonHarness } from '@angular/material/button/testing';

export class MutationQueueHarness extends ComponentHarness {
  static hostSelector = 'fc-mutation-queue';

  private readonly getPendingCountEl = this.locatorFor(
    '[data-testid="pending-count"]'
  );
  private readonly getApproveConfirmBtn = this.locatorForOptional(
    MatButtonHarness.with({ text: 'Setujui Mutasi' })
  );

  async clickAuthorizeFor(txId: string): Promise<void> {
    const btn = await this.locatorFor(
      MatButtonHarness.with({ text: `Otorisasi ${txId}` })
    )();
    await btn.click();
  }

  async confirmApproveIfVisible(): Promise<boolean> {
    const btn = await this.getApproveConfirmBtn();
    if (!btn) return false;
    await btn.click();
    return true;
  }

  async getPendingText(): Promise<string> {
    const el = await this.getPendingCountEl();
    return el.text();
  }
}
