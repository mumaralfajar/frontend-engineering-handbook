# Modul 20 · Monorepo, shared design system & tooling

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md), [Monorepo](../../../05-lampiran/glosarium.md#monorepo), [Design tokens](../../../05-lampiran/glosarium.md#design-tokens), Node.js `>= 26`, dan pnpm `>= 10`

Saat perusahaan **AntreRapi** (`PT Antre Rapi Nusantara`) memiliki lebih dari satu aplikasi—konsol admin outlet (`apps/console`), portal reservasi publik, dan widget kasir—menyalin komponen tombol maupun skema Zod antar-repository menciptakan drift tampilan serta bug kontrak API yang berulang.

Modul ini membahas arsitektur [monorepo](../../../05-lampiran/glosarium.md#monorepo) menggunakan **pnpm workspaces + Turborepo**, pembuatan paket bersama **`@antrerapi/ui`** (Tailwind + `cva` + design tokens) dan **`@antrerapi/contracts`** (Zod 4), dokumentasi komponen berbasis **Storybook CSF 3** beserta versioning paket SemVer, serta migrasi dari repository terpisah atau Lerna lama.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengonfigurasi **pnpm workspaces** (`pnpm-workspace.yaml`) dan **Turborepo** (`turbo.json`) dengan dependensi topologis `^build` serta caching output `dist/**`.
2. Membangun paket **`@antrerapi/contracts`** (Zod 4 `BookingContractSchema`, integer IDR `BR-02`) dan **`@antrerapi/ui`** (`StatusBadge` dengan `cva` + `tailwind-merge`) yang dikonsumsi aplikasi via `workspace:*`.
3. Menyusun spesifikasi **Storybook CSF 3** untuk katalog komponen dan mengetes argumen story di Vitest 5 serta memahami strategi rilis **SemVer**.
4. Memigrasikan copy-paste komponen lintas repository atau setup Lerna lama ke monorepo pnpm + Turborepo modern.

---

## Konsep

```mermaid
flowchart BT
    CONTRACTS["@antrerapi/contracts (Zod 4 & Rupiah)"] --> UI["@antrerapi/ui (StatusBadge & cva)"]
    CONTRACTS --> CONSOLE["@antrerapi/console (Vite 8 + React 19)"]
    UI --> CONSOLE
```

### Masalah yang diselesaikan

Menaruh komponen UI bersama di repository Git terpisah memaksa tim melakukan rilis npm berkali-kali hanya untuk mengubah satu warna badge, dan sering membuat aplikasi memakai versi kontrak DTO yang berbeda. Di sisi lain, menyalin kode langsung antar-repository membuat perbaikan bug aksesibilitas tidak pernah serentak.

### 1. pnpm Workspaces + Turborepo (`^build`)

- **`pnpm-workspace.yaml`** menghubungkan `packages/*` dan `apps/*` melalui symlink lokal (`workspace:*`) dalam satu `pnpm-lock.yaml` tunggal sehingga bebas phantom dependency.
- **`turbo.json`** mendefinisikan pipeline `build` dengan `"dependsOn": ["^build"]` dan `"outputs": ["dist/**"]` agar paket hulu (`@antrerapi/contracts`, `@antrerapi/ui`) selalu di-build lebih dulu serta hasil kompilasinya di-cache otomatis.

### 2. Shared `@antrerapi/ui`, `@antrerapi/contracts` & Storybook CSF 3

Setiap paket workspace mengekspos entri bertipe lengkap melalui field `"exports"` (`types` + `default`) di `package.json`. Komponen `@antrerapi/ui` disertai file `*.stories.ts` berformat **Component Story Format (CSF 3)** agar tim desain dan engineering dapat menguji varian komponen di Storybook 8/9 maupun langsung me-render `WaitingStory.args` di Vitest.

### Legacy Bridge Note

Tim yang bermigrasi dari **Lerna v3/v4** atau multi-repo `npm link` manual sering terhambat skrip `bootstrap` lambat dan versi React ganda. Mengganti symlink manual dengan `pnpm workspaces` + Turborepo langsung menyatukan dependency resolution dan caching build tanpa konfigurasi rumit.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m20-monorepo`) adalah monorepo nyata berisi `@antrerapi/contracts`, `@antrerapi/ui`, dan `@antrerapi/console`.

### Langkah 1 · Kontrak Bersama (`@antrerapi/contracts`)

```typescript
// File: packages/contracts/src/index.ts
import { z } from 'zod';

export const TenantSlugSchema = z.enum([
  'salon-melati.antrerapi.test',
  'klinik-sehat.antrerapi.test',
]);

export const BookingContractSchema = z.object({
  id: z.string().min(3),
  tenantSlug: TenantSlugSchema,
  customerName: z.string().min(2),
  totalRupiah: z.number().int().nonnegative(),
  status: z.enum(['MENUNGGU', 'CHECKIN']),
});
// ...
```

### Langkah 2 · Komponen UI & Story CSF 3 (`@antrerapi/ui`)

```tsx
// File: packages/ui/src/status-badge.tsx
import type { BookingContract } from '@antrerapi/contracts';
import { cva } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
// ...
export function StatusBadge({ status, className }: StatusBadgeProps) {
  return <span className={twMerge(clsx(badgeVariants({ status }), className))}>{status}</span>;
}
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-4-arsitektur-skala-besar/20-monorepo-shared-design-system-dan-tooling/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 20 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Gunakan `workspace:*` di monorepo internal dan otomatiskan kenaikan versi **SemVer** memakai Changesets agar setiap perubahan breaking pada `@antrerapi/ui` atau `@antrerapi/contracts` tercatat jelas di `CHANGELOG.md`.

- **Pisahkan `contracts` dari `ui`:** Paket skema Zod murni tidak boleh menarik `react` agar dapat dipakai juga oleh worker atau backend Node/NestJS.
- **Jangan lupa `outputs: ["dist/**"]` di `turbo.json`:** Cache Turborepo yang lupa mencantumkan folder output menghasilkan hit cache kosong di CI.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengimpor path relatif melompati batas paket workspace (`../../packages/ui/src/status-badge`) melewati build contract `exports` dan memicu error resolusi module saat build produksi.

### 1. Import lintas paket memakai path relatif

```typescript
// Pseudo-code, tidak untuk dijalankan
import { StatusBadge } from '../../../packages/ui/src/status-badge';
```

**Akibatnya:** Merusak isolasi package boundary dan mematahkan cache Turborepo. **Perbaikannya:**

```typescript
// Kode benar: konsumsi selalu lewat nama paket workspace dan field exports
import { StatusBadge } from '@antrerapi/ui';
```

### 2. Menaruh `react` sebagai dependency langsung tanpa peer/konsistensi versi

```json
// Pseudo-code, tidak untuk dijalankan
{ "dependencies": { "react": "^18.0.0" } } // Bentrok dengan React 19.3 di apps/console!
```

**Akibatnya:** Dua salinan React ter-bundle bersamaan dan memicu error Invalid Hook Call. **Perbaikannya:** Samakan versi baseline React di seluruh workspace (atau deklarasikan `peerDependencies` saat menerbitkan paket ke registry).

---

## Di dunia nyata

Dalam ekosistem produk SaaS multi-aplikasi, kombinasi pnpm workspaces + Turborepo + `@antrerapi/ui` + `@antrerapi/contracts` memangkas waktu CI hingga puluhan persen lewat build cache sekaligus menjamin keseragaman UX dan kontrak data antar squad.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Buat `validateTurboPipeline` untuk memeriksa `^build` dan `outputs` `dist/**` ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* Pipeline valid mengembalikan `true`, sedangkan task tanpa `^build` atau `outputs` ditolak.
2. **[Menengah]** Bangun `parseBookingContract` berbasis Zod 4 untuk memvalidasi `tenantSlug` (`*.antrerapi.test`) dan integer IDR `BR-02` ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* Angka desimal ditolak (`toThrow()`) dan nominal integer valid lolos.
3. **[Menengah]** Implementasikan `createDesignTokenCss` dan `buttonVariants` (`cva`) untuk `@antrerapi/ui` ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Menghasilkan CSS custom properties `:root` dan class Tailwind varian tombol.
4. **[Tantangan]** Buat `evaluateSemverBump` untuk menentukan bump SemVer tertinggi (`major > minor > patch`) ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* Daftar perubahan berisi `major` selalu menghasilkan `'major'`.

---

## Ringkasan

- **pnpm workspaces** menyatukan dependensi internal (`workspace:*`) dalam satu lockfile tunggal.
- **Turborepo** mengeksekusi task secara topologis (`^build`) dengan caching artefak `dist/**`.
- Memisahkan **`@antrerapi/contracts`** (Zod 4 murni) dan **`@antrerapi/ui`** (Tailwind + `cva` + Storybook CSF 3) menjaga konsistensi desain dan kontrak tipe lintas aplikasi.

---

## Referensi resmi

- [Turborepo Documentation · Configuring `turbo.json`](https://turborepo.com/docs/reference/configuration)
- [pnpm Documentation · Workspaces](https://pnpm.io/workspaces)
- [Storybook Documentation · Component Story Format (CSF 3)](https://storybook.js.org/docs/api/csf)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M4):

- [ ] Paket UI bersama `@antrerapi/ui` terstruktur dalam workspace Turborepo dengan `build` dan `test` ter-cache.

---

← [19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [21 · Micro-frontends & migrasi legacy (Strangler Fig)](../21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) →
