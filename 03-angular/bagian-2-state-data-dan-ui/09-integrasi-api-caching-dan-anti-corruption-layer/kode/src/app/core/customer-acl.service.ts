// File: src/app/core/customer-acl.service.ts
import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, type Signal, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

export interface CoreBankingCustomerDto {
  readonly cif_no: string;
  readonly full_name: string;
  readonly nik_raw: string;
  readonly balance_idr: number;
  readonly business_date_utc: string;
}

export interface FinCoreCustomerDomain {
  readonly cif: string;
  readonly fullName: string;
  readonly maskedNik: string;
  readonly balanceIdr: number;
  readonly businessDateWib: string;
}

export function maskNikBr04(nik: string): string {
  const digits = nik.replace(/\D/g, '');
  if (digits.length < 8) return '****';
  return `${digits.slice(0, 4)}${'*'.repeat(digits.length - 8)}${digits.slice(-4)}`;
}

export function mapCustomerDtoToDomain(
  dto: CoreBankingCustomerDto
): FinCoreCustomerDomain {
  if (!Number.isInteger(dto.balance_idr)) {
    throw new Error(`BR-02: Saldo core banking harus integer Rupiah.`);
  }
  const wibDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
  }).format(new Date(dto.business_date_utc));

  return {
    cif: dto.cif_no,
    fullName: dto.full_name.trim(),
    maskedNik: maskNikBr04(dto.nik_raw),
    balanceIdr: dto.balance_idr,
    businessDateWib: wibDate,
  };
}

@Injectable({ providedIn: 'root' })
export class CustomerAclService {
  private readonly http = inject(HttpClient);

  createCustomerHttpResource(cifSignal: Signal<string>) {
    return httpResource<FinCoreCustomerDomain>(
      () => `/api/v1/cif/${cifSignal()}`,
      {
        parse: (raw) => mapCustomerDtoToDomain(raw as CoreBankingCustomerDto),
      }
    );
  }

  createCustomerRxResource(cifSignal: Signal<string>) {
    return rxResource<FinCoreCustomerDomain, string>({
      params: () => cifSignal(),
      stream: ({ params }) =>
        this.http
          .get<CoreBankingCustomerDto>(`/api/v1/cif/${params}`)
          .pipe(map(mapCustomerDtoToDomain)),
    });
  }
}
