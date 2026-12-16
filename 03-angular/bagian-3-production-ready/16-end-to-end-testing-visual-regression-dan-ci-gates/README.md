# Modul 16 · End-to-End Testing, Visual Regression & CI Gates

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-Ready  
**Level:** Menengah–Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai Vitest 5, Testing Trophy, dan alur maker-checker FinCore (Modul 13–15).

> **Ringkasan singkat:** Menjaga kualitas rilis portal **FinCore** secara otomatis melalui [Playwright](../../../05-lampiran/glosarium.md#playwright) dengan pola [Page Object Model](../../../05-lampiran/glosarium.md#page-object-model) dan [Web-first assertions](../../../05-lampiran/glosarium.md#web-first-assertions) terhadap production build Angular (`ng build`), penegakan [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di `angular.json`, coverage gate Vitest, serta audit [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA otomatis (`axe-core`) di CI.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi [Playwright](../../../05-lampiran/glosarium.md#playwright) melawan production build Angular (`ng build` + preview server) untuk menguji alur maker-checker FinCore (`BR-01`) dari browser nyata.
2. Menyusun [Page Object Model](../../../05-lampiran/glosarium.md#page-object-model) berbasis role dan label aksesibel (`getByRole`, `getByLabel`) dengan [Web-first assertions](../../../05-lampiran/glosarium.md#web-first-assertions) yang bebas `waitForTimeout()`.
3. Menegakkan [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) (`initial` dan `anyComponentStyle`) langsung di `angular.json` sehingga bloat library pihak ketiga langsung menggagalkan build CI.
4. Menerapkan coverage gate Vitest dan audit aksesibilitas [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA (`axe-core`) sebagai gerbang PR.
5. Memigrasi suite E2E legacy berbasis Protractor ke Playwright modern.

---

## Konsep

### 1. Pipeline CI Gates untuk Portal FinCore

```mermaid
flowchart LR
    A["tsc --noEmit + ng build (Bundle Budget)"] --> B["Vitest 5 + Coverage Gate"]
    B --> C["Playwright E2E (POM + Web-First Assertions)"]
    C --> D["Audit WCAG 2.2 AA (axe-core)"]
```

Setiap pull request wajib melewati keempat gerbang di atas sebelum di-merge ke `main`. Penempatan `budgets` di `angular.json` mencegah developer secara tidak sengaja mengimpor library besar ke initial chunk.

### 2. Page Object Model & Web-First Assertions

- **POM (`MakerCheckerPage`):** Memisahkan detail locator dari skenario test.
- **Auto-Waiting:** `await expect(page.getByRole('status')).toContainText('APPROVED')` otomatis melakukan polling hingga DOM siap tanpa `sleep` rapuh.

### Legacy Bridge Note

Aplikasi Angular v12 ke bawah dulu menggunakan **Protractor** (yang resmi dihentikan) dengan `browser.sleep(2000)` dan selector `by.model(...)` / `by.binding(...)`. Saat memigrasikan skenario lama ke Playwright, ganti seluruh `browser.sleep` dengan web-first assertions (`await expect(...).toBeVisible()`) dan gunakan locator semantik `getByRole`.

---

## Contoh implementasi

1. **Bundle Budgets Ketat** (`kode/angular.json`): Menetapkan `initial` (`maximumWarning: 350kB`, `maximumError: 500kB`) dan `anyComponentStyle` (`maximumWarning: 4kB`, `maximumError: 8kB`).
2. **Playwright POM & Spec** (`kode/playwright.config.ts`, `kode/e2e/maker-checker.pom.ts`, `kode/e2e/maker-checker.spec.ts`): Menguji alur pengajuan maker dan otorisasi checker lengkap dengan pemeriksaan landmark semantik.
3. **Vitest CI Contract Check** (`kode/src/app/app.component.spec.ts`): Memverifikasi alur maker-checker di komponen serta atribut aksesibilitas UI.

---

## Di dunia nyata

Di tim perbankan yang merilis fitur setiap minggu, satu regresi CSS atau impor library 400 KB yang lolos ke produksi bisa membuat komputer teller cabang lambat atau merusak alur otorisasi. Menegakkan [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di `angular.json` dan [Playwright](../../../05-lampiran/glosarium.md#playwright) E2E di CI menangkap regresi tersebut sebelum menyentuh lingkungan staging.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan evaluator budget bundel Angular CLI (`evaluateBundleBudget`).
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun gerbang coverage Vitest (`evaluateCoverageGate`) yang menolak PR jika coverage cabang/baris turun di bawah ambang.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang validator locator Page Object (`isAccessiblePlaywrightLocator`) yang menolak `waitForTimeout` dan selector CSS rapuh.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan filter gerbang pelanggaran [WCAG](../../../05-lampiran/glosarium.md#wcag) `axe-core` (`hasBlockingA11yViolation`) untuk dampak `serious` dan `critical`.

---

## Bacaan lanjutan

- [Angular Docs: Bundle Budgets](https://angular.dev/tools/cli/build#configuring-size-budgets)
- [Playwright Docs: Page Object Models](https://playwright.dev/docs/pom)

---

## Checkpoint capstone

- [ ] Suite Playwright E2E, budget bundel `angular.json`, dan audit aksesibilitas WCAG 2.2 AA terpasang di [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 15: Testing Piramida](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) · [Bagian III: Production-Ready](../README.md) · [Modul 17: Error Handling & Observability →](../17-error-handling-observability-dan-monitoring-web/README.md) · [Silabus](../../../SILABUS.md)
