// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CustomerAclService } from './core/customer-acl.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M09 · HttpClient, httpResource &amp; ACL</h1>
      @if (customerResource.isLoading()) {
        <p data-testid="loading">Memuat profil CIF...</p>
      } @else if (customerResource.hasValue()) {
        @let customer = customerResource.value();
        <section data-testid="customer-card">
          <p>{{ customer.fullName }} ({{ customer.cif }})</p>
          <p data-testid="masked-nik">NIK: {{ customer.maskedNik }}</p>
          <p data-testid="balance">Saldo: Rp {{ customer.balanceIdr }}</p>
        </section>
      } @else if (customerResource.error()) {
        <p role="alert" data-testid="error">Gagal memuat profil CIF.</p>
      }
    </main>
  `,
})
export class AppComponent {
  private readonly acl = inject(CustomerAclService);
  readonly activeCif = signal('CIF-001');
  readonly customerResource = this.acl.createCustomerHttpResource(this.activeCif);
}
