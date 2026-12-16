# Modul 05 · Routing & Navigasi

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi Framework  
**Level:** Menengah  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami Standalone Components dan `inject()` (Modul 01–04).

> **Ringkasan singkat:** Mengonfigurasi router modern Angular 22 (`provideRouter`, `withComponentInputBinding()`, `withViewTransitions()`), lazy loading komponen (`loadComponent`), functional route guards (`CanActivateFn`, `CanDeactivateFn`, `CanMatchFn`), serta `ResolveFn`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi routing berbasis fungsi di `app.config.ts` dengan `provideRouter`, `withComponentInputBinding()`, dan `withViewTransitions()`.
2. Memecah fitur portal FinCore menjadi chunk terpisah dengan `loadComponent` agar ukuran bundle awal tetap ramping.
3. Menulis Functional Route Guards (`CanActivateFn`, `CanDeactivateFn`, `CanMatchFn`) dan `ResolveFn` yang langsung memanfaatkan `inject()`.
4. Memigrasikan class-based Guards/Resolvers dan `RouterModule.forRoot()` lama ke functional router API.

---

## Konsep

### 1. `provideRouter`, `withComponentInputBinding` & Lazy `loadComponent`

Dengan `withComponentInputBinding()`, parameter URL seperti `/customers/:cif` otomatis di-bind ke `input.required<string>()` pada komponen tujuan tanpa perlu menyuntikkan `ActivatedRoute`:
- **`loadComponent`:** Mengunduh bundle rute `/transfers` atau `/customers/:cif` hanya saat pengguna membuka rute tersebut.
- **`withViewTransitions()`:** Mengaktifkan transisi halus berbasis View Transitions API browser.

```mermaid
flowchart LR
    A["Navigasi /transfers"] --> B["CanMatchFn: Cek Role Teller"]
    B -->|"Lolos"| C["loadComponent: Lazy Chunk"]
    C --> D["ResolveFn: Preload Limit"]
    D --> E["Keluar -> CanDeactivateFn: Cek Draft"]
```

### 2. Functional Guards (`CanMatchFn`, `CanActivateFn`, `CanDeactivateFn`)

- **`CanMatchFn`:** Menentukan apakah rute tertentu bahkan boleh dicocokkan berdasarkan role pengguna (`TELLER_MAKER`, `SUPERVISOR_CHECKER`), mencegah chunk fitur terlarang terunduh.
- **`CanDeactivateFn`:** Mencegah teller menutup form transfer yang masih memiliki perubahan belum tersimpan (`hasUnsavedChanges()`).
- **`ResolveFn`:** Memuat data awal deterministik sebelum komponen di-render.

### Legacy Bridge Note

Pada codebase Angular lama, setiap guard harus berupa class `@Injectable()` yang mengimplementasikan `implements CanActivate` serta didaftarkan lewat `RouterModule.forRoot(routes)`. Di Angular 22, guard cukup berupa fungsi panah murni bertipe `CanActivateFn` / `CanMatchFn` yang memanggil `inject(AuthRoleService)`.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/app/app.routes.ts`](kode/src/app/app.routes.ts) — rute `/customers`, `/customers/:cif`, dan `/transfers` dengan `loadComponent`, `CanMatchFn`, `CanDeactivateFn`, dan `ResolveFn`.
- [`kode/src/app/app.config.ts`](kode/src/app/app.config.ts) — `provideRouter(routes, withComponentInputBinding(), withViewTransitions())`.
- [`kode/src/app/app.component.spec.ts`](kode/src/app/app.component.spec.ts) — pengujian `RouterTestingHarness` di Vitest 5.

```powershell
cd 03-angular/bagian-1-fondasi-framework/05-routing-dan-navigasi/kode
.\uji.ps1
```

Hasil yang diharapkan: `ng build`, `tsc --noEmit`, `ng test --no-watch --no-progress`, dan `solusi/latihan-1..4` lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Gunakan `CanMatchFn` untuk rute berbasis role (`SUPERVISOR_CHECKER` vs `TELLER_MAKER`) agar kode modul sensitif tidak pernah dimuat oleh role yang tidak berhak, dan selalu lengkapi dengan validasi ulang di backend.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengimpor komponen tujuan langsung di array `routes` (`component: TransferPageComponent`) alih-alih memakai `loadComponent: () => import(...)` membuat seluruh layar portal ikut terbungkus ke dalam `main.js` awal.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Functional Guard Role `CanMatchFn` (`solusi/latihan-1/`):**
   Implementasikan `canMatchRole(requiredRole, currentRole)` untuk menyaring akses rute per role FinCore.
2. **Latihan 2 — Guard Draft Belum Tersimpan `CanDeactivateFn` (`solusi/latihan-2/`):**
   Buat `confirmLeaveWithDraft(hasDraft, confirmFn)` agar perpindahan rute dibatalkan bila operator menolak konfirmasi.
3. **Latihan 3 — Resolver Parameter CIF (`solusi/latihan-3/`):**
   Tulis `resolveCifSummary(cif)` yang memvalidasi format CIF sebelum rute detail nasabah aktif.
4. **Latihan 4 — Audit Lazy Loading Rute (`solusi/latihan-4/`):**
   Buat `auditLazyRoutes(routes)` untuk memastikan setiap rute fitur memakai `loadComponent` atau `loadChildren`.

---

## Di dunia nyata

Pada `fincore.test`, `CanMatchFn` memisahkan layar persetujuan supervisor dari meja teller, sementara `CanDeactivateFn` menyelamatkan operator dari kehilangan isian formulir koreksi jurnal panjang akibat klik navigasi tidak sengaja.

---

## Ringkasan

- `provideRouter` + `withComponentInputBinding()` mengikat parameter rute langsung ke `input()`.
- `loadComponent` menjaga ukuran initial bundle tetap kecil.
- Functional Guards (`CanMatchFn`, `CanActivateFn`, `CanDeactivateFn`) dan `ResolveFn` memakai `inject()` tanpa boilerplate class.

---

## Referensi resmi

- [Angular Docs: Routing & Navigation](https://angular.dev/guide/routing)
- [Angular Docs: Route Guards](https://angular.dev/guide/routing/route-guards)

---

## Checkpoint capstone

- [ ] Portal FinCore memakai `provideRouter` dengan lazy routing `loadComponent`, `withComponentInputBinding()`, dan `CanDeactivateFn` pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 04: Dependency Sharing & Code Reuse](../04-dependency-sharing-dan-code-reuse/README.md) · [Modul 06: Forms & Validasi Kompleks →](../06-forms-dan-validasi-kompleks/README.md) · [Silabus](../../../SILABUS.md)
