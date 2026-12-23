# Modul 18 · Arsitektur folder, Feature-Sliced Design & boundaries

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 17 · Error handling, observability & monitoring web](../../bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md), [FSD](../../../05-lampiran/glosarium.md#fsd), [Barrel file](../../../05-lampiran/glosarium.md#barrel-file), Node.js `>= 26`, dan pnpm `>= 10`

Pada proyek awal yang hanya memiliki lima komponen, mengelompokkan berkas berdasarkan tipe teknis (`components/`, `hooks/`, `utils/`, `types/`) terasa rapi dan cepat. Namun begitu konsol **AntreRapi** (`PT Antre Rapi Nusantara`) berkembang menjadi puluhan fitur lintas tim—penjadwalan staf, slot layanan, check-in, antrean cabang, billing multi-tenant, dan laporan operasional di domain `*.antrerapi.test`—folder berbasis tipe teknis berubah menjadi ratusan berkas campur aduk dengan ketergantungan sirkular tersembunyi.

Modul ini membahas akar masalah runtuhnya struktur folder berbasis tipe berkas di skala besar, mental model **Feature-Sliced Design (FSD)** enam lapis (`app / pages / widgets / features / entities / shared`), disiplin **Public API (`index.ts`)** beserta pengawasan boundary otomatis di CI untuk mencegah [circular dependency](../../../05-lampiran/glosarium.md#circular-dependency), serta strategi migrasi bertahap dari folder `components/` datar warisan era Create React App (CRA) tanpa menghentikan pengiriman fitur baru.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menjelaskan akar masalah organisasi folder berbasis tipe teknis (`components/`, `hooks/`, `utils/`) terhadap kohesi, beban kognitif, dan risiko circular dependency ketika ukuran codebase serta jumlah squad meningkat.
2. Membedakan arsitektur flat-by-type, feature-based sederhana, dan [Feature-Sliced Design (FSD)](../../../05-lampiran/glosarium.md#fsd) tiga sumbu (layer, slice, segment) beserta trade-off jangka panjangnya.
3. Merancang struktur folder enam lapis (`app → pages → widgets → features → entities → shared`) dengan arah ketergantungan searah dan komposisi berbasis slot prop ([Inversion of Control](../../../05-lampiran/glosarium.md#ioc)) pada konsol AntreRapi.
4. Mengonfigurasi disiplin **Public API (`index.ts`)** per slice sekaligus mengimplementasikan linter boundary statis dan detektor siklus graf berbasis DFS untuk menolak pelanggaran di pipeline CI.
5. Merencanakan dan menguji migrasi bertahap dari folder flat warisan CRA dan Higher-Order Component berlapis menuju arsitektur slice FSD yang siap diekstrak menjadi paket [monorepo](../../../05-lampiran/glosarium.md#monorepo).

---

## Konsep

### Masalah yang diselesaikan

Sebelum memilih konvensi folder, kita perlu jujur terhadap gejala apa yang sebenarnya sedang kita obati. Sebuah tim frontend kecil berisi dua engineer jarang mengeluh soal `src/components/` karena seluruh mental model aplikasi muat di kepala keduanya. Masalah baru meledak ketika codebase melewati ambang puluhan fitur dan lima atau lebih engineer bekerja paralel pada cabang Git yang berbeda setiap hari.

Pada struktur berbasis tipe teknis (`components/`, `hooks/`, `services/`, `types/`, `utils/`), satu konsep bisnis seperti check-in antrean terpecah ke lima direktori yang berjauhan. Setiap kali Anda ingin menambah validasi keterlambatan slot atau mengubah status `MENUNGGU` menjadi `CHECKIN`, Anda harus melompat dari `components/BookingRow.tsx`, ke `hooks/useCheckin.ts`, ke `services/bookingApi.ts`, ke `types/booking.ts`, lalu ke `utils/formatRupiah.ts`. Kohesi kode jatuh ke titik terendah: berkas yang berubah bersama tidak tinggal bersama.

Akibat kedua jauh lebih berbahaya daripada sekadar kerepotan navigasi editor. Karena semua direktori memiliki kedudukan setara, tidak ada aturan arsitektur yang melarang `components/BookingRow.tsx` meng-import `hooks/useBillingCheckout.ts`, sementara `hooks/useBillingCheckout.ts` meng-import konstanta dari `components/BookingRow.tsx`. Begitu terbentuk **circular dependency**, beberapa gejala klasik muncul: nilai `undefined` misterius saat inisialisasi modul ESM, ukuran bundle membengkak karena bundler gagal melakukan [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking), konflik merge Git berulang pada berkas utilitas raksasa, dan ketakutan kolektif setiap kali ada yang ingin menghapus satu berkas lama karena tidak seorang pun yakin siapa saja pemakainya.

Singkatnya, masalah inti yang diselesaikan arsitektur folder dan boundaries bukanlah kerapian estetika pohon direktori. Masalah yang diselesaikan adalah **pembatasan radius ledakan perubahan (blast radius)**, **prediktabilitas arah ketergantungan**, dan **kejelasan kepemilikan kode lintas tim**.

### 1. Tiga sumbu Feature-Sliced Design: layer, slice, dan segment

[Feature-Sliced Design (FSD)](../../../05-lampiran/glosarium.md#fsd) memodelkan codebase frontend sebagai matriks tiga sumbu yang saling tegak lurus: **layer** (tingkat abstraksi dan jangkauan tanggung jawab), **slice** (domain bisnis), dan **segment** (tujuan teknis di dalam satu slice). Memahami ketiga sumbu ini secara terpisah mencegah kebingungan klasik tentang di mana sebuah file seharusnya diletakkan.

Sumbu pertama adalah **layer**, yang disusun secara hierarkis dari paling spesifik terhadap aplikasi di atas sampai paling umum dan netral bisnis di bawah. Aturan emasnya tunggal dan tidak mengenal kompromi: **sebuah modul pada layer hanya boleh meng-import modul dari layer yang berada tepat atau lebih jauh di bawahnya.**

```mermaid
flowchart TD
    APP["app (Inisialisasi, Router & Provider Global)"] --> PAGES["pages (Komposisi Halaman per Route)"]
    PAGES --> WIDGETS["widgets (Blok UI Komposit Mandiri)"]
    WIDGETS --> FEATURES["features (Aksi Bisnis Pengguna)"]
    FEATURES --> ENTITIES["entities (Model Domain & UI Inti)"]
    ENTITIES --> SHARED["shared (Utilitas, UI Primitif & Kontrak Netral)"]
```

Mari kita bedah peran masing-masing layer dalam konteks AntreRapi Console:

1. **`app/`** adalah lapisan paling atas tempat seluruh aplikasi dirangkai: konfigurasi provider global (misalnya theme, query client, observability), deklarasi route, style global, dan komponen root `App`. Layer ini tidak memiliki slice karena sifatnya tunggal untuk satu aplikasi.
2. **`pages/`** merepresentasikan halaman penuh yang berkorespondensi dengan route URL, seperti `pages/console` (papan operasional harian cabang) atau `pages/schedule` (kalender shift staf). Tugas utamanya menyusun beberapa widget dan menangani data level halaman, bukan menumpuk logika bisnis detail.
3. **`widgets/`** menampung blok UI komposit yang cukup mandiri dan bermakna secara produk, biasanya hasil gabungan satu atau lebih entity dan feature. Contohnya `widgets/queue-board` yang menyusun daftar `BookingRow` dari `entities/booking` bersama tombol aksi `CheckinButton` dari `features/checkin-booking`.
4. **`features/`** menyimpan interaksi atau aksi bisnis yang memberi nilai langsung bagi pengguna—umumnya berbentuk kata kerja atau alur: `features/checkin-booking`, `features/reschedule-slot`, atau `features/cancel-booking`. Di sinilah state interaksi, validasi alur, dan pemanggilan mutasi hidup.
5. **`entities/`** merepresentasikan objek domain inti yang dikenal oleh seluruh bisnis AntreRapi—umumnya berbentuk kata benda: `entities/booking`, `entities/staff`, `entities/outlet`, atau `entities/service-slot`. Entity menyimpan definisi tipe domain, fungsi kalkulasi murni yang melekat pada data itu, dan representasi UI pasif yang bebas dari aksi bisnis spesifik.
6. **`shared/`** adalah fondasi bebas domain bisnis. Di sinilah utilitas pemformatan mata uang (`formatRupiah` berbasis `Intl.NumberFormat('id-ID', ...)`), validator teknis (`fsd-validator.ts`), konfigurasi HTTP client, design tokens, dan komponen UI primitif (seperti `Button` atau `Modal` tanpa pengetahuan `Booking`) berada. Layer `shared/` tidak dibagi menjadi slice bisnis karena tidak terikat domain apa pun; isinya langsung dibagi menjadi segment (`ui/`, `lib/`, `api/`, `config/`).

Sumbu kedua adalah **slice**, yaitu pembagian berdasarkan domain bisnis pada layer `pages`, `widgets`, `features`, dan `entities`. Slice di layer yang sama **dilarang saling meng-import**. Isolasi horizontal inilah yang membuat tim Check-in bisa me-refactor internal `features/checkin-booking` tanpa memengaruhi tim Billing yang bekerja di `features/billing`.

Sumbu ketiga adalah **segment**, yaitu pengelompokan teknis di dalam setiap slice atau `shared/`: `ui/` (komponen React), `model/` (tipe TypeScript, hook state, store, schema validasi), `api/` (fungsi pemanggil backend atau mapper DTO), dan `lib/` (helper internal khusus slice tersebut). Kita **membagi berdasarkan bisnis terlebih dahulu, baru berdasarkan peran teknis di dalam unit bisnis yang kecil**. Itu kebalikan dari pendekatan flat-by-type.

Penamaan segment di dalam slice selalu konsisten dan ringan. Tidak semua slice wajib memiliki keempat segment sekaligus; slice `entities/booking` hanya memiliki `model/booking.ts`, `ui/booking-row.tsx`, dan pintu gerbang `index.ts`. Buat segment saat memang ada berkas yang membutuhkannya, bukan folder kosong penuh file placeholder.

### 2. Perbandingan arsitektur: Flat by Type, Feature-Based, dan FSD

Banyak tim bertanya mengapa tidak berhenti di Feature-Based Architecture sederhana (`src/features/booking/`, `src/features/billing/`) tanpa menambah layer `entities`, `widgets`, dan `pages`. Pertanyaan itu valid karena arsitektur selalu tentang keseimbangan antara disiplin dan gesekan harian.

| Kriteria | Flat-by-Type (`components/`, `hooks/`) | Feature-Based Sederhana (`features/`) | Feature-Sliced Design (FSD) |
|---|---|---|---|
| Kriteria pengelompokan utama | Jenis berkas teknis | Domain bisnis tunggal | Layer abstraksi + domain bisnis + segment teknis |
| Aturan arah ketergantungan | Tidak ada secara struktural | Konvensi informal antar tim | Ketat & searah ke bawah (`app` → `shared`) |
| Penempatan blok komposit lintas domain | Campur di `components/` | Sering diperdebatkan (di `features/` atau `shared/`?) | Jelas berada di layer `widgets/` atau `pages/` |
| Risiko cross-feature coupling | Sangat tinggi | Tinggi saat fitur mulai saling memanggil | Rendah, dicegah aturan isolasi slice di linter |
| Beban onboarding awal | Rendah (familiar untuk pemula) | Rendah–sedang | Sedang (butuh kesepakatan 6 layer di awal) |
| Titik optimal skala proyek | Prototipe / `< 10` layar, 1–2 dev | Aplikasi menengah, 1–2 squad | Aplikasi enterprise multi-domain, 3+ squad |

Pada aplikasi Feature-Based sederhana, masalah sering muncul saat layar Papan Antrean harus menampilkan data `Booking`, status `Outlet`, tombol `Checkin`, dan ringkasan `Billing`. Karena tidak ada layer `widgets/` dan `entities/`, developer menaruh seluruh logika itu di dalam `features/queue/` lalu meng-import langsung `features/booking/` dan `features/billing/`. Tidak lama kemudian, `features/billing/` membutuhkan tipe `Booking` dari `features/booking/`, sementara `features/booking/` meng-import formatter badge dari `features/billing/`. Begitulah siklus muncul kembali dalam wujud baru.

FSD menyelesaikan dilema tersebut dengan memisahkan tegas **data/representasi domain** (`entities/`) dari **aksi pengguna** (`features/`) dan **orkestrasi komposit** (`widgets/`). Memang ada biaya awal berupa penentuan batas layer dan beberapa berkas `index.ts`. Untuk landing page pemasaran tiga halaman, FSD jelas berlebihan. Untuk konsol SaaS multi-tenant seperti AntreRapi Console yang mungkin berkembang menjadi paket [monorepo](../../../05-lampiran/glosarium.md#monorepo), kejelasan batas tersebut terbayar berlipat ganda.

### 3. Disiplin Public API (`index.ts`), barrel file, dan tree-shaking

Memiliki enam layer saja tidak cukup jika kode dari luar bebas menembus isi internal slice. Bayangkan `widgets/queue-board` menulis import langsung ke `entities/booking/model/booking.ts` dan `entities/booking/ui/internal-badge.tsx`. Begitu tim pemilik `entities/booking` memindahkan berkas tersebut ke `entities/booking/model/types.ts` atau mengganti struktur internalnya, puluhan berkas di `features/`, `widgets/`, dan `pages/` ikut patah.

Di sinilah konsep **Public API** per slice bekerja. Setiap slice wajib menyediakan satu berkas `index.ts` di akarnya yang secara eksplisit mendeklarasikan tipe, komponen, atau hook apa saja yang boleh dikonsumsi layer di atasnya. Semua berkas lain di dalam `model/`, `ui/`, `api/`, atau `lib/` dianggap **private implementation detail** milik slice tersebut. Kontraknya sangat jelas: selama signature yang di-export dari `entities/booking/index.ts` tidak berubah, struktur internal di dalamnya bebas di-refactor kapan saja tanpa mengganggu konsumen.

```typescript
// Contoh kontrak Public API slice yang ramping dan eksplisit
export type { Booking } from './model/booking.ts';
export { BookingRow } from './ui/booking-row.tsx';
```

Namun kita perlu bersikap dewasa terhadap risiko [barrel file](../../../05-lampiran/glosarium.md#barrel-file) di ekosistem modern seperti Vite 8 (yang memakai Rolldown dan [Oxc](../../../05-lampiran/glosarium.md#oxc)) serta TypeScript 7. Mengapa banyak artikel performa memperingatkan bahaya barrel file? Karena **barrel file raksasa di root atau wildcard `export *`**—terutama ketika satu `shared/index.ts` mengekspor ulang 80 komponen UI sekaligus ikon dan chart library—memaksa bundler serta test runner mem-parse seluruh graf modul meskipun Anda hanya butuh satu fungsi `formatRupiah`.

Aturan praktis agar Public API FSD tetap ramah terhadap [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) dan waktu startup Vitest adalah sebagai berikut:

- **Gunakan named export eksplisit** (`export { BookingRow } from './ui/booking-row.tsx'`), bukan wildcard `export * from ...`. Selain menjaga permukaan API tetap kecil, ini memperjelas simbol apa yang benar-benar menjadi kontrak publik.
- **Pisahkan type-only export** memakai `export type { Booking }`. Pada TypeScript 7 dengan konfigurasi strict dan runtime modern berbasis `erasableSyntaxOnly` / ESM murni, ini menjamin import tipe terhapus total saat build tanpa menyisakan artefak dependensi runtime.
- **Jangan pernah membuat mega-barrel di level layer** (misalnya `src/entities/index.ts` atau `src/shared/index.ts` yang menggabungkan seluruh segment). Di `shared/`, buat barrel per segment atau per utilitas seperti `src/shared/lib/index.ts` agar impor tetap terfokus.
- **Di dalam slice yang sama, gunakan relative import langsung** (misalnya `../model/booking.ts` dari `ui/booking-row.tsx`), bukan meng-import `../index.ts` milik dirinya sendiri. Self-referencing barrel adalah penyebab nomor satu **self-cycle** yang memicu `ReferenceError` akibat Temporal Dead Zone (TDZ) saat runtime.

### 4. Graf dependensi searah, isolasi horizontal, dan deteksi siklus

Jika seluruh aturan FSD dipatuhi, graf dependensi aplikasi kita secara matematis membentuk **Directed Acyclic Graph (DAG)**. Tidak ada simpul yang bisa kembali ke dirinya sendiri melalui rantai import apa pun. Properti DAG ini sangat berharga: waktu build lebih dapat diprediksi, [code splitting](../../../05-lampiran/glosarium.md#code-splitting) per route menjadi efektif karena satu halaman tidak diam-diam menarik halaman lain, dan pengujian unit/integrasi sebuah slice tidak membutuhkan mock setengah aplikasi.

Secara formal, ada tiga aturan invarian yang perlu diawasi oleh validator boundary:

1. **Aturan arah vertikal (layer rank):** Jika `rank(shared) = 0`, `rank(entities) = 1`, `rank(features) = 2`, `rank(widgets) = 3`, `rank(pages) = 4`, dan `rank(app) = 5`, maka impor dari modul `from` ke `to` melanggar boundary apabila `rank(to) > rank(from)`.
2. **Aturan isolasi horizontal (cross-slice):** Apabila `fromLayer === toLayer` dan bukan layer `shared`, maka `fromSlice` wajib sama dengan `toSlice`. Dua feature (`checkin-booking` dan `billing`) atau dua entity yang sejajar dilarang meng-import langsung satu sama lain tanpa pola komposisi di layer atas.
3. **Aturan enkapsulasi Public API (anti-deep import):** Impor lintas slice atau lintas layer menuju slice selain `shared` wajib berhenti di akar slice atau `index.ts` (`entities/booking` atau `entities/booking/index.ts`), bukan menembus `toSubpath` seperti `entities/booking/model/booking.ts`.

Meskipun ketiga aturan di atas sudah secara matematis mencegah siklus lintas layer dan lintas slice, siklus tetap bisa menyusup **di dalam** satu slice yang besar (misalnya `features/checkin/model/a.ts` meng-import `model/b.ts` lalu kembali ke `model/a.ts`) atau di dalam folder `shared/lib/` karena beberapa modul di `shared/` diizinkan saling memanggil. Oleh karena itu, linter boundary yang matang selalu dilengkapi **deteksi circular dependency berbasis Depth-First Search (DFS)** dengan pelacakan tiga status node: belum dikunjungi, sedang dikunjungi di call stack aktif (`visiting`), dan selesai diperiksa (`visited`).

```mermaid
flowchart LR
    subgraph INVALID["Siklus Terlarang"]
        A["entities/booking"] -->|upward import| B["features/checkin-booking"]
        B -->|downward import| A
    end
    subgraph VALID["Komposisi Valid via Widgets"]
        W["widgets/queue-board"] -->|render data| E["entities/booking"]
        W -->|render aksi + slot prop| F["features/checkin-booking"]
        F -->|pakai tipe Booking| E
    end
```

Pendekatan tiga-warna DFS ini berjalan dalam kompleksitas waktu linear `O(V + E)` terhadap jumlah file dan relasi import, sehingga tetap selesai dalam hitungan milidetik bahkan pada repositori berisi ribuan berkas TypeScript. Saat menemukan back-edge menuju node di dalam `visiting`, ia bisa memotong `stack` tepat pada indeks kemunculan pertama node tersebut sehingga melaporkan jalur siklus paling ringkas dan akurat untuk langsung diperbaiki engineer.

### 5. Inversion of Control lewat komposisi slot prop di layer widgets

Salah satu keraguan paling umum ketika pertama kali mengadopsi FSD adalah: *"Kalau `entities/booking` menampilkan baris tabel booking dan saya ingin ada tombol 'Check-in' di ujung kanan setiap baris, bukankah `BookingRow` harus meng-import `CheckinButton` dari `features/checkin-booking`?"*

Jawaban singkatnya: **tidak.** Jika `BookingRow` meng-import `CheckinButton`, kita langsung melanggar aturan arah vertikal (`entities` → `features`). Akibatnya, `BookingRow` menjadi tercemar oleh aksi check-in dan tidak bisa lagi dipakai ulang secara bersih di halaman *Laporan Keuangan* (read-only) atau halaman *Audit Pembatalan* yang tidak membutuhkan tombol check-in.

Solusi idiomatis di React adalah menerapkan [Inversion of Control (IoC)](../../../05-lampiran/glosarium.md#ioc) menggunakan **slot prop** bertipe `ReactNode` (sering disebut pola composition slot). `BookingRow` hanya menyediakan ruang kosong bernama `actionSlot?: ReactNode` di ujung baris tanpa peduli aksi apa yang kelak disuntikkan. Layer `widgets/queue-board` yang posisinya lebih tinggi daripada `entities` dan `features` bertugas merakit keduanya. Inilah alasan fundamental mengapa React sangat cocok dipasangkan dengan FSD: komposisi JSX secara alami membalik arah ketergantungan ke layer orkestrasi di atasnya.

### 6. Memilih mekanisme enforcement boundary di ekosistem modern

Kesepakatan lisan atau dokumen wiki tidak pernah sanggup menjaga boundary FSD lebih dari dua sprint. Ketika tenggat rilis semakin dekat, jalan pintas selalu menggoda. Oleh sebab itu, aturan batas modul harus ditegakkan secara otomatis di dua titik: **editor lokal** (agar umpan balik instan) dan **pipeline CI** (sebagai gerbang terakhir sebelum merge).

Ada beberapa pilihan tooling yang populer, masing-masing dengan trade-off berbeda:

- **Skrip Node.js kustom ringan** (seperti `scripts/check-fsd-boundaries.mjs` pada modul ini): nol dependency eksternal, sangat transparan untuk dipahami dan dimodifikasi tim, serta berjalan cepat langsung di Node.js 26. Kekurangannya, parsing berbasis regex belum menangani `import` dinamis kompleks, re-export multi-baris, atau alias path `tsconfig.json` (`@/entities/...`) kecuali diperluas memakai parser AST.
- **ESLint dengan `eslint-plugin-boundaries` atau `@feature-sliced/eslint-config` (Steiger):** jauh lebih akurat secara sintaksis karena memakai AST TypeScript penuh dan memahami alias path serta aturan segment khusus. Cocok untuk repositori besar yang sudah menggunakan ESLint.
- **Dependency Cruiser:** unggul untuk memvisualisasikan graf ketergantungan, mendeteksi siklus lintas berkas dengan akurat, dan memeriksa aturan regex lintas paket maupun sub-folder.
- **[Biome](../../../05-lampiran/glosarium.md#biome):** unggul dalam kecepatan formatting dan linting harian berbasis Rust; namun untuk aturan arsitektur FSD berlapis yang sangat spesifik, tim biasanya memadukan Biome untuk kualitas kode umum dengan skrip verifier atau Steiger/Dependency Cruiser khusus boundary di CI.

Kunci suksesnya bukan memilih tool paling canggih, melainkan memastikan **satu perintah npm script deterministik** (misalnya `pnpm run lint:boundaries`) berjalan di setiap pull request dan mematahkan build ketika ada pelanggaran baru.

### Legacy Bridge Note

Aplikasi React warisan era Create React App (2018–2022) umumnya memiliki struktur `src/` datar yang membesar selama bertahun-tahun: satu folder `components/` berisi 120 file campuran antara tombol primitif, tabel bisnis, dan halaman penuh; Higher-Order Component (`withAuth`, `withBranchContext`, `withLoading`) berlapis-lapis untuk berbagi state; serta konfigurasi Webpack 4 / `REACT_APP_*` atau Yarn/Lerna klasik yang sulit di-lint secara ketat.

```text
// Pseudo-tree warisan CRA (struktur flat berbasis tipe file)
src/
├── components/
│   ├── BookingRow.tsx
│   ├── QueueBoard.tsx
│   ├── Button.tsx
│   └── withBranchContext.tsx
├── hooks/
│   └── useCheckin.ts
└── utils/
    └── currency.ts
```

Kesalahan fatal saat memodernisasi codebase seperti ini adalah melakukan big-bang rewrite—menghentikan pengembangan produk selama sebulan untuk memindahkan semua file sekaligus. Strategi yang jauh lebih aman mengikuti semangat [Strangler Fig pattern](../../../05-lampiran/glosarium.md#strangler-fig) di level folder:

1. **Bekukan pertumbuhan folder lama:** Buat direktori FSD (`app/`, `pages/`, `widgets/`, `features/`, `entities/`, `shared/`) berdampingan dengan folder warisan `components/`, dan sepakati bahwa fitur baru wajib lahir di dalam struktur FSD.
2. **Aktifkan boundary guard hanya pada kode baru terlebih dahulu:** Jangan langsung memaksa seluruh 300 file lama lulus hari pertama. Terapkan baseline allowlist atau scope pemeriksaan hanya pada enam layer FSD agar PR baru tetap hijau sementara utang lama tidak meluas.
3. **Ekstrak utilitas murni dari bawah ke atas:** Pindahkan helper bebas bisnis seperti `utils/currency.ts` ke `shared/lib/`, buat `index.ts`, lalu arahkan file lama untuk meng-import dari lokasi baru (atau simpan shim re-export sementara jika terlalu banyak konsumen sekaligus).
4. **Gantikan HOC berlapis secara bertahap:** Saat memindahkan satu fitur seperti alur check-in, ganti Higher-Order Component pembungkus data dengan custom hook terisolasi (`features/checkin-booking/model/use-checkin.ts`) dan komposisi slot prop di layer `widgets/`.
5. **Pindahkan satu vertikal domain per sprint:** Mulai dari domain paling jelas dan berisiko rendah seperti `entities/booking` dan `features/checkin-booking`. Begitu satu irisan selesai dan terverifikasi test, hapus file aslinya dari folder `components/` lama.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m18-fsd-boundaries`) memodelkan satu irisan utuh konsol **AntreRapi** dengan stack React 19.3, TypeScript 7.0 strict, Vite 8, dan Vitest 5. Seluruh file di dalam `src/` tertata dalam lima layer aktif (`app`, `pages`, `widgets`, `features`, `entities`, `shared`) dan dijaga oleh skrip verifikasi otomatis `scripts/check-fsd-boundaries.mjs`.

Berikut adalah peta berkas proyek pendamping yang akan kita telusuri langkah demi langkah:

```text
kode/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── scripts/
│   └── check-fsd-boundaries.mjs
├── src/
│   ├── main.tsx
│   ├── styles.css
│   ├── app/app.tsx
│   ├── pages/console/
│   │   ├── index.ts
│   │   └── ui/console-page.tsx
│   ├── widgets/queue-board/
│   │   ├── index.ts
│   │   └── ui/queue-board.tsx
│   ├── features/checkin-booking/
│   │   ├── index.ts
│   │   ├── model/use-checkin.ts
│   │   └── ui/checkin-button.tsx
│   ├── entities/booking/
│   │   ├── index.ts
│   │   ├── model/booking.ts
│   │   └── ui/booking-row.tsx
│   └── shared/lib/
│       ├── index.ts
│       ├── currency.ts
│       └── fsd-validator.ts
└── test/
    └── fsd-boundaries.test.tsx
```

Perhatikan juga konfigurasi TypeScript pada proyek ini yang mengaktifkan `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, dan `allowImportingTsExtensions` sehingga seluruh batas tipe dan import ekstensi `.ts`/`.tsx` eksplisit diperiksa ketat oleh `tsc --noEmit`:

```jsonc
// File: tsconfig.json
{
  "compilerOptions": {
    "target": "ES2024",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "types": ["vite/client"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "skipLibCheck": true
  },
  "include": ["src", "test", "vite.config.ts"]
}
```

### Langkah 1 · Fondasi netral bisnis di `shared/lib/`

Di layer paling bawah, kita menempatkan fungsi pemformatan Rupiah yang tidak tahu apa-apa tentang objek `Booking` maupun antrean. Nilai uang selalu disimpan sebagai integer Rupiah lalu diformat pada layer tampilan menggunakan `Intl.NumberFormat('id-ID', ...)`.

```typescript
// File: src/shared/lib/currency.ts
export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}
```

Public API `shared/lib/index.ts` mengekspor ulang `formatRupiah` dan simbol validator FSD secara eksplisit (tanpa wildcard `export *`) serta membedakan `type` export:

```typescript
// File: src/shared/lib/index.ts
export { formatRupiah } from './currency.ts';
export {
  detectDependencyCycle,
  type FsdImportDescriptor,
  type FsdLayer,
  validateFsdImport,
} from './fsd-validator.ts';
```

### Langkah 2 · Model dan UI pasif entity dengan slot prop (`entities/booking/`)

Entitas `booking` menyimpan kontrak domain inti di `model/booking.ts` yang hanya mendefinisikan struktur data murni tanpa dependency ke layer di atasnya:

```typescript
// File: src/entities/booking/model/booking.ts
export interface Booking {
  id: string;
  customerName: string;
  totalRupiah: number;
  status: 'MENUNGGU' | 'CHECKIN';
}
```

Komponen `BookingRow` di dalam segment `ui/` meng-import `formatRupiah` dari `shared/lib/index.ts` (layer lebih rendah) dan meng-import tipe `Booking` langsung dari `../model/booking.ts` (sesama slice, menghindari self-cycle melalui barrel). Untuk menyisipkan tombol check-in tanpa melanggar arah layer, ia menyediakan prop `actionSlot?: ReactNode`:

```tsx
// File: src/entities/booking/ui/booking-row.tsx
import type { ReactNode } from 'react';
import { formatRupiah } from '../../../shared/lib/index.ts';
import type { Booking } from '../model/booking.ts';

export function BookingRow({
  booking,
  actionSlot,
}: {
  booking: Booking;
  actionSlot?: ReactNode;
}) {
  return (
    <li>
      <strong>{booking.id}</strong> — {booking.customerName} · {formatRupiah(booking.totalRupiah)} ·{' '}
      <span data-testid={`fsd-status-${booking.id}`}>{booking.status}</span> {actionSlot}
    </li>
  );
}
```

Terakhir, berkas `index.ts` bertindak sebagai satu-satunya pintu publik slice `entities/booking`:

```typescript
// File: src/entities/booking/index.ts
export type { Booking } from './model/booking.ts';
export { BookingRow } from './ui/booking-row.tsx';
```

### Langkah 3 · Aksi bisnis terisolasi di `features/checkin-booking/`

Slice `features/checkin-booking` merangkum interaksi bisnis check-in pelanggan. Baik hook `useCheckin` maupun komponen `CheckinButton` hanya meng-import tipe `Booking` melalui Public API `../../../entities/booking/index.ts`, bukan menembus `entities/booking/model/booking.ts`.

```typescript
// File: src/features/checkin-booking/model/use-checkin.ts
import { useState } from 'react';
import type { Booking } from '../../../entities/booking/index.ts';

const INITIAL_BOOKINGS: readonly Booking[] = [
  { id: 'AR-101', customerName: 'Ayu Lestari', totalRupiah: 155000, status: 'MENUNGGU' },
  { id: 'AR-102', customerName: 'Budi Santoso', totalRupiah: 185000, status: 'MENUNGGU' },
];

export function useCheckin() {
  const [bookings, setBookings] = useState<readonly Booking[]>(INITIAL_BOOKINGS);
  const [announcement, setAnnouncement] = useState('');

  function checkin(bookingId: string) {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'CHECKIN' } : b)),
    );
    setAnnouncement(`Pelanggan ${bookingId} berhasil check-in.`);
  }

  return { bookings, announcement, checkin };
}
```

```tsx
// File: src/features/checkin-booking/ui/checkin-button.tsx
import type { Booking } from '../../../entities/booking/index.ts';

export function CheckinButton({
  booking,
  onCheckin,
}: {
  booking: Booking;
  onCheckin: (id: string) => void;
}) {
  return (
    <button
      type="button"
      disabled={booking.status === 'CHECKIN'}
      onClick={() => onCheckin(booking.id)}
    >
      Check-in {booking.id}
    </button>
  );
}
```

Kontrak publik slice diekspos secara eksplisit lewat `index.ts`:

```typescript
// File: src/features/checkin-booking/index.ts
export { useCheckin } from './model/use-checkin.ts';
export { CheckinButton } from './ui/checkin-button.tsx';
```

### Langkah 4 · Komposisi widget, page, dan shell aplikasi

Di sinilah Inversion of Control terjadi secara konkret. `QueueBoard` berada di layer `widgets/`, sehingga sah secara arsitektur untuk meng-import dari `entities/booking/index.ts` sekaligus `features/checkin-booking/index.ts` dan menyuntikkan `<CheckinButton>` ke dalam `actionSlot` milik `<BookingRow>`:

```tsx
// File: src/widgets/queue-board/ui/queue-board.tsx
import { BookingRow } from '../../../entities/booking/index.ts';
import { CheckinButton, useCheckin } from '../../../features/checkin-booking/index.ts';

export function QueueBoard() {
  const { bookings, announcement, checkin } = useCheckin();

  return (
    <section className="panel" aria-labelledby="fsd-board-heading">
      <h2 id="fsd-board-heading">Papan Antrean (Widget FSD)</h2>
      <ul>
        {bookings.map((booking) => (
          <BookingRow
            key={booking.id}
            booking={booking}
            actionSlot={<CheckinButton booking={booking} onCheckin={checkin} />}
          />
        ))}
      </ul>
      {announcement ? (
        <p role="status" className="success-banner">
          {announcement}
        </p>
      ) : null}
    </section>
  );
}
```

Perhatikan bagaimana pengumuman check-in memakai `role="status"` agar screen reader langsung membacakan perubahan state kepada staf resepsionis. Di atas widget, `ConsolePage` dan `App` tetap sangat tipis karena tanggung jawab utama keduanya hanyalah orkestrasi route dan tata letak shell:

```tsx
// File: src/pages/console/ui/console-page.tsx
import { QueueBoard } from '../../../widgets/queue-board/index.ts';

export function ConsolePage() {
  return (
    <main>
      <QueueBoard />
    </main>
  );
}
```

```tsx
// File: src/app/app.tsx
import { ConsolePage } from '../pages/console/index.ts';

export function App() {
  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 18 Feature-Sliced Design</h1>
      </header>
      <ConsolePage />
    </div>
  );
}
```

### Langkah 5 · Validator boundary murni dan detektor siklus (`fsd-validator.ts`)

Agar aturan FSD tidak sekadar menjadi konvensi verbal, `src/shared/lib/fsd-validator.ts` mengimplementasikan dua fungsi murni yang dapat diuji langsung di Vitest: `validateFsdImport` untuk memeriksa ketiga aturan invarian FSD, serta `detectDependencyCycle` berbasis DFS tiga-warna untuk menangkap siklus dependensi.

```typescript
// File: src/shared/lib/fsd-validator.ts
export type FsdLayer = 'app' | 'pages' | 'widgets' | 'features' | 'entities' | 'shared';

const LAYER_RANK: Record<FsdLayer, number> = {
  shared: 0,
  entities: 1,
  features: 2,
  widgets: 3,
  pages: 4,
  app: 5,
};

export interface FsdImportDescriptor {
  fromLayer: FsdLayer;
  fromSlice: string;
  toLayer: FsdLayer;
  toSlice: string;
  toSubpath: string[];
}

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

export function detectDependencyCycle(graph: Record<string, readonly string[]>): string[] | null {
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const stack: string[] = [];

  function dfs(node: string): string[] | null {
    visiting.add(node);
    stack.push(node);

    for (const next of graph[node] ?? []) {
      if (visiting.has(next)) {
        const idx = stack.indexOf(next);
        return [...stack.slice(idx), next];
      }
      if (!visited.has(next)) {
        const found = dfs(next);
        if (found) return found;
      }
    }

    stack.pop();
    visiting.delete(node);
    visited.add(node);
    return null;
  }

  for (const node of Object.keys(graph)) {
    if (!visited.has(node)) {
      const cycle = dfs(node);
      if (cycle) return cycle;
    }
  }
  return null;
}
```

### Langkah 6 · Skrip linter boundary statis di CI (`scripts/check-fsd-boundaries.mjs`)

Berbeda dari unit test di atas yang menguji deskriptor abstrak, `scripts/check-fsd-boundaries.mjs` benar-benar menelusuri seluruh berkas `.ts`/`.tsx` di dalam `src/`, menyelesaikan path import relatif menggunakan `resolve(dirname(file), m[1])`, dan keluar dengan `exit code 1` apabila ditemukan satu saja pelanggaran arah layer, cross-slice import, atau deep import.

```javascript
// File: scripts/check-fsd-boundaries.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

const LAYER_RANK = {
  shared: 0,
  entities: 1,
  features: 2,
  widgets: 3,
  pages: 4,
  app: 5,
};

const srcDir = resolve(process.cwd(), 'src');

function walk(dir, out = []) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, ent.name);
    if (ent.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(ent.name)) out.push(full);
  }
  return out;
}

function parseLocation(absPath) {
  const rel = relative(srcDir, absPath).replace(/\\/g, '/');
  const parts = rel.split('/');
  const layer = parts[0];
  if (!(layer in LAYER_RANK)) return null;
  return {
    rel,
    layer,
    slice: layer === 'app' ? 'app' : (parts[1] ?? ''),
    subpath: layer === 'app' ? parts.slice(1) : parts.slice(2),
  };
}

const files = walk(srcDir);
const violations = [];
const importRe = /from\s+['"](\.[^'"]+)['"]/g;

for (const file of files) {
  const fromLoc = parseLocation(file);
  if (!fromLoc) continue;

  const content = readFileSync(file, 'utf8');
  let m;
  while ((m = importRe.exec(content)) !== null) {
    const targetAbs = resolve(dirname(file), m[1]);
    const toLoc = parseLocation(targetAbs);
    if (!toLoc) continue;

    // Sama layer & sama slice -> import internal diperbolehkan
    if (fromLoc.layer === toLoc.layer && fromLoc.slice === toLoc.slice) {
      continue;
    }

    if (LAYER_RANK[toLoc.layer] > LAYER_RANK[fromLoc.layer]) {
      violations.push(`${fromLoc.rel}: ${fromLoc.layer} tidak boleh meng-import ${toLoc.layer} (${toLoc.rel})`);
    } else if (fromLoc.layer === toLoc.layer && fromLoc.layer !== 'shared') {
      violations.push(`${fromLoc.rel}: cross-slice import terlarang pada layer ${fromLoc.layer} -> ${toLoc.rel}`);
    } else if (
      toLoc.layer !== 'shared' &&
      toLoc.subpath.length > 0 &&
      !(toLoc.subpath.length === 1 && toLoc.subpath[0] === 'index.ts')
    ) {
      violations.push(`${fromLoc.rel}: deep import terlarang (${toLoc.rel}), wajib lewat ${toLoc.layer}/${toLoc.slice}/index.ts`);
    }
  }
}

if (violations.length > 0) {
  console.error('Pelanggaran boundary FSD ditemukan:\n' + violations.join('\n'));
  process.exit(1);
}
console.log(`LULUS: ${files.length} berkas src/ mematuhi arah layer & Public API FSD.`);
```

Perhatikan satu detail cerdas pada skrip ini: saat `fromLoc.layer === toLoc.layer && fromLoc.slice === toLoc.slice`, impor internal langsung dilewati karena itu memang sah. Namun saat berpindah slice pada layer non-`shared`, kondisi `toLoc.subpath.length === 1 && toLoc.subpath[0] === 'index.ts'` wajib dipenuhi.

### Langkah 7 · Menguji alur terintegrasi dan boundary (`test/fsd-boundaries.test.tsx`)

Pengujian di `test/fsd-boundaries.test.tsx` memverifikasi tiga hal sekaligus: interaksi pengguna nyata dari `App` hingga pembaruan status `CHECKIN` (membuktikan enam layer terhubung mulus lewat slot prop), penolakan terhadap ketiga jenis pelanggaran FSD, serta deteksi siklus graf modul.

```tsx
// File: test/fsd-boundaries.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app/app.tsx';
import { detectDependencyCycle, validateFsdImport } from '../src/shared/lib/index.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 18 · Feature-Sliced Design (FSD) & Boundaries', () => {
  it('menjalankan alur check-in di atas struktur layer FSD app -> pages -> widgets -> features -> entities -> shared', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('heading', { name: /Papan Antrean/ })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Check-in AR-101' }));

    expect(screen.getByTestId('fsd-status-AR-101').textContent).toBe('CHECKIN');
    expect(screen.getByRole('status').textContent).toContain('AR-101 berhasil check-in');
  });

  it('menolak import melompati layer ke atas, cross-slice, dan deep import tanpa Public API', () => {
    const upward = validateFsdImport({
      fromLayer: 'entities',
      fromSlice: 'booking',
      toLayer: 'features',
      toSlice: 'checkin-booking',
      toSubpath: [],
    });
    expect(upward.allowed).toBe(false);
    expect(upward.reason).toContain('arah layer');

    const crossSlice = validateFsdImport({
      fromLayer: 'features',
      fromSlice: 'checkin-booking',
      toLayer: 'features',
      toSlice: 'billing',
      toSubpath: [],
    });
    expect(crossSlice.allowed).toBe(false);

    const deepImport = validateFsdImport({
      fromLayer: 'widgets',
      fromSlice: 'queue-board',
      toLayer: 'entities',
      toSlice: 'booking',
      toSubpath: ['model', 'booking.ts'],
    });
    expect(deepImport.allowed).toBe(false);
    expect(deepImport.reason).toContain('Public API');

    const valid = validateFsdImport({
      fromLayer: 'widgets',
      fromSlice: 'queue-board',
      toLayer: 'entities',
      toSlice: 'booking',
      toSubpath: [],
    });
    expect(valid.allowed).toBe(true);
  });

  it('mendeteksi circular dependency pada graf modul', () => {
    const cycle = detectDependencyCycle({
      'entities/booking': ['shared/lib'],
      'features/checkin': ['entities/booking', 'features/billing'],
      'features/billing': ['features/checkin'],
      'shared/lib': [],
    });
    expect(cycle).toEqual(['features/checkin', 'features/billing', 'features/checkin']);
    expect(
      detectDependencyCycle({
        'widgets/board': ['features/checkin'],
        'features/checkin': ['entities/booking'],
        'entities/booking': [],
      }),
    ).toBeNull();
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut di PowerShell dari direktori `kode/` untuk memasang dependensi, memeriksa tipe TypeScript, menjalankan linter boundary, membangun bundle Vite, menjalankan unit test, serta menjalankan seluruh pemeriksaan modul melalui `uji.ps1`:

```powershell
cd 01-react/bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run lint:boundaries
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan dari `pnpm run lint:boundaries`, `pnpm test`, dan `pwsh -NoProfile -File .\uji.ps1`:

```text
LULUS: 15 berkas src/ mematuhi arah layer & Public API FSD.
Test Files  1 passed (1)
     Tests  3 passed (3)
SEMUA LULUS (7/7 pemeriksaan Modul 18 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Otomatiskan pengecekan boundary FSD di pipeline CI (`pnpm run lint:boundaries` atau plugin ESLint/Steiger) sebagai required status check pada branch protection agar pelanggaran arah layer tertolak saat pull request, bukan baru ditemukan enam bulan kemudian saat kode sudah terlanjur saling mengunci.

Menerapkan FSD di lingkungan produksi bersama banyak squad membutuhkan disiplin tambahan di luar sekadar membuat enam folder:

- **Pasangkan slice dengan `CODEOWNERS`:** Ketika setiap slice merepresentasikan satu unit domain bisnis (`src/features/checkin-booking/`, `src/features/billing/`), Anda bisa memetakan kepemilikan review Git secara presisi. Setiap perubahan pada kontrak publik `index.ts` milik tim lain otomatis meminta persetujuan pemilik slice tersebut.
- **Jaga `index.ts` tetap tipis, eksplisit, dan bebas side effect:** Hindari wildcard `export *`, jalankan `import type` / `export type` untuk tipe TypeScript, dan tandai `sideEffects: false` hanya bila kode CSS atau polyfill memang aman dari penghapusan bundler. Disiplin ini mencegah kemunduran waktu build Vite 8 maupun lambatnya eksekusi Vitest 5.
- **Disiplin penamaan `kebab-case` dan domain bermakna:** Gunakan nama slice berbentuk kata kerja atau alur pengguna untuk `features/` (`checkin-booking`, `reschedule-slot`, `apply-voucher`) dan kata benda tunggal untuk `entities/` (`booking`, `staff`, `outlet`, `service-slot`). Hindari nama abstrak kabur seperti `features/manager`, `entities/data`, atau `shared/misc`.
- **Cegah `shared/` berubah menjadi tempat sampah bisnis:** Uji saringnya sederhana—tanyakan apakah berkas itu bisa di-copy ke aplikasi web yang sama sekali berbeda (misalnya toko buku atau sistem tiket konser) tanpa mengubah nama variabel. Jika fungsi atau komponen tersebut mengenal istilah `Booking`, `tenantId`, atau status `'CHECKIN'`, ia bukan penghuni `shared/`.
- **Tangani perubahan kontrak besar dengan [ADR](../../../05-lampiran/glosarium.md#adr):** Apabila suatu saat dua entitas terasa mutlak harus saling merujuk tipe data (misalnya `entities/booking` dan `entities/service-slot`), catat keputusannya dalam Architecture Decision Record. Opsi paling aman biasanya adalah mengekstrak tipe ID primitif ke `shared/` atau merakit hubungan keduanya di layer `widgets/`.
- **Selaraskan path alias dengan hati-hati:** Jika Anda memakai alias `@/` (`@/entities/booking`) di `tsconfig.json` dan `vite.config.ts`, pastikan skrip linter boundary Anda turut me-resolve alias tersebut agar engineer tidak secara tidak sengaja mem-bypass aturan regex path relatif.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Meng-import langsung berkas internal slice lain (`entities/booking/model/booking.ts`) atau membuat barrel file `export *` berjenjang di tingkat layer mematahkan enkapsulasi slice, menyembunyikan circular dependency, dan merusak efektivitas tree-shaking pada build produksi.

### 1. Deep import melewati Public API slice

```typescript
// Kode salah: menembus struktur internal slice lain
import type { Booking } from '../../../entities/booking/model/booking.ts';
```

**Akibatnya:** Setiap kali tim pemilik `entities/booking` memindahkan berkas internal ke subfolder `types/` atau memecah skema validasi, puluhan file di `features/` dan `widgets/` ikut gagal kompilasi. Refactor internal yang seharusnya berisiko nol berubah menjadi PR raksasa lintas tim. **Kode benar:**

```typescript
// Kode benar: selalu meng-import melalui Public API slice (index.ts)
import type { Booking } from '../../../entities/booking/index.ts';
```

### 2. Import melompati layer ke atas (`entities` → `features`)

```typescript
// Kode salah: di dalam entities/booking/ui/booking-row.tsx
import { CheckinButton } from '../../../features/checkin-booking/index.ts';
```

**Akibatnya:** Terbentuk siklus dependensi langsung antara `entities/booking` dan `features/checkin-booking` (karena feature membutuhkan tipe `Booking` sementara entity membutuhkan `CheckinButton`). Selain itu, `BookingRow` kehilangan sifat netralnya dan tidak lagi dapat dipakai ulang di halaman read-only seperti arsip transaksi. **Kode benar:** Naikkan komposisi ke layer `widgets/` (`QueueBoard`) dengan meneruskan tombol fitur melalui slot prop `actionSlot?: ReactNode`:

```tsx
// Kode benar: komposisi dilakukan di widgets/queue-board/ui/queue-board.tsx
<BookingRow
  key={booking.id}
  booking={booking}
  actionSlot={<CheckinButton booking={booking} onCheckin={checkin} />}
/>
```

### 3. Cross-slice import antar-feature pada layer yang sama

```typescript
// Kode salah: di dalam features/checkin-booking/model/use-checkin.ts
import { issueInvoice } from '../../billing/index.ts';
```

**Akibatnya:** Dua tim berbeda kini terikat erat dalam satu bundel rilis. Perubahan signature `issueInvoice` di tim Billing langsung mematahkan alur Check-in, dan pengujian unit `useCheckin` dipaksa menyiapkan mock seluruh domain pembayaran. **Kode benar:** Biarkan kedua feature tetap independen; orkestrasi berurutan (misalnya setelah check-in sukses lalu terbitkan tagihan) dirangkai di layer `widgets/` atau `pages/` melalui callback `onCheckedIn`, atau melalui domain event terkelola di tingkat halaman.

### 4. Self-importing barrel dan `export *` di `shared/`

```typescript
// Kode salah: di dalam entities/booking/ui/booking-row.tsx
import type { Booking } from '../index.ts';

// Kode salah: di dalam shared/index.ts
export * from './ui/index.ts';
export * from './lib/index.ts';
export * from './api/index.ts';
```

**Akibatnya:** Meng-import `../index.ts` dari dalam slice sendiri menciptakan siklus diri (`booking-row.tsx → index.ts → booking-row.tsx`) yang dapat memicu error `Cannot access '...' before initialization` saat runtime. Sementara itu, mega-barrel `export *` di root `shared/` memaksa Vite dan Vitest memuat puluhan modul tak terpakai pada setiap impor utilitas kecil. **Kode benar:** Di dalam slice yang sama, import langsung sibling file (`import type { Booking } from '../model/booking.ts'`), dan di `shared/`, ekspor simbol secara eksplisit per segment (`src/shared/lib/index.ts`).

---

## Di dunia nyata

Pada organisasi SaaS B2B multi-tenant seperti konsol operasional **AntreRapi** (`*.antrerapi.test`), aplikasi web tumbuh pesat setelah melampaui 100 cabang klien. Empat squad bekerja paralel pada satu repositori React 19: squad Scheduling (jadwal staf dan slot layanan), squad Frontdesk (check-in dan papan antrean), squad Billing (tagihan paket dan pencatatan integer Rupiah), serta squad Platform (design system dan observability).

Ketika seluruh modul masih berada di dalam satu folder `src/components/` datar, setiap minggu dipenuhi konflik merge, diskusi panjang soal lokasi file, dan insiden saat perubahan komponen baris antrean merusak tampilan invoice cabang Jakarta Selatan. Transisi menuju FSD mengubah ritme kerja tim:

- **Kepemilikan jelas dan PR lebih kecil:** Pull request untuk menambah aturan toleransi keterlambatan 15 menit pada slot layanan hanya menyentuh berkas di dalam `src/features/checkin-booking/` beserta pengujiannya. Squad Billing tidak lagi terseret dalam review di luar domainnya.
- **Onboarding lebih cepat:** Engineer baru langsung tahu lokasi aksi bisnis (`features/reschedule-slot`), model data inti (`entities/service-slot`), dan rakitan UI (`widgets/` atau `pages/`).
- **Siap diekstrak ke [monorepo](../../../05-lampiran/glosarium.md#monorepo) dan [micro-frontends](../../../05-lampiran/glosarium.md#micro-frontends):** Karena `shared/lib/` bersih dari logika bisnis dan `entities/booking/` memiliki kontrak `index.ts` tegas tanpa siklus, pemisahan `@antrerapi/ui` atau `@antrerapi/domain-booking` di Modul 20–21 nanti hampir semudah memindahkan folder.

Pendekatan pragmatis memperlakukan FSD sebagai pagar pelindung, bukan dogma kaku. Tim mendokumentasikan deviasi yang disetujui dalam [ADR](../../../05-lampiran/glosarium.md#adr), menjaga `lint:boundaries` tetap ketat pada kode baru, serta mengevaluasi secara berkala slice yang terlalu gemuk atau terlalu tipis.

---

## Latihan

Seluruh latihan mandiri berada di subfolder `solusi/latihan-1` sampai `solusi/latihan-4`. Setiap subfolder dilengkapi berkas `package.json`, `tsconfig.json`, `vite.config.ts`, `README.md`, implementasi di `src/`, dan suite test Vitest di `test/`.

1. **[Dasar]** Implementasikan `checkLayerDirection(fromLayer, toLayer)` pada `src/layer-direction.ts` untuk memvalidasi arah dependensi menurun enam layer FSD menggunakan peringkat numerik (`shared=0` sampai `app=5`) ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* `checkLayerDirection('widgets', 'features')` mengembalikan `true`, sedangkan `checkLayerDirection('entities', 'features')` dan `checkLayerDirection('features', 'features')` mengembalikan `false`, serta `pnpm test` di `solusi/latihan-1/` lulus.
2. **[Menengah]** Buat `validatePublicApiImport(importPath)` pada `src/public-api-guard.ts` guna memblokir deep import lintas slice sambil tetap mengizinkan akses menuju segment di bawah `shared/` ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* `'entities/booking'` dan `'entities/booking/index.ts'` mengembalikan `true`, `'entities/booking/model/booking.ts'` mengembalikan `false`, dan seluruh assertion pada `test/public-api-guard.test.ts` lulus.
3. **[Menengah]** Implementasikan `detectImportCycles(graph)` berbasis traversal DFS (`visiting`, `visited`, `stack`) pada `src/cycle-detector.ts` untuk mendeteksi circular dependency secara linear `O(V + E)` ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Graf `{'features/a': ['features/b'], 'features/b': ['features/a']}` mengembalikan jalur siklus persis `['features/a', 'features/b', 'features/a']`, graf asiklik mengembalikan `null`, dan `pnpm test` di `solusi/latihan-3/` lulus.
4. **[Tantangan]** Bangun `planCraToFsdMigration(flatFiles)` pada `src/cra-migrator.ts` untuk memetakan daftar berkas flat warisan CRA (`src/utils/`, `src/components/`, `src/hooks/`) ke jalur target slice FSD secara inkremental ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* `src/utils/currency.ts` terpetakan ke `src/shared/lib/currency.ts`, `src/components/BookingRow.tsx` ke `src/entities/booking/ui/BookingRow.tsx`, `src/hooks/useCheckin.ts` ke `src/features/checkin-booking/model/useCheckin.ts`, dan `pnpm test` di `solusi/latihan-4/` lulus.

---

## Ringkasan

- Struktur folder berbasis tipe teknis (`components/`, `hooks/`, `utils/`) runtuh di skala besar karena menghancurkan kohesi fitur, memperbesar blast radius perubahan, dan mengundang circular dependency.
- **Feature-Sliced Design (FSD)** mengorganisasikan kode dalam tiga sumbu—**layer** (`app → pages → widgets → features → entities → shared`), **slice** (domain bisnis terisolasi), dan **segment** (`ui/`, `model/`, `api/`, `lib/`).
- Seluruh impor lintas layer wajib mengarah ke bawah dan impor lintas slice pada layer non-`shared` yang sama dilarang; komposisi antara `entities` dan `features` diselesaikan lewat slot prop (**Inversion of Control**) di layer `widgets/`.
- Setiap slice hanya mengekspos kontrak melalui **Public API (`index.ts`)** dengan named export eksplisit dan `export type` agar tetap ramah terhadap tree-shaking Vite 8 serta mencegah deep import.
- Aturan boundary hanya bertahan bila diawasi otomatis di CI (`pnpm run lint:boundaries`) dan dipadukan dengan deteksi circular dependency berbasis DFS tiga-warna (`O(V + E)`).
- Migrasi dari folder datar warisan CRA dilakukan secara bertahap (satu vertikal domain per sprint, dibekukan dengan boundary check pada kode baru), bukan dengan big-bang rewrite.

---

## Referensi resmi

- [Feature-Sliced Design (FSD) Official Documentation](https://feature-sliced.design/)
- [FSD · Reference: Layers](https://feature-sliced.design/docs/reference/layers)
- [FSD · Reference: Public API](https://feature-sliced.design/docs/reference/public-api)
- [React Official Docs · Thinking in React & Composition](https://react.dev/learn/passing-props-to-a-component)
- [Vite Official Documentation](https://vite.dev/guide/)
- [TypeScript Official Docs · Modules & TSConfig](https://www.typescriptlang.org/tsconfig/)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M4):

- [ ] Seluruh modul konsol tertata sesuai layer FSD dengan batas impor searah dan Public API `index.ts` tanpa deep import maupun wildcard `export *`.
- [ ] Pipeline CI menolak pelanggaran arah layer, cross-slice import, dan circular dependency lintas slice melalui `pnpm run lint:boundaries`.
- [ ] Tidak ada lagi file fitur baru yang ditempatkan di folder `components/` datar warisan; komposisi entity dan feature dirangkai lewat slot prop di layer `widgets/`.

---

← [17 · Error handling, observability & monitoring web](../../bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) →
