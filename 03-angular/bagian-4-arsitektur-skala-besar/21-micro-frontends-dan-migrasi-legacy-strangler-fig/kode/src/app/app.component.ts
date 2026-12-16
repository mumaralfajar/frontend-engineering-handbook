// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  inject,
} from '@angular/core';
import { createCustomElement } from '@angular/elements';
import { StranglerRouterService } from './core/strangler-router.service';
import { CifQuickCardComponent } from './widgets/cif-quick-card.component';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M21 · Native Federation &amp; Strangler Fig</h1>
      <p data-testid="route-target">
        Target /cif (JKT-01): {{ strangler.resolveRuntimeTarget('/cif', 'JKT-01') }}
      </p>
    </main>
  `,
})
export class AppComponent {
  readonly strangler = inject(StranglerRouterService);
  private readonly injector = inject(Injector);

  registerCifCustomElement(tagName = 'fc-cif-quick-card'): void {
    if (typeof customElements !== 'undefined' && !customElements.get(tagName)) {
      const elementCtor = createCustomElement(CifQuickCardComponent, {
        injector: this.injector,
      });
      customElements.define(tagName, elementCtor);
    }
  }
}
