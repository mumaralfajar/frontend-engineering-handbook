# Modul 10 · Styling Modern, Design System & Aksesibilitas

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, Data & UI  
**Level:** Menengah  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai komponen Angular, control flow, dan SignalStore (Modul 01–09).

> **Ringkasan singkat:** Mengintegrasikan Tailwind CSS 4.3 berdampingan dengan Angular Material 22 (Material Design 3 [Design tokens](../../../05-lampiran/glosarium.md#design-tokens)) memakai [Cascade layers](../../../05-lampiran/glosarium.md#cascade-layers) CSS (`@layer`), membangun dialog konfirmasi aksesibel sesuai [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA menggunakan Angular CDK (`Dialog`, `Overlay`, `A11yModule` [Focus trap](../../../05-lampiran/glosarium.md#focus-trap)), serta menguji komponen UI lewat [Component harness](../../../05-lampiran/glosarium.md#component-harness) tanpa bergantung pada selector DOM internal.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengatur urutan prioritas CSS antara Tailwind CSS 4.3 dan Angular Material 22 M3 memakai `@layer base, material, utilities;` agar utilitas layout tidak saling menimpa.
2. Menerapkan [Design tokens](../../../05-lampiran/glosarium.md#design-tokens) Material 3 (`--mat-sys-*`) serta menjaga rasio kontras teks memenuhi standar [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA (`>= 4.5:1`).
3. Membangun dialog dan overlay aksesibel dengan Angular CDK (`DialogModule`, `A11yModule` `cdkTrapFocus`, atribut [ARIA](../../../05-lampiran/glosarium.md#aria) `role="dialog"`, `aria-modal`, `aria-labelledby`).
4. Menulis custom [Component harness](../../../05-lampiran/glosarium.md#component-harness) berbasis `@angular/cdk/testing` (`TestbedHarnessEnvironment` dan `MatButtonHarness`) agar unit test tahan terhadap refactor HTML.
5. Membaca codebase legacy Angular Material v14 ke bawah (pra-migrasi MDC) yang memakai SCSS global bertingkat `!important`.

---

## Konsep

### 1. Tailwind CSS 4.3 + Angular Material 22 M3 dengan `@layer`

```mermaid
flowchart LR
    A["@layer base (Reset & Tipografi)"] --> B["@layer material (Token M3 --mat-sys-*)"]
    B --> C["@layer utilities (Utility Tailwind CSS 4.3)"]
    C --> D["Komponen FinCore Aksesibel (WCAG 2.2 AA)"]
```

Dengan mendeklarasikan urutan layer secara eksplisit di `src/styles.css`, utility class seperti `p-4` atau `gap-3` tetap bekerja bersih di samping tombol/komponen Angular Material 22 tanpa memerlukan `!important`.

### 2. Angular CDK A11y & `ComponentHarness`

- **FocusTrap & ARIA:** Dialog konfirmasi pemindahbukuan wajib mengurung fokus keyboard (`cdkTrapFocus`) agar operator cabang yang memakai keyboard/screen reader tidak keluar ke latar belakang halaman.
- **`ComponentHarness`:** Test tidak boleh mencari `.mdc-button__label` secara rapuh. Cukup panggil `await harness.confirm()` pada `TransferConfirmHarness` yang me-wrap `MatButtonHarness`.

### Legacy Bridge Note

Di aplikasi bank yang masih memakai Angular Material v13–v14 (pre-MDC), Anda akan sering melihat override CSS global berbasis `::ng-deep .mat-form-field-infix` dan SCSS mixin `mat.legacy-*`. Saat memigrasikan komponen tersebut ke Angular Material 22 M3, ganti selector internal dengan token CSS `--mat-sys-*` resmi dan gunakan `ComponentHarness` di seluruh test suite.

---

## Contoh implementasi

1. **Cascade Layers & M3 Tokens** (`kode/src/styles.css`): Mendefinisikan `@layer base, material, utilities;` dan token warna FinCore.
2. **Dialog Konfirmasi Aksesibel** (`kode/src/app/transfer-confirm-dialog.component.ts`): Memakai `MatButtonModule` + `A11yModule` (`cdkTrapFocus`) dengan `role="dialog"`, `aria-modal="true"`, dan `aria-labelledby`.
3. **Custom ComponentHarness** (`kode/src/app/transfer-confirm.harness.ts`): Memakai `locatorFor` dan `MatButtonHarness` untuk menyembunyikan detail DOM.
4. **Unit Test Harness** (`kode/src/app/app.component.spec.ts`): Memverifikasi pembukaan dialog, atribut ARIA, serta aksi konfirmasi lewat `TestbedHarnessEnvironment.harnessForFixture`.

---

## Di dunia nyata

Setiap kali tim desain mengganti komponen tombol atau meng-upgrade versi Angular Material, ratusan test yang mengandalkan selector CSS internal (`.mat-raised-button > span`) langsung pecah massal. Memakai [Component harness](../../../05-lampiran/glosarium.md#component-harness) membuat suite pengujian stabil lintas upgrade, sekaligus memastikan tombol dan dialog benar-benar bisa diakses oleh pengguna keyboard sesuai standar [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan validator rasio kontras WCAG 2.2 AA (`isWcagAaContrast`) untuk pasangan warna foreground/background token FinCore.
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun helper resolver urutan CSS `@layer` (`resolveCascadeLayerOrder`) guna mendeteksi deklarasi utilitas yang menimpa base secara keliru.
3. **Latihan 3 (`solusi/latihan-3/`):** Implementasikan logika navigasi keyboard roving tabindex (`computeNextRovingIndex`) untuk daftar rekening/listbox aksesibel.
4. **Latihan 4 (`solusi/latihan-4/`):** Buat kontrak locator harness deterministik (`createHarnessSelectorContract`) untuk komponen dialog & tombol FinCore.

---

## Bacaan lanjutan

- [Angular Material 22: Material 3 Theming](https://material.angular.dev/guide/material-3)
- [Angular CDK: Component Harnesses](https://material.angular.dev/cdk/test-harnesses/overview)

---

## Checkpoint capstone

- [x] Komponen dialog konfirmasi FinCore memakai Angular Material 22 M3, Angular CDK A11y, dan diuji dengan `ComponentHarness` pada [Capstone FinCore Portal Milestone M2](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 09: Integrasi API & ACL](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) · [Bagian II: State, Data & UI](../README.md) · [Modul 11: Real-time UI & Backpressure →](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) · [Silabus](../../../SILABUS.md)
