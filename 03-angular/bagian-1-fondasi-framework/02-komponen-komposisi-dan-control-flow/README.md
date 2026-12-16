# Modul 02 · Komponen, Komposisi & Control Flow

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi Framework  
**Level:** Dasar  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami project Angular 22 Standalone & Signals dasar (Modul 01).

> **Ringkasan singkat:** Menguasai [Signal input](../../../05-lampiran/glosarium.md#signal-input) (`input()`, `input.required()`), `output()`, two-way `model()`, [Content projection](../../../05-lampiran/glosarium.md#content-projection) multi-slot (`<ng-content select>`), serta built-in control flow (`@if`, `@for ...; track`, `@empty`, `@switch`, `@let`) di Angular 22.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mendefinisikan kontrak komponen yang type-safe memakai `input()`, `input.required()`, `output()`, dan two-way `model()`.
2. Menyusun komposisi UI fleksibel dengan multi-slot `<ng-content select="...">` dan `ngTemplateOutlet`.
3. Menggunakan built-in control flow (`@if`, `@for ...; track`, `@empty`, `@switch`, `@let`) agar rendering daftar rekening FinCore berjalan cepat tanpa `CommonModule`.
4. Memigrasikan pola legacy (`@Input()`, `@Output()`, `*ngIf`, `*ngFor`) ke sintaks Angular 22 modern.

---

## Konsep

### 1. Signal Inputs, Outputs & Two-Way `model()`

Di Angular 22, input komponen tidak lagi memakai properti mutabel berdekorator `@Input()`, melainkan fungsi Signal read-only:
- **`input<T>(default)` & `input.required<T>()`:** Otomatis reaktif saat nilai dari parent berubah dan langsung terbaca di `computed()`.
- **`output<T>()`:** Pengganti `@Output() new EventEmitter<T>()` yang lebih ringan dan tidak bergantung pada RxJS `Subject`.
- **`model<T>()`:** Menyediakan two-way binding (`[(statusFilter)]`) berbasis Signal antara parent dan child component.

```mermaid
flowchart LR
    A["Parent: FinCore Ledger"] -->|"input.required() account"| B["AccountCardComponent"]
    A <-->|"[(filter)] model()"| C["FilterBarComponent"]
    B -->|"output() selected"| A
    B --> D["ng-content select card-actions"]
```

### 2. Built-In Control Flow & `@for ...; track`

Built-in control flow (`@if`, `@for`, `@empty`, `@switch`, `@let`) dikompilasi langsung ke instruksi template AOT tanpa perlu mengimpor `NgIf`/`NgFor`:
- `@for (acc of filteredAccounts(); track acc.cif)` mewajibkan `track` eksplisit agar Angular dapat mendaur ulang node DOM saat daftar rekening berubah.
- `@empty` menggantikan kondisi `*ngIf="list.length === 0"` yang rawan lupa.
- `@let` mendeklarasikan variabel lokal sementara yang bersih di dalam template HTML.

### Legacy Bridge Note

Codebase Angular v14–v17 masih memakai `@Input() account!: Account;` dan `*ngFor="let item of items; trackBy: trackByCif"` yang memerlukan `CommonModule`. Anda dapat menjalankan skematik migrasi resmi (`ng generate @angular/core:control-flow` dan `@angular/core:signal-input-migration`) secara bertahap per folder.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/app/account-card.component.ts`](kode/src/app/account-card.component.ts) — komponen kartu rekening dengan `input.required()`, `output()`, dan `<ng-content select="[card-actions]">`.
- [`kode/src/app/app.component.ts`](kode/src/app/app.component.ts) — filter rekening memakai `@let`, `@if`, `@for ...; track`, `@empty`, dan `@switch`.
- [`kode/src/app/app.component.spec.ts`](kode/src/app/app.component.spec.ts) — pengujian Vitest 5 via `TestBed`.

```powershell
cd 03-angular/bagian-1-fondasi-framework/02-komponen-komposisi-dan-control-flow/kode
.\uji.ps1
```

Hasil yang diharapkan: `ng build`, `tsc --noEmit`, `ng test --no-watch --no-progress`, dan `solusi/latihan-1..4` lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu gunakan kunci identitas unik yang stabil pada `track` (seperti `track acc.cif` atau `track tx.id`) dan hindari `track $index` untuk daftar yang dapat disaring, diurutkan, atau dihapus.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Memakai `track $index` pada daftar transaksi perbankan yang sering disortir ulang membuat Angular salah memetakan state DOM internal baris tabel ke data nasabah yang berbeda.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Penyaring Daftar Rekening untuk `@for` (`solusi/latihan-1/`):**
   Buat fungsi `filterAccounts(accounts, status)` yang menyaring rekening aktif atau terblokir.
2. **Latihan 2 — Penentu Label Status `@switch` (`solusi/latihan-2/`):**
   Implementasikan `resolveStatusBadge(status)` untuk memetakan status rekening (`ACTIVE`, `FROZEN`, `PENDING`) ke label UI.
3. **Latihan 3 — Validator Kunci `track` Unik (`solusi/latihan-3/`):**
   Tulis `assertUniqueTrackKeys(items, keyFn)` yang mendeteksi duplikasi kunci `track` sebelum rendering.
4. **Latihan 4 — Migrasi `@Input`/`*ngIf` ke Signal Input & `@if` (`solusi/latihan-4/`):**
   Buat `auditModernTemplateSyntax(template)` yang memastikan template tidak lagi memakai `*ngIf` / `*ngFor` lama.

---

## Di dunia nyata

Pada layar daftar CIF dan mutasi rekening FinCore (`fincore.test`), mengganti `*ngFor` lama dengan `@for ...; track acc.cif` dan Signal Inputs memangkas alokasi objek change detection sekaligus menyederhanakan komposisi tombol aksi maker-checker lewat `<ng-content select>`.

---

## Ringkasan

- `input()`, `input.required()`, `output()`, dan `model()` membentuk API komponen berbasis Signal yang type-safe.
- `@if`, `@for ...; track`, `@empty`, `@switch`, dan `@let` menghilangkan ketergantungan pada `CommonModule`.
- Multi-slot `<ng-content select>` memisahkan kerangka kartu UI dari tombol aksi domain.

---

## Referensi resmi

- [Angular Docs: Signal Inputs & Model Inputs](https://angular.dev/guide/components/inputs)
- [Angular Docs: Built-in Control Flow](https://angular.dev/guide/templates/control-flow)

---

## Checkpoint capstone

- [x] Komponen portal FinCore memakai Signal Inputs (`input()`, `output()`), `<ng-content select>`, serta `@if`/`@for ...; track` tanpa `NgModule` pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 01: Anatomi Project & Mental Model Rendering](../01-anatomi-project-dan-mental-model-rendering/README.md) · [Modul 03: Reactivity, Lifecycle & Side Effect →](../03-reactivity-lifecycle-dan-side-effect/README.md) · [Silabus](../../../SILABUS.md)
