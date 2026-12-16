// File: src/app/core/fincore-overlay.service.ts
import { Overlay, type OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { Injectable, inject, signal } from '@angular/core';
import { OverlayConfirmPanelComponent } from '../shared/overlay-confirm-panel.component';

@Injectable({ providedIn: 'root' })
export class FincoreOverlayService {
  private readonly overlay = inject(Overlay);
  private activeRef: OverlayRef | null = null;
  readonly isOpen = signal(false);

  openConfirmDialog(): OverlayRef {
    this.close();
    const ref = this.overlay.create({
      hasBackdrop: true,
      scrollStrategy: this.overlay.scrollStrategies.block(),
      positionStrategy: this.overlay
        .position()
        .global()
        .centerHorizontally()
        .centerVertically(),
    });
    ref.attach(new ComponentPortal(OverlayConfirmPanelComponent));
    this.activeRef = ref;
    this.isOpen.set(true);
    return ref;
  }

  close(): void {
    if (this.activeRef) {
      this.activeRef.dispose();
      this.activeRef = null;
    }
    this.isOpen.set(false);
  }
}
