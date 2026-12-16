# Modul 21 · Micro-Frontends & Migrasi Legacy (Strangler Fig)

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian IV:** Arsitektur Skala Besar  
**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai arsitektur modular, Nx monorepo, dan lazy routing (Modul 05, 18, 20).

> **Ringkasan singkat:** Membangun arsitektur [Micro-frontends](../../../05-lampiran/glosarium.md#micro-frontends) modern di ekosistem Angular 22 melalui **Native Federation** berbasis ES Modules & Import Maps (ramah esbuild tanpa Webpack), membungkus komponen [Standalone component](../../../05-lampiran/glosarium.md#standalone-component) sebagai [Web Components](../../../05-lampiran/glosarium.md#web-components) menggunakan `@angular/elements` (`createCustomElement`) untuk di-embed di aplikasi host non-Angular, serta menjalankan strategi migrasi [Strangler fig](../../../05-lampiran/glosarium.md#strangler-fig) dari portal legacy bank menuju Angular 22.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan cara kerja Native Federation berbasis standar ES Modules & Import Maps (`federation.manifest.json`) sebagai pengganti [Module federation](../../../05-lampiran/glosarium.md#module-federation) Webpack di era esbuild Angular 22.
2. Membungkus komponen Angular Standalone menjadi Custom Element (`<fc-cif-quick-card>`) memakai `@angular/elements` (`createCustomElement`) untuk disematkan ke halaman legacy JSP, ASP.NET WebForms, atau AngularJS.
3. Merancang [Strangler fig](../../../05-lampiran/glosarium.md#strangler-fig) router/feature toggle per rute dan allowlist cabang agar migrasi portal perbankan berlangsung bertahap tanpa big-bang rewrite.
4. Memahami trade-off Webpack Module Federation klasik yang memaksa seluruh tim remote terkunci pada versi mayor Angular yang sama.

---

## Konsep

### 1. Native Federation (ESM + Import Maps) & `@angular/elements`

```mermaid
flowchart LR
    A["Host Legacy Portal (JSP / AngularJS)"] -->|"Reverse Proxy / Strangler Fig"| B{"Rute Sudah Dimigrasi?"}
    B -->|"Ya (Cabang Canary)"| C["Angular 22 Shell + Native Federation Remote (ESM)"]
    B -->|"Belum (Embed Widget)"| D["Custom Element @angular/elements (<fc-cif-quick-card>)"]
```

Native Federation memisahkan build-tool dari spesifikasi browser: setiap remote di-compile dengan esbuild menjadi ESM standar dan dipetakan melalui Import Map di runtime. Sementara itu, `@angular/elements` memungkinkan satu widget Angular 22 hidup langsung di dalam DOM portal lama.

### 2. Strategi Strangler Fig untuk Portal Perbankan

Migrasi portal core banking tidak pernah aman dilakukan dengan menulis ulang 100 layar sekaligus. Mulailah dari rute berisiko rendah atau fitur baru (misal `/cif` atau `/mutations`), aktifkan canary per kode cabang (`JKT-01`), lalu geser trafik 100% setelah metrik stabil.

### Legacy Bridge Note

Pada arsitektur Webpack Module Federation (Angular 12–16), remote dan shell harus memakai plugin Webpack khusus serta berbagi versi `@angular/core` yang hampir identik; jika tidak, runtime singleton DI sering bentrok. Native Federation berbasis Import Maps + `@angular/elements` memberi batas isolasi yang jauh lebih bersih selama masa transisi.

---

## Contoh implementasi

1. **Native Federation Manifest** (`kode/src/app/core/native-federation.manifest.ts`): Mengelola registry remote ESM (`fincore-cif-remote`, `fincore-report-remote`) dan resolusi URL entry.
2. **Strangler Fig Router Service** (`kode/src/app/core/strangler-router.service.ts`): Menentukan apakah request rute dan kode cabang diarahkan ke Angular 22 atau tetap ke host legacy.
3. **Custom Element `@angular/elements`** (`kode/src/app/widgets/cif-quick-card.component.ts`): Membungkus komponen Standalone via `createCustomElement` menjadi `<fc-cif-quick-card>`.
4. **Verifikasi Vitest 5** (`kode/src/app/app.component.spec.ts`): Menguji registrasi Custom Element, rendering di DOM, resolusi manifest remote, serta routing Strangler Fig per cabang canary.

---

## Di dunia nyata

Banyak bank daerah maupun BUMN masih mengoperasikan portal internal berusia 10 tahun berbasis JSP atau AngularJS yang menangani ratusan alur operasional harian. Dengan [Strangler fig](../../../05-lampiran/glosarium.md#strangler-fig) dan [Web Components](../../../05-lampiran/glosarium.md#web-components) (`@angular/elements`), tim dapat mengganti layar demi layar secara aman di produksi tanpa menghentikan operasional cabang.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan resolver manifest Import Map Native Federation (`resolveFederationRemote`).
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun pemeriksa kompatibilitas versi mayor shared dependency (`isCompatibleSharedDep`).
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang penentu target routing [Strangler fig](../../../05-lampiran/glosarium.md#strangler-fig) berdasarkan daftar rute termigrasi dan cabang canary (`resolveStranglerTarget`).
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan validator nama tag Custom Element HTML (`isValidCustomElementTag`) sesuai spesifikasi W3C.

---

## Bacaan lanjutan

- [Angular Docs: Angular Elements Overview](https://angular.dev/guide/elements)
- [Angular Architects: Native Federation](https://www.angulararchitects.io/en/blog/micro-frontends-with-modern-angular-part-2-multi-version-and-multi-framework-solutions-with-angular-elements-and-web-components/)

---

## Checkpoint capstone

- [ ] Ekstraksi modul opsional Native Federation / Web Component FinCore siap diuji pada [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 20: Monorepo & Shared Design System](../20-monorepo-shared-design-system-dan-tooling/README.md) · [Bagian IV: Arsitektur Skala Besar](../README.md) · [Modul 22: Containerization & Docker →](../../bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/README.md) · [Silabus](../../../SILABUS.md)
