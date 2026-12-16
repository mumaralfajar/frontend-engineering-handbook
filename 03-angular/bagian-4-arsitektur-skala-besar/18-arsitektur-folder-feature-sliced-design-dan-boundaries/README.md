# Modul 18 · Arsitektur Folder, Feature-Sliced Design & Boundaries

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian IV:** Arsitektur Skala Besar  
**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai DI `inject()`, lazy routing, SignalStore, dan testing (Modul 04–17).

> **Ringkasan singkat:** Menata codebase enterprise **FinCore** dalam workspace modular berbasis domain (`feature`, `data-access`, `ui`, `util`), menegakkan arah dependensi searah secara otomatis lewat `@nx/enforce-module-boundaries` (serta pemeriksaan `lint:boundaries` di CI), menjaga disiplin [Barrel file](../../../05-lampiran/glosarium.md#barrel-file) agar tidak memicu [Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency) atau merusak [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking), dan memensiunkan `CoreModule`/`SharedModule` raksasa.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memecah domain portal perbankan FinCore menjadi empat kategori library berdisiplin: `feature`, `data-access`, `ui`, dan `util`.
2. Mengonfigurasi aturan `@nx/enforce-module-boundaries` (atau skrip checker otomatis) agar layer `util` dan `ui` mustahil mengimpor `feature` atau `data-access`.
3. Mencegah [Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency) serta menjaga efektivitas [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) melalui entrypoint publik yang ramping tanpa barrel re-export membengkak.
4. Memecah `CoreModule` / `SharedModule` legacy berbasis `NgModule` menjadi library Standalone tipis per tanggung jawab.

---

## Konsep

### 1. Hierarki Library Domain Angular Enterprise

```mermaid
flowchart TB
    A["scope:transfer, type:feature"] --> B["scope:transfer, type:data-access"]
    A --> C["scope:shared, type:ui"]
    A --> D["scope:shared, type:util"]
    B --> D
    C --> D
```

Aturan emas arah impor di FinCore:
- **`type:feature`:** Smart component per rute/alur bisnis; boleh mengimpor `data-access`, `ui`, `util`.
- **`type:data-access`:** `SignalStore`, HTTP ACL, dan service domain; hanya boleh mengimpor `util` (atau `data-access` lain yang diizinkan scope).
- **`type:ui`:** Komponen presentasional murni berbasis `input()`/`output()`; hanya boleh mengimpor `util`.
- **`type:util`:** Fungsi murni, tipe domain, dan konstanta (`BR-02`, `BR-04`); dilarang mengimpor layer di atasnya.

### 2. Disiplin Barrel File & Tree-Shaking

Membuat `index.ts` raksasa yang mengekspor ulang seluruh folder `shared/` membuat bundler sulit membuang kode tak terpakai dan rawan menimbulkan siklus impor A -> index -> B -> index -> A. Ekspor hanya kontrak publik per library melalui `index.ts` terfokus atau secondary entry point.

### Legacy Bridge Note

Pada aplikasi Angular v12–v16 lama, hampir semua komponen, pipe, directive, dan HTTP service ditumpuk ke dalam satu `SharedModule` atau `CoreModule` raksasa yang diimpor oleh seluruh lazy feature module. Akibatnya, bundel awal membengkak dan tim tidak bisa melihat batas dependensi antar fitur. Memigrasikannya ke library Standalone tipis per kategori (`ui`, `util`, `data-access`) langsung memulihkan isolasi dan kecepatan build.

---

## Contoh implementasi

1. **Empat Layer Modular FinCore** (`kode/src/app/libs/`):
   - `shared/util/rupiah.util.ts` (`type:util`, pemformat Rupiah integer `BR-02`)
   - `shared/ui/amount-badge.component.ts` (`type:ui`, komponen badge presentasional)
   - `transfer/data-access/transfer-queue.service.ts` (`type:data-access`, state antrean transfer)
   - `transfer/feature/transfer-panel.component.ts` (`type:feature`, menggabungkan semuanya)
2. **Boundary Checker Otomatis** (`kode/scripts/check-module-boundaries.mjs`): Memverifikasi seluruh import lintas layer di `src/app/libs/` sesuai matriks aturan Nx (`lint:boundaries`).
3. **Verifikasi Vitest 5** (`kode/src/app/app.component.spec.ts`): Menguji rendering modular `TransferPanelComponent` di mode Zoneless.

---

## Di dunia nyata

Ketika 4 skuad developer bekerja paralel di satu repositori bank (skuad CIF, skuad Transfer, skuad Kepatuhan, skuad Treasury), tanpa aturan batas modul otomatis, developer yang terburu-buru akan mengimpor service internal milik skuad lain lewat jalur relatif `../../../`. Dalam hitungan bulan, codebase berubah menjadi spaghetti monolit yang mustahil dipecah menjadi micro-frontend atau di-test terisolasi.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan evaluator aturan boundary Nx (`isAllowedBoundaryImport`) berdasarkan `type:feature | data-access | ui | util`.
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun detektor [Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency) graf impor memakai DFS (`detectCircularDependencies`).
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang pemeriksa deep-import & barrel disiplin (`isPublicEntrypointImport`) yang memblokir impor internal `/internal/` atau `../../../`.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan perencana pemecahan `SharedModule` legacy (`classifySharedSymbol`) ke library target yang tepat.

---

## Bacaan lanjutan

- [Nx Docs: Enforce Module Boundaries](https://nx.dev/features/enforce-module-boundaries)
- [Feature-Sliced Design Documentation](https://feature-sliced.design/)

---

## Checkpoint capstone

- [ ] Portal FinCore terpecah menjadi library terstruktur (`feature`, `data-access`, `ui`, `util`) dengan pengecekan boundary hijau pada [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 17: Error Handling & Observability](../../bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md) · [Bagian IV: Arsitektur Skala Besar](../README.md) · [Modul 19: Design Patterns & Clean Architecture →](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) · [Silabus](../../../SILABUS.md)
