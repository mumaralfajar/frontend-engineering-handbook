# Modul 20 · Monorepo, Shared Design System & Tooling

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian IV:** Arsitektur Skala Besar  
**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai Angular Material M3, boundaries, dan arsitektur modular (Modul 10, 18, 19).

> **Ringkasan singkat:** Mengelola banyak portal perbankan **FinCore** (Portal Teller, Portal CS, Portal Treasury) dalam satu [Monorepo](../../../05-lampiran/glosarium.md#monorepo) Nx Workspace: memanfaatkan project graph & `nx affected` untuk memangkas waktu CI, berbagi library UI [Design tokens](../../../05-lampiran/glosarium.md#design-tokens) Material/Tailwind, auth, dan validation schema lintas portal, serta mendistribusikan paket via `ng-packagr` (Angular Package Format) dan Storybook.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi [Monorepo](../../../05-lampiran/glosarium.md#monorepo) Nx untuk ekosistem Angular 22 (`nx.json`, `namedInputs`, `targetDefaults` dengan computation caching) serta menjalankan `nx affected` di CI agar hanya aplikasi terdampak yang di-build ulang.
2. Membagi library bersama (`ui-tokens`, `ui-components`, `shared-validation`) yang dipakai serentak oleh portal Teller, CS, dan Treasury tanpa duplikasi aturan bisnis (`BR-02`, `BR-04`).
3. Mengemas library Angular siap distribusi memakai `ng-packagr` (Angular Package Format / APF) dan mendokumentasikan komponen UI lewat Storybook CSF3.
4. Mengenali keterbatasan workspace `angular.json` multi-project legacy tanpa task caching maupun graf dependensi eksplisit.

---

## Konsep

### 1. Nx Project Graph & `nx affected` di CI FinCore

```mermaid
flowchart LR
    A["PR Mengubah shared/ui-tokens"] --> B["Nx Project Graph"]
    B -->|"nx affected -t build,test"| C["Rebuild UI Components + Portal Teller + Portal CS"]
    B -.->|"Cache Hit"| D["Skip Portal Treasury jika Tidak Terdampak"]
```

Dengan computation caching lokal dan remote, jika PR hanya mengubah dokumen atau satu fitur di Portal CS, `nx affected` tidak perlu menjalankan ulang seluruh test suite Portal Treasury.

### 2. Shared Design System, `ng-packagr` (APF) & Storybook

- **Angular Package Format (APF):** Library UI internal yang dikonsumsi oleh repository lain (atau tim terpisah) di-build lewat `ng-packagr` sehingga menghasilkan bundle FESM2022, file `.d.ts`, dan `exports` map yang bersih.
- **Storybook CSF3:** Setiap komponen di `ui-components` memiliki berkas `*.stories.ts` agar tim desain dan QA dapat memverifikasi varian state (normal, loading, error) secara terisolasi.

### Legacy Bridge Note

Pada workspace Angular CLI klasik (`angular.json` multi-project tanpa Nx), menambahkan 10 aplikasi dan 25 library membuat `ng build` dan `ng test` dijalankan berurutan dari nol di setiap CI run tanpa caching. Menambahkan Nx di atas struktur Angular CLI yang sudah ada langsung mengaktifkan `affected` graph, computation caching, dan generator library standar tim.

---

## Contoh implementasi

1. **Konfigurasi Workspace Nx** (`kode/nx.json`): Mendefinisikan `namedInputs` (`default`, `production`) dan `targetDefaults` (`build`, `test`) dengan `cache: true`.
2. **Paket Shared Internal** (`kode/src/app/packages/`):
   - `ui-tokens/design-tokens.ts` (token semantik FinCore M3)
   - `shared-validation/cif-validator.ts` (validator CIF lintas portal)
   - `ui-components/status-pill.component.ts` + `status-pill.stories.ts` (komponen UI bersama + Storybook CSF3)
3. **Verifikasi Vitest 5** (`kode/src/app/app.component.spec.ts`): Memastikan komponen shared UI dan validator CIF lintas portal bekerja konsisten.

---

## Di dunia nyata

Ketika Bank Nusantara Digital memiliki 3 portal internal (Teller, Customer Service, Treasury), tanpa shared validation library di [Monorepo](../../../05-lampiran/glosarium.md#monorepo), masing-masing tim akan menyalin-tempel regex format CIF dan token warna Material secara terpisah — sehingga saat aturan CIF berubah, satu portal sering tertinggal dan menolak nasabah valid.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan resolver graf transitive `nx affected` (`computeAffectedProjects`) untuk menemukan semua aplikasi yang terdampak perubahan satu library.
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun validator `exports` Angular Package Format (`validateApfExports`) hasil output `ng-packagr`.
3. **Latihan 3 (`solusi/latihan-3/`):** Buat validator kontrak [Design tokens](../../../05-lampiran/glosarium.md#design-tokens) semantik (`validateSharedDesignTokens`) agar token wajib portal tidak hilang.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan generator konfigurasi `project.json` library internal (`generateLibProjectJson`) dengan tag `scope` dan `type`.

---

## Bacaan lanjutan

- [Nx Docs: Mental Model & Affected](https://nx.dev/concepts/mental-model)
- [Angular Docs: Creating Libraries & APF](https://angular.dev/tools/libraries/creating-libraries)

---

## Checkpoint capstone

- [ ] Shared design tokens, validation schema, dan konfigurasi workspace monorepo FinCore siap pada [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 19: Design Patterns & Clean Architecture](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) · [Bagian IV: Arsitektur Skala Besar](../README.md) · [Modul 21: Micro-Frontends & Strangler Fig →](../21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) · [Silabus](../../../SILABUS.md)
