// File: src/app/transfer-confirm.harness.ts
import { ComponentHarness } from '@angular/cdk/testing';
import { MatButtonHarness } from '@angular/material/button/testing';

export class TransferConfirmHarness extends ComponentHarness {
  static hostSelector = 'fc-root';

  private readonly getOpenButton = this.locatorFor(
    MatButtonHarness.with({ text: 'Buka Konfirmasi' })
  );
  private readonly getConfirmButton = this.locatorForOptional(
    MatButtonHarness.with({ text: 'Setujui Sekarang' })
  );
  private readonly getStatusEl = this.locatorFor('[data-testid="auth-status"]');

  async openDialog(): Promise<void> {
    const btn = await this.getOpenButton();
    await btn.click();
  }

  async confirmIfVisible(): Promise<boolean> {
    const btn = await this.getConfirmButton();
    if (!btn) return false;
    await btn.click();
    return true;
  }

  async getStatusText(): Promise<string> {
    const el = await this.getStatusEl();
    return el.text();
  }
}
