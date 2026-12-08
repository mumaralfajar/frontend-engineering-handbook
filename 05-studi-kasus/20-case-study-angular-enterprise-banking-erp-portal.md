# Bab 20: Studi Kasus Angular — Enterprise Banking & ERP Portal (FinCore)

> **Bagian:** 05 — Studi Kasus Arsitektur & Perbandingan Keputusan | **Level:** Architect | **Prasyarat:** [Bab 11](../03-state-data-dan-rendering/11-state-management-dan-arsitektur-data.md)–[Bab 18](../04-keamanan-kualitas-dan-enterprise/18-enterprise-scale-monorepo-microfrontends-dan-devops.md) | **Estimasi Baca:** 60 menit

[Daftar Isi](../README.md) | [← Bab 19: Studi Kasus React — Consumer E-Commerce](./19-case-study-react-consumer-ecommerce-platform.md) | [Bab Berikutnya: Perbandingan Keputusan Teknis & Selection Guide →](./21-perbandingan-keputusan-teknis-dan-framework-selection-guide.md)

---

## 1. Konteks Bisnis & Persyaratan Regulasi *FinCore Enterprise Portal*

**FinCore Enterprise Portal** adalah portal operasional *Core Banking & Treasury ERP* internal yang melayani 5.000+ staf bank, auditor, dan petugas kepatuhan. Karakteristik dan tantangan utamanya sangat kontras dengan *NusaMarket*:
- **Skala Tim & Umur Sistem**: 35+ frontend engineers terbagi dalam 6 domain squad dengan proyeksi umur aplikasi **7–10 tahun** — konsistensi kode, stabilitas upgrade mayor, dan penegakan batas modul adalah segalanya.
- **Keamanan & Kepatuhan Ketat (OJK / ISO 27001)**: Autentikasi via **Keycloak SSO (OIDC)** melalui **BFF Gateway**; kontrol akses **RBAC + ABAC (*Four-Eyes / Maker-Checker Principle*)** di mana pembuat transaksi dilarang keras menyetujui transaksinya sendiri; dan **Immutable Audit Trail** untuk setiap aksi.
- **Form Regulasi Kompleks**: Formulir *Cross-Border Wire Transfer* berisi 45+ field lintas 4 langkah, validasi asinkron kode SWIFT/IBAN, aturan ambang batas lintas-field (*jika nilai > Rp 500 juta wajib lampirkan dokumen underlying*), dan custom input mata uang yang diaudit ketat.
- **Monitoring Realtime Volume Tinggi**: Layar pemantauan fraud & buku besar (*ledger*) menerima ratusan pembaruan transaksi per detik melalui WebSocket.
- **SEO Tidak Dibutuhkan**: 100% berada di balik VPN/login korporat, sehingga tidak butuh server SSR publik — berjalan sebagai CSR SPA + Nginx terisolasi dengan *Zoneless / OnPush* performa tinggi.

---

## 2. Architecture Decision Record (ADR): Mengapa Stack Angular v19+ + Nx?

| Keputusan Stack | Pilihan Final | Alasan Arsitektural | Trade-off yang Diterima |
| :--- | :--- | :--- | :--- |
| **Framework & Mode** | **Angular v19+ (Standalone, Signals, `OnPush` / Zoneless)** | Struktur *opinionated* seragam lintas 6 squad; `ng update` codemods menjamin jalur upgrade multi-tahun yang terprediksi; Signals + Zoneless menjamin performa UI tabel transaksi berat. | Kurva belajar RxJS + Signals + DI awal lebih curam dibanding React dasar; butuh standar onboarding yang jelas. |
| **Workspace & Governance** | **Nx Monorepo + `@nx/enforce-module-boundaries`** | Memisahkan aplikasi menjadi 20+ domain library (`feature`, `data-access`, `ui`, `util`) dengan tag boundary yang mencegah ketergantungan liar antar squad. | Penambahan konfigurasi Nx di CI, terbayar lunas oleh fitur `affected` test/build. |
| **State & Async Stream** | **NgRx SignalStore + RxJS** | SignalStore menangani state terstruktur per fitur dengan sedikit boilerplate; RxJS (`bufferTime`, `switchMap`, `exhaustMap`) unggul mutlak untuk stream WebSocket fraud berkecepatan tinggi dan queue refresh token. | Tim wajib disiplin menjaga kapan memakai Signals vs RxJS. |
| **Forms & UI Suite** | **Typed Reactive Forms + Angular Material M3 + Angular CDK** | `NonNullableFormBuilder`, `AsyncValidatorFn`, dan `ControlValueAccessor` built-in serta `ComponentHarness` untuk test form yang stabil selama bertahun-tahun. | Tampilan mengikuti pakem Material 3 (sangat tepat untuk portal operasional bank, bukan editorial marketing). |

---

## 3. Diagram Arsitektur Sistem & Struktur Nx Monorepo

```mermaid
flowchart TD
    B["Staff Browser (Angular v19+ Zoneless SPA)"] -->|"HttpOnly Session + CSRF Header"| BFF["BFF Security Gateway (Node/Go)"]
    BFF <-->|"OIDC Auth Code + PKCE"| KC["Keycloak SSO / Identity Provider"]
    BFF -->|"Bearer Token + traceparent"| GW["API Gateway"]
    GW --> TX["Wire Transfer & Maker-Checker Service"]
    GW --> AUD["Immutable Audit Log Service"]
    B <-->|"WSS Authenticated Stream"| WS["Realtime Fraud & Ledger Bus"]
    B -. "Errors & Traces" .-> OBS["OpenTelemetry + Sentry On-Premise"]
```

### Struktur Domain Libraries di Nx Monorepo

```text
libs/
├── shared/
│   ├── ui-kit/                 # tag: scope:shared, type:ui (CurrencyInput CVA, Material wrappers)
│   ├── auth-security/          # tag: scope:shared, type:data-access (Guards, Interceptors, RBAC)
│   └── audit-telemetry/        # tag: scope:shared, type:util (AuditTrailService, OTel)
├── treasury/
│   ├── feature-wire-transfer/  # tag: scope:treasury, type:feature
│   ├── feature-approvals/      # tag: scope:treasury, type:feature (Maker-Checker queue)
│   └── data-access-treasury/   # tag: scope:treasury, type:data-access (SignalStore & API)
└── fraud-monitor/
    ├── feature-live-ledger/    # tag: scope:fraud, type:feature
    └── data-access-fraud/      # tag: scope:fraud, type:data-access (WebSocket + bufferTime)
```

---

## 4. Deep Walkthrough Kode Inti Production

### 4.1 BFF Auth Refresh Queue (`HttpInterceptorFn`) + ABAC Maker-Checker Guard & Directive

Di *FinCore*, `FourEyesApprovalGuard` dan `*appCanApprove` menegakkan aturan bahwa Maker yang membuat transaksi **tidak boleh** melihat tombol Approve untuk transaksi miliknya sendiri:

```typescript
// libs/shared/auth-security/src/lib/maker-checker.directive.ts
import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from "@angular/core";
import { AuthContextStore } from "./auth-context.store";

@Directive({ selector: "[appCanApproveTx]" })
export class CanApproveTxDirective {
  readonly appCanApproveTx = input.required<{ createdByUserId: string; amountIDR: number }>();

  private readonly tpl = inject(TemplateRef<unknown>);
  private readonly vcr = inject(ViewContainerRef);
  private readonly auth = inject(AuthContextStore);
  private rendered = false;

  constructor() {
    effect(() => {
      const tx = this.appCanApproveTx();
      const user = this.auth.currentUser();

      // ABAC Policy: wajib punya izin + BUKAN pembuat transaksi + di bawah limit persetujuan!
      const isAllowed =
        !!user &&
        user.permissions.includes("TREASURY_APPROVE") &&
        tx.createdByUserId !== user.id &&
        tx.amountIDR <= user.maxApprovalLimitIDR;

      if (isAllowed && !this.rendered) {
        this.vcr.createEmbeddedView(this.tpl);
        this.rendered = true;
      } else if (!isAllowed && this.rendered) {
        this.vcr.clear();
        this.rendered = false;
      }
    });
  }
}
```

### 4.2 Regulatory Wire Transfer Form (Typed Reactive Forms + Async SWIFT Check + Cross-Field Rule)

```typescript
// libs/treasury/feature-wire-transfer/src/lib/wire-transfer-form.component.ts
import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import {
  AbstractControl,
  AsyncValidatorFn,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from "@angular/forms";
import { catchError, map, of, switchMap, timer } from "rxjs";
import { CurrencyInputComponent } from "@fincore/shared/ui-kit";
import { TreasuryApiService } from "@fincore/treasury/data-access";

// Cross-field regulatory threshold: di atas 500 juta wajib menyertakan nomor dokumen L/C atau invoice!
const regulatoryThresholdValidator: ValidatorFn = (
  group: AbstractControl
): ValidationErrors | null => {
  const amount = Number(group.get("amountIDR")?.value ?? 0);
  const docRef = String(group.get("underlyingDocRef")?.value ?? "").trim();
  if (amount > 500_000_000 && docRef.length < 6) {
    return { underlyingDocRequiredForHighValue: true };
  }
  return null;
};

function swiftCodeValidator(api: TreasuryApiService): AsyncValidatorFn {
  return (control: AbstractControl) => {
    const code = String(control.value ?? "").trim().toUpperCase();
    if (code.length < 8) return of(null);
    return timer(350).pipe(
      switchMap(() => api.verifySwiftCode(code)),
      map((valid) => (valid ? null : { invalidSwiftBank: true })),
      catchError(() => of(null))
    );
  };
}

@Component({
  selector: "fincore-wire-transfer-form",
  imports: [ReactiveFormsModule, CurrencyInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submitTransfer()">
      <label for="swift">Kode SWIFT Bank Tujuan</label>
      <input id="swift" formControlName="beneficiarySwift" />
      @if (form.controls.beneficiarySwift.pending) {
        <small>Memverifikasi SWIFT ke direktori bank...</small>
      }

      <label for="amt">Nominal (IDR)</label>
      <!-- Custom ControlValueAccessor dari shared UI kit -->
      <app-currency-input id="amt" formControlName="amountIDR" />

      <label for="doc">Referensi Dokumen Underlying (Wajib > Rp 500 Juta)</label>
      <input id="doc" formControlName="underlyingDocRef" />
      @if (form.hasError("underlyingDocRequiredForHighValue")) {
        <p role="alert">Transaksi di atas Rp 500.000.000 wajib melampirkan nomor dokumen referensi.</p>
      }

      <button type="submit" [disabled]="form.invalid || form.pending">
        Ajukan ke Checker
      </button>
    </form>
  `,
})
export class WireTransferFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(TreasuryApiService);

  protected readonly form = this.fb.group(
    {
      beneficiarySwift: this.fb.control("", {
        validators: [Validators.required, Validators.minLength(8)],
        asyncValidators: [swiftCodeValidator(this.api)],
      }),
      amountIDR: this.fb.control(0, [Validators.required, Validators.min(100_000)]),
      underlyingDocRef: this.fb.control(""),
    },
    { validators: [regulatoryThresholdValidator] }
  );

  protected submitTransfer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const payload = this.form.getRawValue();
    this.api.createMakerRequest(payload).subscribe();
  }
}
```

### 4.3 Realtime Fraud & Ledger Monitor (WebSocket + `bufferTime` Backpressure + NgRx SignalStore + Virtual Scroll)

Jika 300 transaksi masuk dalam 1 detik lewat WebSocket, melakukan update store 300x/detik akan membebani browser. Solusi produksi memakai **`bufferTime(250)`** untuk menggabungkan batch transaksi setiap 250ms sebelum memperbarui **NgRx SignalStore**, lalu dirender memakai **`CdkVirtualScrollViewport`** agar hanya ~25 baris yang berada di DOM!

```typescript
// libs/fraud-monitor/data-access-fraud/src/lib/live-ledger.store.ts
import { computed, inject } from "@angular/core";
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from "@ngrx/signals";
import { rxMethod } from "@ngrx/signals/rxjs-interop";
import { bufferTime, filter, pipe, tap } from "rxjs";
import { FraudSocketService, type LedgerEvent } from "./fraud-socket.service";

interface LiveLedgerState {
  events: readonly LedgerEvent[];
  onlyHighRisk: boolean;
}

export const LiveLedgerStore = signalStore(
  withState<LiveLedgerState>({ events: [], onlyHighRisk: false }),
  withComputed(({ events, onlyHighRisk }) => ({
    visibleEvents: computed(() =>
      onlyHighRisk() ? events().filter((e) => e.riskScore >= 80) : events()
    ),
    highRiskCount: computed(() => events().filter((e) => e.riskScore >= 80).length),
  })),
  withMethods((store) => ({
    toggleHighRiskFilter(): void {
      patchState(store, (s) => ({ onlyHighRisk: !s.onlyHighRisk }));
    },
    ingestStream: rxMethod<readonly LedgerEvent[]>(
      pipe(
        tap((batch) => {
          // Pertahankan maksimal 5.000 baris terbaru di memori browser (sliding window)
          patchState(store, (s) => ({
            events: [...batch, ...s.events].slice(0, 5000),
          }));
        })
      )
    ),
  })),
  withHooks({
    onInit(store, socket = inject(FraudSocketService)) {
      const batched$ = socket.stream$().pipe(
        bufferTime(250),
        filter((batch) => batch.length > 0)
      );
      store.ingestStream(batched$);
    },
  })
);
```

### 4.4 Maker-Checker Audit Trail Hook

Setiap kali Checker menekan tombol Approve/Reject, `AuditService` wajib menyertakan `X-Correlation-Id` dan mencatat metadata aksi (*who, what, decision, reason*) yang sinkron dengan backend microservice agar tidak ada persetujuan tanpa jejak audit.

---

## 5. Compliance, Security, Testing & CI Governance

| Pilar | Standar Wajib di *FinCore* |
| :--- | :--- |
| **Security & Compliance** | **Zero tokens in browser storage** (100% BFF `HttpOnly` Cookie + CSRF); CSP `frame-ancestors 'none'`; `DomSanitizer` ketat + Trusted Types; setiap mutasi wajib melalui `exhaustMap` (mencegah persetujuan ganda) + backend `Maker !== Checker` check. |
| **Testing Stability** | Unit test validator & audit rules → Integration test form & approval memakai **Angular Material `ComponentHarness` + MSW** (tidak rapuh terhadap perubahan DOM Material!) → Playwright E2E multi-role (skenario Login sebagai Maker lalu Login sesi terpisah sebagai Checker). |
| **CI Governance (Nx)** | `nx affected -t lint,test,build` + `@nx/enforce-module-boundaries` memblokir PR yang melanggar isolasi antar domain `treasury` dan `fraud`. |

---

## 6. Anti-Pattern (Bad) vs Production Best Practice (Good)

```typescript
// BAD: Menyambungkan WebSocket ledger langsung ke array tanpa `bufferTime` dan tanpa batas ukuran `.slice(0, 5000)`
// Setelah 2 jam dibuka oleh staf monitoring, tab browser memakan 2GB RAM dan crash Out-of-Memory!

// GOOD: Selalu terapkan (1) `bufferTime` backpressure, (2) batas panjang sliding window di SignalStore,
// dan (3) `cdk-virtual-scroll-viewport` agar jumlah node DOM konstan (~25 baris).
```

---

## 7. Legacy Bridge Note

Banyak portal bank internal saat ini masih berjalan di Angular v12–v16 dengan **NgModules raksasa**, `Zone.js`, `@Input`/`@Output`, dan NgRx `Store` klasik + `Effects`. Migrasi ke arsitektur modern di *FinCore* dapat dijalankan bertahap per domain library Nx: aktifkan `ng g @angular/core:standalone` + control-flow schematics per library, ganti fitur baru dengan **NgRx SignalStore**, dan uji kesiapan **Zoneless** per rute sebelum melepas `Zone.js` sepenuhnya.

---

## 8. Cek Pemahaman & Mini-Challenge

1. **Four-Eyes Principle**: Mengapa directive `*appCanApproveTx` di frontend saja tidak cukup memenuhi regulasi perbankan, dan lapisan mana yang wajib memvalidasi ulang aturan `createdByUserId !== currentUser.id`?
2. **Backpressure & Memory Leak**: Sebutkan dua mekanisme di `LiveLedgerStore` yang mencegah aplikasi monitoring 8 jam nonstop mengalami lag UI dan *Out-of-Memory* crash!
3. **Mini-Challenge**: Rancang unit/integration test menggunakan **Vitest + MSW** untuk `WireTransferFormComponent` yang memverifikasi: (a) error validasi regulasi muncul ketika nominal `600_000_000` tetapi `underlyingDocRef` kosong, dan (b) tombol submit tetap nonaktif selama status async SWIFT validator masih `pending`.

---

[Daftar Isi](../README.md) | [← Bab 19: Studi Kasus React — Consumer E-Commerce](./19-case-study-react-consumer-ecommerce-platform.md) | [Bab Berikutnya: Perbandingan Keputusan Teknis & Selection Guide →](./21-perbandingan-keputusan-teknis-dan-framework-selection-guide.md)
