# Modul 18 · Arsitektur folder, Feature-Sliced Design & boundaries

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 17 · Error handling, observability & monitoring web](../../bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md), [FSD](../../../05-lampiran/glosarium.md#fsd), [Barrel file](../../../05-lampiran/glosarium.md#barrel-file), Node.js `>= 26`, dan pnpm `>= 10`

Pada proyek awal yang hanya memiliki lima komponen, mengelompokkan berkas berdasarkan tipe teknis (`/components`, `/hooks`, `/utils`, `/types`) terasa rapi. Namun begitu konsol **AntreRapi** (`PT Antre Rapi Nusantara`) berkembang menjadi puluhan fitur lintas tim—antrean, jadwal, billing, laporan—folder berbasis tipe teknis berubah menjadi ratusan berkas campur aduk dengan ketergantungan sirkular tersembunyi.

Modul ini membahas mengapa struktur folder berbasis tipe file runtuh di skala besar, perbandingan **Feature-Based Architecture** vs [Feature-Sliced Design (FSD)](../../../05-lampiran/glosarium.md#fsd) (`app / pages / widgets / features / entities / shared`), disiplin **Public API (`index.ts`)** beserta linter boundary otomatis untuk mencegah circular dependency, serta strategi migrasi bertahap dari folder flat warisan Create React App (CRA).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menjelaskan akar masalah organisasi folder berbasis tipe teknis (`/components`, `/hooks`, `/utils`) saat jumlah fitur dan anggota tim bertambah.
2. Menyusun arsitektur **Feature-Sliced Design (FSD)** enam lapis (`app → pages → widgets → features → entities → shared`) pada konsol AntreRapi.
3. Menegakkan **Public API (`index.ts`)** per slice serta mencegah import melompati layer, cross-slice import, dan circular dependency lewat skrip linter otomatis (`pnpm run lint:boundaries`).
4. Merencanakan refactor bertahap dari folder flat warisan CRA ke slice FSD tanpa menghentikan pengembangan fitur baru.

---

## Konsep

```mermaid
flowchart TD
    APP["app (Inisialisasi & Provider)"] --> PAGES["pages (Halaman / Route)"]
    PAGES --> WIDGETS["widgets (Blok UI Mandiri)"]
    WIDGETS --> FEATURES["features (Aksi Bisnis Pengguna)"]
    FEATURES --> ENTITIES["entities (Model Domain Inti)"]
    ENTITIES --> SHARED["shared (Utilitas & UI Netral)"]
```

### Masalah yang diselesaikan

Ketika semua hook berkumpul di `src/hooks/` dan semua komponen di `src/components/`, mengubah satu alur check-in memaksa developer melompati lima folder terpisah, sementara `BookingCard` bisa tanpa sadar meng-import `useBillingCheckout` yang memicu ketergantungan melingkar (`circular dependency`).

### 1. Feature-Based vs Feature-Sliced Design (FSD)

- **Feature-Based sederhana** mengelompokkan per domain (`features/booking/`, `features/billing/`), tetapi sering bingung menempatkan komponen gabungan atau utilitas lintas fitur sehingga dua fitur mulai saling meng-import langsung.
- **Feature-Sliced Design (FSD)** membagi kode ke dalam enam layer dengan **satu arah ketergantungan mutlak ke bawah**:
  1. `app/`: entry root, router, dan provider global.
  2. `pages/`: komposisi halaman per route (`ConsolePage`).
  3. `widgets/`: blok UI komposit yang menggabungkan beberapa entity & feature (`QueueBoard`).
  4. `features/`: aksi bisnis bernilai bagi pengguna (`checkin-booking`).
  5. `entities/`: entitas domain bisnis inti (`booking`).
  6. `shared/`: utilitas, UI primitif, dan helper bebas logika bisnis (`currency.ts`, `fsd-validator.ts`).

### 2. Disiplin Public API (`index.ts`) & Boundary Linter

Setiap slice hanya mengekspos kontrak publiknya lewat berkas `index.ts` di akar slice. Layer luar dilarang meng-import langsung ke internal slice (`entities/booking/model/booking.ts`), dan dua slice di layer yang sama (`features/checkin-booking` dan `features/billing`) dilarang saling meng-import. Pelanggaran ini diawasi otomatis di CI menggunakan `scripts/check-fsd-boundaries.mjs` (atau aturan lint seperti `eslint-plugin-boundaries` / Biome).

### Legacy Bridge Note

Aplikasi React warisan CRA (2018–2022) umumnya memakai struktur flat berbasis jenis berkas:

```text
// Pseudo-tree warisan CRA
src/
├── components/BookingRow.tsx
├── hooks/useCheckin.ts
└── utils/currency.ts
```

Refactor tidak perlu dilakukan sekaligus (*big bang*). Pindahkan satu domain terlebih dahulu ke `src/entities/booking/` dan `src/features/checkin-booking/`, pasang barrel `index.ts`, lalu aktifkan linter boundary agar kode baru tidak kembali melanggar batas layer.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m18-fsd-boundaries`) menerapkan struktur FSD lengkap beserta skrip linter statis `scripts/check-fsd-boundaries.mjs` dan validator graf dependensi.

### Langkah 1 · Public API Slice (`entities/booking/index.ts`)

```typescript
// File: src/entities/booking/index.ts
export type { Booking } from './model/booking.ts';
export { BookingRow } from './ui/booking-row.tsx';
```

### Langkah 2 · Validator Boundary & Detektor Siklus (`fsd-validator.ts`)

```typescript
// File: src/shared/lib/fsd-validator.ts
// ...
export function validateFsdImport(desc: FsdImportDescriptor): {
  allowed: boolean;
  reason?: string;
} {
  // Aturan 1: Arah ketergantungan wajib turun (higher layer -> lower layer).
  if (LAYER_RANK[desc.toLayer] > LAYER_RANK[desc.fromLayer]) {
    return {
      allowed: false,
      reason: `Pelanggaran arah layer: ${desc.fromLayer} tidak boleh meng-import ${desc.toLayer}.`,
    };
  }

  // Aturan 2: Import antar-slice pada layer yang sama dilarang (kecuali sesama slice sendiri atau shared).
  if (desc.fromLayer === desc.toLayer && desc.fromLayer !== 'shared') {
    if (desc.fromSlice !== desc.toSlice) {
      return {
        allowed: false,
        reason: `Pelanggaran isolasi slice: ${desc.fromLayer}/${desc.fromSlice} tidak boleh meng-import ${desc.toLayer}/${desc.toSlice}.`,
      };
    }
    return { allowed: true };
  }

  // Aturan 3: Import lintas slice/layer wajib melewati Public API (index.ts), dilarang deep import.
  if (desc.toLayer !== 'shared' && desc.toSubpath.length > 0) {
    return {
      allowed: false,
      reason: `Pelanggaran Public API: gunakan barrel '${desc.toLayer}/${desc.toSlice}', bukan deep import '${desc.toLayer}/${desc.toSlice}/${desc.toSubpath.join('/')}'.`,
    };
  }

  return { allowed: true };
}
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 18 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Otomatiskan pengecekan boundary FSD di pipeline CI (`pnpm run lint:boundaries` atau ESLint boundaries) agar pelanggaran arah layer tertolak saat pull request, bukan baru disadari enam bulan kemudian saat kode sulit dipecah.

- **Jaga `index.ts` tetap tipis dan terarah:** Hanya ekspor simbol yang benar-benar dibutuhkan layer di atasnya agar tree-shaking bundler tetap optimal.
- **Hindari `shared` menjadi tempat sampah:** Hanya taruh utilitas dan komponen UI murni tanpa pengetahuan domain bisnis `Booking` di `shared/`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengimpor langsung berkas internal slice lain (`import { Booking } from '../../entities/booking/model/booking'`) mematahkan enkapsulasi dan menyulitkan refactor struktur internal slice.

### 1. Deep import melewati Public API slice

```typescript
// Pseudo-code, tidak untuk dijalankan
import { Booking } from '../../../entities/booking/model/booking.ts';
```

**Akibatnya:** Setiap pemindahan berkas internal di `entities/booking` mematahkan puluhan file di `features/` dan `widgets/`. **Perbaikannya:**

```typescript
// Kode benar: selalu meng-import melalui Public API slice (index.ts)
import type { Booking } from '../../../entities/booking/index.ts';
```

### 2. Import melompati layer ke atas (`entities` → `features`)

```typescript
// Pseudo-code, tidak untuk dijalankan
// Di dalam entities/booking:
import { useCheckin } from '../../../features/checkin-booking/index.ts';
```

**Akibatnya:** Terbentuk siklus ketergantungan antara `entities` dan `features` sehingga model domain tidak lagi independen. **Perbaikannya:** Naikkan komposisi ke layer `widgets/` (`QueueBoard`) dengan meneruskan tombol fitur melalui slot prop `actionSlot`.

---

## Di dunia nyata

Pada organisasi frontend berisi 3–10 squad, disiplin FSD membuat setiap tim memiliki kepemilikan slice yang jelas (`features/checkin-booking`, `features/billing`), mempercepat onboarding engineer baru, dan mempermudah ekstraksi slice ke paket monorepo terpisah di Modul 20.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Implementasikan `checkLayerDirection` untuk memvalidasi arah dependensi menurun FSD ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* `entities` → `features` mengembalikan `false`, sedangkan `widgets` → `features` mengembalikan `true`.
2. **[Menengah]** Buat `validatePublicApiImport` guna memblokir deep import lintas slice ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* `entities/booking/model/booking.ts` ditolak, sedangkan `entities/booking` diterima.
3. **[Menengah]** Implementasikan `detectImportCycles` berbasis DFS untuk menemukan siklus dependensi ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Mengembalikan daftar node siklus secara persis saat graf memiliki loop.
4. **[Tantangan]** Bangun `planCraToFsdMigration` untuk memetakan folder flat CRA ke struktur slice FSD ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* Berkas `src/utils/`, `src/components/`, dan `src/hooks/` terpetakan ke `shared/`, `entities/`, dan `features/`.

---

## Ringkasan

- Struktur folder berbasis tipe teknis runtuh di skala besar karena menyebarkan konteks satu fitur ke banyak direktori dan mengundang siklus dependensi.
- **Feature-Sliced Design (FSD)** memisahkan kode menjadi `app → pages → widgets → features → entities → shared` dengan dependensi searah ke bawah.
- Setiap slice wajib mengekspos kontrak lewat **Public API (`index.ts`)** dan diawasi otomatis oleh linter boundary di CI.

---

## Referensi resmi

- [Feature-Sliced Design (FSD) Official Documentation](https://feature-sliced.design/)
- [FSD · Reference: Layers & Public API](https://feature-sliced.design/docs/reference/layers)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M4):

- [ ] Seluruh modul konsol tertata sesuai layer FSD dengan batas impor searah dan Public API `index.ts`.
- [ ] Pipeline CI menolak deep import maupun circular dependency lintas slice.

---

← [17 · Error handling, observability & monitoring web](../../bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) →
