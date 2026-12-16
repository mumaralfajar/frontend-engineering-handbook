// File: src/app/customers.component.ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'fc-customers-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2>Daftar Nasabah CIF</h2>
      <a routerLink="/customers/CIF-1001">Buka CIF-1001</a>
    </section>
  `,
})
export class CustomersComponent {}
