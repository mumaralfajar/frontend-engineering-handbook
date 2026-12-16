// File: src/app/features/cif-search/cif-search.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, startWith, switchMap } from 'rxjs';
import {
  CustomerDirectoryService,
  type CustomerRecord,
} from '../../core/fincore.tokens';
import { MaskNikPipe } from '../../shared/mask-nik.pipe';

@Component({
  selector: 'fc-cif-search',
  imports: [RouterLink, MaskNikPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2>Pencarian Nasabah CIF (BR-03 &amp; BR-04)</h2>
      <input
        type="search"
        aria-label="Cari CIF atau Nama"
        (input)="onSearchInput($event)"
      />
      @if (customers().length > 0) {
        <ul>
          @for (c of customers(); track c.cif) {
            <li [attr.data-cif]="c.cif">
              <strong>{{ c.fullName }}</strong> ({{ c.cif }}) — NIK:
              <span data-testid="nik-masked">{{ c.nik | maskNik }}</span>
              <a [routerLink]="['/cif', c.cif]">Detail</a>
            </li>
          }
        </ul>
      } @else {
        <p data-testid="cif-empty">Nasabah tidak ditemukan.</p>
      }
    </section>
  `,
})
export class CifSearchComponent {
  private readonly directory = inject(CustomerDirectoryService);
  private readonly query$ = new Subject<string>();

  readonly customers = toSignal(
    this.query$.pipe(
      startWith(''),
      switchMap((q) => this.directory.searchCustomers(q))
    ),
    { initialValue: [] as CustomerRecord[] }
  );

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query$.next(value);
  }

  search(query: string): void {
    this.query$.next(query);
  }
}
