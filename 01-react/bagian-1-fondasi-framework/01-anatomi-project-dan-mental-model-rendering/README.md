# Modul 01 · Anatomi project & mental model rendering

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [F16 · Peta arsitektur rendering & performa](../../../00-fondasi/F16-peta-arsitektur-rendering-dan-performa/README.md)

Di bagian fondasi sebelumnya, Anda mengolah DOM browser secara langsung memakai perintah imperatif seperti `document.createElement` dan mutasi properti satu per satu. Saat tampilan **AntreRapi Console** berkembang menjadi puluhan kartu layanan, jadwal staf multi-zona waktu, dan ringkasan kapasitas tenant sekaligus, sinkronisasi DOM manual cepat sekali memicu bug tampilan tertinggal. Modul pertama di track React ini membedah anatomi proyek **Vite 8** + **React 19.3** dengan **TypeScript 7.0 strict**, mengurai perubahan JSX menjadi pohon `ReactElement` lalu **[Fiber](../../../05-lampiran/glosarium.md#fiber)** reconciliation, serta membuktikan mengapa fungsi render wajib murni di dalam `<StrictMode>`.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menjelaskan peran setiap berkas inti pada proyek SPA **Vite 8** + **React 19.3** + **TypeScript 7.0 strict** (`index.html`, `package.json`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, dan `src/app.tsx`), termasuk perbedaan mode dev native **[ESM](../../../05-lampiran/glosarium.md#esm)** dan build **[Rolldown](../../../05-lampiran/glosarium.md#rolldown)**.
2. Membedakan sintaksis JSX, objek deskriptif `ReactElement`, tipe `ReactNode`, serta dua fase **[Reconciliation](../../../05-lampiran/glosarium.md#reconciliation)** React Fiber (Render Phase dan Commit Phase).
3. Mengonfigurasi flag ketat TypeScript 7.0 (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `erasableSyntaxOnly`) untuk menangkap bug kontrak data sejak waktu kompilasi.
4. Menerapkan kemurnian fungsi render (**[Rules of React](../../../05-lampiran/glosarium.md#rules-of-react)**) dan immutability agar komponen deterministik di dalam `<StrictMode>` serta **[Concurrency](../../../05-lampiran/glosarium.md#concurrency)** React 19.
5. Menguji komponen React dan helper domain murni (integer Rupiah dan konversi UTC ke WIB/WITA/WIT) memakai **Vitest 5**, **Testing Library**, dan **Happy DOM**.
6. Memigrasikan pola warisan (`Class Component`, `ReactDOM.render`, `prop-types`, `forwardRef`) menuju `Function Component` dan `createRoot` modern.

## Konsep

### Masalah yang diselesaikan

Bayangkan resepsionis di cabang `salon-melati.antrerapi.test` membuka **AntreRapi Console** untuk memantau daftar layanan aktif, jumlah staf, jam buka lokal cabang, dan potensi pendapatan paket dasar dalam Rupiah. Di cabang lain seperti `klinik-sehat.antrerapi.test` (Jayapura), layar yang sama menampilkan waktu WIT, sedangkan di Makassar menampilkan WITA.

Dengan skrip DOM imperatif, setiap perubahan data—misalnya tarif `Potong Rambut & Cuci` berubah dari Rp85.000 menjadi Rp95.000 atau satu layanan baru ditambahkan—memaksa Anda mencari node `<li>` lama, mengganti teks tarif, menghitung ulang total staf di header, memformat ulang total Rupiah, dan membersihkan listener klik yatim secara manual. Cukup satu cabang kondisi terlewat, angka ringkasan di atas tidak lagi cocok dengan daftar kartu di bawah. Selain itu, pembaca kode sulit membayangkan bentuk akhir UI karena harus melacak seluruh riwayat mutasi sejak awal.

React memecahkan masalah ini lewat **model mental deklaratif** (`UI = f(state)`): Anda menulis **[Pure function](../../../05-lampiran/glosarium.md#pure-function)** TypeScript yang menerima data (`props` atau `state`) lalu mengembalikan deskripsi struktur tampilan saat ini. Saat data berubah, engine React menghitung selisih antara deskripsi lama dan baru lalu memperbarui node DOM tepat pada bagian yang berubah. Logika bisnis murni pun dapat dipisahkan dari tampilan agar mudah diuji tanpa browser.

Perhatikan perbandingan konkret alur kerja saat satu layanan di cabang `salon-melati.antrerapi.test` berubah tarifnya dari `Rp 85.000` menjadi `Rp 95.000` atau saat cabang beralih zona waktu:

| Aspek operasional | Pendekatan DOM imperatif | Pendekatan deklaratif React |
|---|---|---|
| Pembaruan tarif satu layanan | Cari node `<li>` lewat selector DOM, ubah teks tarif, lalu ingat memperbarui teks total di `<header>` | Perbarui data `services`; fungsi render menghitung ulang kartu dan ringkasan dari satu sumber kebenaran |
| Pergantian zona waktu cabang | Tulis ulang formatter dan seluruh simpul jam pada kartu jadwal secara manual | Ubah prop `timeZone`; semua keluaran `formatSlotTime` otomatis selaras |
| Risiko state tidak sinkron | Tinggi, karena setiap kombinasi perubahan menuntut jalur mutasi DOM tersendiri | Rendah, karena UI selalu merupakan proyeksi langsung dari data saat ini |
| Keterbacaan & pengujian | Harus menelusuri urutan mutasi event dari awal halaman dimuat | Cukup periksa input `props` dan bandingkan pohon elemen atau hasil DOM yang diharapkan |

Dengan memusatkan sumber kebenaran pada data domain dan membiarkan komponen menjadi pemetaan murni dari data ke tampilan, tim Anda dapat menambah fitur filter staf, check-in antrean, maupun ringkasan harian tanpa rasa takut merusak konsistensi elemen di sudut layar lain.

### Anatomi project Vite 8, Rolldown, Oxc, dan TypeScript 7.0 strict

Track ini meninggalkan bundler warisan seperti Create React App atau Webpack manual dan memadukan **React 19.3.1** dengan **[Vite](../../../05-lampiran/glosarium.md#vite) 8.4.2**, yang digerakkan oleh toolchain Rust: **[Rolldown](../../../05-lampiran/glosarium.md#rolldown)** (pengganti Rollup dan **[esbuild](../../../05-lampiran/glosarium.md#esbuild)** untuk bundling dan pre-bundling) serta **[Oxc](../../../05-lampiran/glosarium.md#oxc)** (parser, transpiler, dan minifier cepat).

Peran tiap berkas akar di folder `kode/`:

- **`index.html`:** Entry point graf modul (bukan disembunyikan di `public/`), memuat `<div id="root"></div>` dan `<script type="module" src="/src/main.tsx"></script>`.
- **`package.json`:** Menetapkan `"type": "module"`, mengunci versi React/Vite/TypeScript/Vitest, serta memisahkan skrip `dev`, `build`, `preview`, `typecheck`, dan `test`. Instalasi lewat `pnpm` + `pnpm-lock.yaml` mencegah **[Phantom dependency](../../../05-lampiran/glosarium.md#phantom-dependency)**.
- **`vite.config.ts`:** Satu berkas konfigurasi terpadu untuk `@vitejs/plugin-react` (kompilasi `react-jsx` dan **[HMR](../../../05-lampiran/glosarium.md#hmr)**) sekaligus **Vitest 5** di lingkungan **[Happy DOM](../../../05-lampiran/glosarium.md#happy-dom)**.
- **`tsconfig.json`:** Pagar keamanan tipe statis TypeScript 7.0 strict.
- **`src/main.tsx`:** Titik masuk JavaScript yang memvalidasi `#root`, memuat `styles.css`, lalu memasang aplikasi melalui `createRoot(rootEl).render(<StrictMode><App /></StrictMode>)`.

Pada mode `pnpm run dev`, Vite tidak me-bundle seluruh aplikasi; browser meminta modul via native **[ESM](../../../05-lampiran/glosarium.md#esm)** dan Oxc men-transpile berkas yang diminta dalam milidetik sehingga HMR terasa instan. Pada mode `pnpm run build`, Rolldown menelusuri seluruh graf `import`, melakukan **[Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking)** ekspor mati, me-minify kode, dan memberi hash isi pada berkas `dist/assets/` agar aman di-cache permanen oleh CDN.

Mengapa struktur pnpm penting sejak hari pertama? Manajer paket generasi lama sering melakukan hoisting seluruh paket transitif ke akar `node_modules/`, sehingga kode aplikasi bisa tidak sengaja mengimpor paket yang tidak tercantum di `package.json` (**[Phantom dependency](../../../05-lampiran/glosarium.md#phantom-dependency)**). Kode tersebut mungkin berjalan di laptop Anda, tetapi meledak di server CI atau saat dependensi lain memperbarui versinya. `pnpm` menyimpan paket secara terisolasi berbasis symlink ketat dan merekam graf pasti di `pnpm-lock.yaml`, sehingga seluruh anggota tim dan pipeline CI menjalankan kombinasi versi bit-demi-bit yang identik.

Demikian pula alasan mengapa `tsconfig.json` mengaktifkan `allowImportingTsExtensions: true` bersama `noEmit: true`. Di sini kita memisahkan dua tanggung jawab: **TypeScript** bertugas sebagai pemeriksa kebenaran kontrak tipe (tanpa mengeluarkan file `.js`), sedangkan **Vite/Rolldown** bertugas memproduksi artefak JavaScript untuk browser. Dengan pola tersebut, Anda dapat menulis `import { formatRupiah } from '../domain/booking.ts'` secara jujur sesuai nama berkas aslinya tanpa trik ekstensi `.js` palsu yang kerap membingungkan pemula.

| Flag TypeScript 7.0 | Masalah yang dicegah di AntreRapi Console |
|---|---|
| `strict: true` | Menolak `any` implisit dan memaksa guard `null` / `undefined` (mis. `#root`). |
| `noUncheckedIndexedAccess: true` | Menjadikan `services[0]` bertipe `OutletService \| undefined` agar tidak crash saat daftar kosong. |
| `exactOptionalPropertyTypes: true` | Membedakan properti yang tidak dikirim dari yang dikirim bernilai `undefined`. |
| `verbatimModuleSyntax: true` | Mewajibkan `import type` untuk simbol tipe murni agar Oxc aman membuang impor tipe. |
| `erasableSyntaxOnly: true` | Melarang sintaks runtime non-erasable seperti `enum` klasik dan `namespace` runtime. |
| `jsx: "react-jsx"` | Transformasi JSX otomatis tanpa perlu `import React from 'react'`. |
| `allowImportingTsExtensions` + `noEmit` | Mengizinkan impor eksplisit `.ts`/`.tsx` karena TypeScript hanya memeriksa tipe. |

### Dari JSX menjadi ReactElement: apa yang sebenarnya dihasilkan compiler

JSX bukanlah string HTML yang langsung di-parse browser, dan menulis `<ServiceCard service={svc} />` belum membuat node DOM `<li>`. Browser sendiri tidak memahami JSX. Saat Oxc mengompilasi `.tsx` dengan mode `react-jsx`, setiap tag diubah menjadi pemanggilan `jsx(...)` atau `jsxs(...)` dari `react/jsx-runtime`.

```tsx
// Ilustrasi sebelum kompilasi (JSX)
const kartu = (
  <li key="SVC-01" className="service-card">
    <h2>Potong Rambut & Cuci</h2>
    <p>Tarif: Rp 85.000</p>
  </li>
);
```

```js
// Ilustrasi hasil kompilasi (objek deskriptif ringan, belum menyentuh DOM)
import { jsx as _jsx, jsxs as _jsxs } from 'react/jsx-runtime';

const kartu = _jsxs('li', {
  className: 'service-card',
  children: [
    _jsx('h2', { children: 'Potong Rambut & Cuci' }),
    _jsx('p', { children: 'Tarif: Rp 85.000' }),
  ],
}, 'SVC-01');
```

Objek **ReactElement** yang dikembalikan memiliki empat properti kunci:

1. **`$$typeof`:** Nilai `Symbol` unik yang menandai objek benar-benar berasal dari JSX aplikasi (bukan JSON mentah dari API), sehingga menutup celah injeksi objek (**XSS**).
2. **`type`:** String untuk tag HTML (`'section'`, `'h1'`), atau referensi fungsi untuk komponen kustom (`ServiceCard`). Inilah sebabnya komponen React wajib diawali huruf kapital (PascalCase).
3. **`key`:** Penanda identitas lintas render pada daftar dinamis; `key` tidak diteruskan ke dalam `props` anak.
4. **`props`:** Objek read-only (termasuk `children`) yang mengalir satu arah dari induk ke anak.

Bedakan pula `ReactElement` dari `ReactNode`. `ReactElement` adalah objek hasil JSX yang lolos `isValidElement(node)`, sedangkan `ReactNode` mencakup `ReactElement`, string, angka, boolean, `null`, `undefined`, dan array bersarang. Karena JSX adalah pemanggilan fungsi, setiap komponen wajib mengembalikan satu simpul akar (gunakan Fragment `<>...</>` bila tidak ingin menambah `<div>`), dan kurung kurawal `{...}` hanya menerima ekspresi JavaScript—bukan statement `if` atau `for`.

Ada dua detail kecil terkait ekspresi JSX yang sangat sering mengejutkan engineer pemula ketika menyusun kartu layanan atau antrean:

- **Fragment ber-`key` di dalam perulangan:** Sintaksis pendek `<>...</>` tidak dapat menerima atribut apa pun. Bila sebuah item `.map()` perlu mengembalikan dua elemen bersaudara (misalnya `<dt>` dan `<dd>`) tanpa elemen pembungkus tambahan, impor `Fragment` dari `'react'` lalu tulis `<Fragment key={service.serviceId}>...</Fragment>`.
- **Bahaya angka `0` dengan operator `&&`:** Ekspresi `{queueAhead && <QueueBadge count={queueAhead} />}` tampak rapi, tetapi saat `queueAhead` bernilai `0`, JavaScript mengembalikan angka `0`—dan React memang me-render angka `0` sebagai teks di DOM! Berbeda dari `false`, `null`, atau `undefined` yang diabaikan, nilai numerik `0` tampil literal di layar. Karena itu, biasakan menulis kondisi boolean eksplisit seperti `{queueAhead > 0 ? <QueueBadge count={queueAhead} /> : null}` agar keluaran selalu tegas.
- **Objek `props` yang dikunci:** Di mode development, React membekukan objek `ReactElement` dan `props` sehingga mencoba menimpa `service.name = 'Baru'` di dalam komponen langsung memicu error. Perlindungan ini menegaskan aliran data satu arah (unidirectional data flow) dari komponen induk ke anak.

### Mental model Fiber reconciliation dan dua fase rendering

Membuat objek `ReactElement` sangat murah karena browser belum menjalankan Layout atau Paint. Untuk mengubah pohon `ReactElement` menjadi pembaruan DOM minimal tanpa mengunci main thread, React menggunakan arsitektur **[Fiber](../../../05-lampiran/glosarium.md#fiber)**—pengganti Stack Reconciler rekursif lama. Setiap simpul Fiber adalah unit kerja berbentuk linked list (`child`, `sibling`, `return`) sehingga scheduler React dapat menjeda pekerjaan yang kurang mendesak bila ada ketikan atau klik pengguna.

```mermaid
flowchart LR
    JSX["Kode JSX (.tsx)"] -->|"Transpilasi Oxc / Vite"| EL["Pohon ReactElement (Objek JS)"]
    EL -->|"Render Phase (Dapat dijeda)"| WORK["Pohon Fiber Work-In-Progress"]
    WORK -->|"Reconciliation / Diffing"| EFF["Daftar Perubahan Minimal"]
    EFF -->|"Commit Phase (Sinkron)"| DOM["DOM Nyata Browser"]
```

Secara internal, Fiber memakai **double buffering** dengan dua pohon: `current` (tampilan aktif di DOM) dan `workInProgress` (salinan bayangan yang sedang dibangun, terhubung via `alternate`).

```mermaid
flowchart TD
    TRIGGER["Render awal / pembaruan data"] --> RENDER["Render Phase: bangun workInProgress"]
    RENDER --> COMPARE["Bandingkan dengan pohon current (alternate)"]
    COMPARE --> COMMIT["Commit Phase: mutasi DOM minimal secara atomik"]
    COMMIT --> SWAP["Tukar pointer: workInProgress menjadi current"]
    SWAP --> EFFECTS["Jalankan callback ref dan useEffect pasca-commit"]
```

1. **Render Phase (murni, dapat dijeda dan diulang):** React memanggil fungsi komponen untuk menyusun pohon `ReactElement` dan mencocokkannya dengan pohon `current`. Karena fase ini dapat dibatalkan kapan saja, **dilarang keras** melakukan efek samping (`fetch`, `document.title`, mutasi variabel global) di tubuh render.
2. **Commit Phase (sinkron, tidak dapat dijeda):** React menerapkan perubahan DOM minimal dalam satu gelombang konsisten, lalu menukar pointer `workInProgress` menjadi `current`. Bila hanya tarif satu layanan berubah, hanya teks `<p>` di kartu itu yang diperbarui tanpa membongkar `<header>` atau kartu lain. Efek pasca-commit (`ref`, `useEffect`) baru berjalan sesudahnya.

Aturan heuristik reconciliation: perubahan `type` (mis. `<div>` ke `<section>`) langsung membongkar subtree lama beserta state-nya; `type` sama pada posisi sama mempertahankan instance DOM dan hanya memperbarui atribut yang berubah; item daftar dicocokkan melalui pasangan `(key, type)` sehingga `key` stabil seperti `service.serviceId` sangat krusial.

Mengapa React memilih aturan heuristik tersebut alih-alih algoritma perbandingan pohon paling umum dari ilmu komputer? Algoritma tree-diffing generik terbaik sekalipun memiliki kompleksitas waktu `O(n³)`—untuk 1.000 simpul elemen, itu berarti satu miliar operasi hanya demi satu pembaruan UI! Dengan asumsi praktis bahwa dua tipe komponen berbeda hampir pasti menghasilkan struktur berbeda dan pengembang memberikan `key` unik stabil pada daftar dinamis, React memangkas kompleksitas reconciliation menjadi **`O(n)`** linier.

Mari kita telusuri contoh konkretnya di **AntreRapi Console**. Misalkan cabang `salon-melati.antrerapi.test` menampilkan dua kartu: `SVC-01` (`Rp 85.000`) dan `SVC-02` (`Rp 175.000`). Ketika tarif `SVC-01` berubah menjadi `Rp 95.000`, React membangun pohon `workInProgress`, mencocokkan `<header>` (tidak berubah), mencocokkan `<ul>` (tidak berubah), memeriksa kartu `key="SVC-01"` (teks tarif `<p>` berubah dan total paket dasar di `<header>` berubah), lalu melewati pembaruan DOM pada kartu `key="SVC-02"`. Di Commit Phase, browser hanya menyentuh dua simpul teks tersebut. Tidak ada elemen `<li>` yang dihapus atau dibuat ulang, fokus keyboard tidak melompat, dan waktu eksekusi tetap sangat ringan meskipun halaman kelak menampung puluhan kartu staf.

### Arsitektur CSR, `createRoot`, `<StrictMode>`, dan kemurnian render

React + Vite SPA memakai **[CSR (Client-Side Rendering)](../../../00-fondasi/F16-peta-arsitektur-rendering-dan-performa/README.md)**: CDN mengirim `index.html` tipis plus bundle JS/CSS hasil Rolldown, lalu React merakit UI di `#root`. CSR ideal bagi konsol SaaS multi-tenant seperti **AntreRapi Console** yang kaya interaksi dan berada di balik login, dengan biaya hosting statis rendah. Trade-off-nya, **LCP** awal bergantung pada unduhan dan eksekusi bundle—yang kelak kita tekan lewat **[Code splitting](../../../05-lampiran/glosarium.md#code-splitting)** dan **[Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget)** (dan kita bandingkan dengan **[SSR](../../../05-lampiran/glosarium.md#ssr)** serta **[Hydration](../../../05-lampiran/glosarium.md#hydration)** di track Next.js/Angular).

`createRoot(rootEl)` dari `'react-dom/client'` menggantikan `ReactDOM.render` lama untuk mengaktifkan concurrent rendering, automatic batching, serta `root.unmount()` yang bersih. Membungkus `<App />` dengan **`<StrictMode>`** (yang tidak menghasilkan DOM tambahan dan otomatis nonaktif di build production) membuat React memanggil fungsi render dua kali di mode development dan pengujian. Jika fungsi render murni, kedua hasil identik; bila ada mutasi diam-diam, hasil langsung melompat salah. Kepatuhan terhadap **[Rules of React](../../../05-lampiran/glosarium.md#rules-of-react)** ini juga menjadi syarat mutlak agar **[React Compiler](../../../05-lampiran/glosarium.md#react-compiler)** dapat melakukan auto-memoization dengan aman.

Dalam konteks pemilihan arsitektur lintas track, penting memahami kapan CSR menjadi pilihan tepat dibanding SSR. Pada halaman publik yang mengandalkan mesin pencari dan pemuatan konten awal super cepat di jaringan lambat (seperti katalog publik promosi), SSR atau SSG lebih unggul karena HTML lengkap langsung tersedia dari server sebelum JavaScript selesai diunduh. Sebaliknya, **AntreRapi Console** merupakan aplikasi operasional terautentikasi yang dibuka berjam-jam oleh resepsionis dan manajer cabang: setelah aset statis ber-hash di-cache browser, perpindahan antar-layar dan pembaruan jadwal terasa responsif tanpa beban render ulang HTML di server untuk setiap klik pengguna.

Perhatikan pula cara `<StrictMode>` bekerja berdampingan dengan automatic batching pada `createRoot`. Saat Anda menjalankan kode di mode `dev` (`pnpm run dev`) atau di dalam Vitest yang membungkus komponen dengan `<StrictMode>`, React memastikan bahwa memanggil fungsi `App` dua kali berturut-turut dengan `props` yang sama tidak memicu perbedaan tampilan, tidak menambah penghitung luar, dan tidak mengacak urutan array input. Ketika aplikasi kelak menggunakan `useTransition` atau transisi state berprioritas di modul lanjutan, React memang dapat memanggil fungsi render lebih dari sekali sebelum Commit Phase benar-benar terjadi—jadi jaminan kemurnian yang Anda bangun sejak Modul 01 adalah fondasi stabilitas di seluruh modul berikutnya.

### Legacy Bridge Note

Di codebase React lama (2016–2021), Anda masih akan sering menjumpai pola berikut:

| Pola lama (React 15–18 awal / CRA) | Pola modern (React 19.3 + Vite 8) | Alasan migrasi |
|---|---|---|
| `ReactDOM.render(<App />, container)` | `createRoot(container).render(<StrictMode><App /></StrictMode>)` | `ReactDOM.render` dihapus di React 19 dan tidak mendukung concurrent. |
| `class ServiceCard extends React.Component` | `export function ServiceCard({ service }: ServiceCardProps)` | Bebas kerumitan `this`, mendukung Hooks dan React Compiler. |
| `componentDidMount` / `componentWillReceiveProps` | Derived state di render; efek eksternal di `useEffect` (Modul 03) | Memisahkan kalkulasi murni dari efek samping. |
| `ServiceCard.propTypes = { ... }` | Interface TypeScript strict (`ServiceCardProps`) | `propTypes` runtime dihapus di React 19; TS menangkap bug saat compile. |
| `forwardRef((props, ref) => ...)` | `ref` diterima langsung sebagai prop biasa | Sejak React 19, `forwardRef` umumnya tidak lagi diperlukan. |
| Create React App / Webpack 4 | **Vite 8** (Rolldown + Oxc) + **Vitest 5** | CRA tidak lagi dipelihara; Vite jauh lebih cepat untuk dev dan CI. |

Strategi migrasi aman untuk repo besar: pindahkan dulu bundler ke Vite 8 + `tsc --noEmit`, ganti `ReactDOM.render` menjadi `createRoot`, aktifkan `<StrictMode>` di rute baru terlebih dahulu, lalu konversi komponen class daun secara bertahap dari bawah ke atas. Satu kasus khusus yang masih memakai pola class di balik layar adalah Error Boundary—di proyek modern, bungkus dengan helper standar `react-error-boundary`.

## Praktik

Folder `kode/` berisi proyek **Vite 8** + **React 19.3** + **TypeScript 7.0** untuk katalog layanan awal **AntreRapi Console** beserta suite **Vitest 5** + **Testing Library** + **Happy DOM**.

### Langkah 1 · Memeriksa `package.json`, `index.html`, dan `vite.config.ts`

Dependensi runtime di `kode/package.json` dibuat minimal (hanya `react` dan `react-dom`), sedangkan toolchain, compiler, dan library test berada di `devDependencies` agar tidak ikut ke bundle browser.

```json
{
  "name": "antrerapi-m01-react-anatomy",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "description": "Project contoh Modul 01 React: Anatomi Vite 8 + React 19.3, ReactElement, Fiber, StrictMode & kemurnian render",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "happy-dom": "21.0.4",
    "typescript": "7.0.2",
    "vite": "8.4.2",
    "vitest": "5.1.2"
  }
}
```

Berkas `kode/index.html` menetapkan `lang="id"`, viewport responsif, wadah `#root`, dan skrip modul `/src/main.tsx`.

```html
<!-- File: index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AntreRapi Console · Modul 01 React</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Pada `kode/vite.config.ts`, `defineConfig` diimpor dari `'vitest/config'` sehingga konfigurasi Vite dan Vitest (`environment: 'happy-dom'`, `clearMocks`, `mockReset`) berada di satu berkas terketik. Menyatukan konfigurasi mencegah penyimpangan alias impor atau plugin antara server development dan test runner. Pilihan `happy-dom` dipilih karena menyediakan implementasi DOM dan API `Intl` yang jauh lebih ringan dan cepat untuk unit test komponen dibanding meluncurkan instance browser Chromium penuh. Sementara itu, `clearMocks: true` dan `mockReset: true` menjaga agar riwayat pemanggilan mock di satu kasus uji tidak bocor memengaruhi hasil kasus uji berikutnya.

```ts
// File: vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    clearMocks: true,
    mockReset: true,
  },
});
```

### Langkah 2 · Membedah `tsconfig.json` strict dan titik masuk `src/main.tsx`

Cakupan `"include"` di `kode/tsconfig.json` memeriksa seluruh berkas `src/`, `test/`, serta `vite.config.ts`.

```json
{
  "compilerOptions": {
    "target": "es2024",
    "lib": ["ES2024", "DOM", "DOM.Iterable"],
    "module": "esnext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "types": ["vite/client"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "allowImportingTsExtensions": true,
    "noEmit": true
  },
  "include": ["src/**/*.ts", "src/**/*.tsx", "test/**/*.ts", "test/**/*.tsx", "vite.config.ts"]
}
```

Di `kode/src/main.tsx`, kita memakai pengecekan `if (rootEl === null)` yang eksplisit (tanpa non-null assertion `!`) sebelum memanggil `createRoot(rootEl).render(...)` dengan `<StrictMode>`.

```tsx
// File: src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './styles.css';

const rootEl = document.getElementById('root');
if (rootEl === null) {
  throw new Error('Elemen #root tidak ditemukan pada index.html.');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

### Langkah 3 · Memisahkan logika domain murni di `src/domain/booking.ts`

Semua properti bertanda `readonly` dan tiga pure function diuji tanpa DOM: `formatRupiah` menegakkan integer non-negatif Rupiah (`BR-02`), `formatSlotTime` mengonversi UTC ke WIB/WITA/WIT (`BR-03`), dan `calculateOutletCapacity` menghitung agregasi tanpa memutasi array input. Perhatikan pilihan `Number.isSafeInteger(amountIdr)` dibanding sekadar `typeof amountIdr === 'number'`: di JavaScript, nilai `NaN`, `Infinity`, serta angka desimal seperti `1250.5` sama-sama bertipe `'number'`. Dengan `Number.isSafeInteger`, kontrak uang Rupiah tertutup rapat terhadap kesalahan pembulatan floating-point maupun nilai tak terhingga sejak gerbang domain. Demikian juga pengecekan `Number.isNaN(date.getTime())` pada `formatSlotTime` mencegah tampilnya string membingungkan `Invalid Date WIT` di layar jadwal cabang apabila payload API mengirim timestamp rusak.

```ts
// File: src/domain/booking.ts
export type IndonesiaTimeZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

export interface OutletService {
  readonly serviceId: string;
  readonly name: string;
  readonly durationMinutes: number;
  readonly priceIdr: number;
  readonly activeStaffCount: number;
}

const ZONE_LABELS: Readonly<Record<IndonesiaTimeZone, string>> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

export function formatRupiah(amountIdr: number): string {
  if (!Number.isSafeInteger(amountIdr) || amountIdr < 0) {
    throw new RangeError('Nominal IDR wajib bilangan bulat non-negatif.');
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amountIdr);
}

export function formatSlotTime(isoUtc: string, timeZone: IndonesiaTimeZone): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Timestamp UTC tidak valid: ${isoUtc}`);
  }
  const timeText = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(date);
  return `${timeText} ${ZONE_LABELS[timeZone]}`;
}

export function calculateOutletCapacity(services: readonly OutletService[]): {
  readonly totalServices: number;
  readonly totalActiveStaff: number;
  readonly totalRevenuePotentialIdr: number;
} {
  let totalActiveStaff = 0;
  let totalRevenuePotentialIdr = 0;
  for (const svc of services) {
    totalActiveStaff += svc.activeStaffCount;
    totalRevenuePotentialIdr += svc.priceIdr;
  }
  return {
    totalServices: services.length,
    totalActiveStaff,
    totalRevenuePotentialIdr,
  };
}
```

### Langkah 4 · Komponen presentasional dan shell di `src/components/service-card.tsx`, `src/app.tsx`, dan `src/styles.css`

`ServiceCard` adalah komponen presentasional murni yang me-render satu item semantik `<li>`, sedangkan `App` menghitung `summary` (derived state) langsung saat render dan meneruskan `service.serviceId` sebagai `key` stabil. Karena `exactOptionalPropertyTypes: true`, setiap properti opsional di `AppProps` mencantumkan `| undefined`.

```tsx
// File: src/components/service-card.tsx
import { formatRupiah, type OutletService } from '../domain/booking.ts';

export interface ServiceCardProps {
  readonly service: OutletService;
}

export function ServiceCard({ service }: ServiceCardProps) {
  return (
    <li className="service-card" data-service-id={service.serviceId}>
      <h2>{service.name}</h2>
      <p>Durasi: {service.durationMinutes} menit</p>
      <p>Tarif: {formatRupiah(service.priceIdr)}</p>
      <p>Staf aktif: {service.activeStaffCount} orang</p>
    </li>
  );
}
```

```tsx
// File: src/app.tsx
import { ServiceCard } from './components/service-card.tsx';
import {
  calculateOutletCapacity,
  formatRupiah,
  formatSlotTime,
  type IndonesiaTimeZone,
  type OutletService,
} from './domain/booking.ts';

export interface AppProps {
  readonly tenantDomain?: string | undefined;
  readonly timeZone?: IndonesiaTimeZone | undefined;
  readonly openedAtUtc?: string | undefined;
  readonly services?: readonly OutletService[] | undefined;
}

export const DEFAULT_SERVICES: readonly OutletService[] = [
  {
    serviceId: 'SVC-01',
    name: 'Potong Rambut & Cuci',
    durationMinutes: 45,
    priceIdr: 85_000,
    activeStaffCount: 3,
  },
  {
    serviceId: 'SVC-02',
    name: 'Perawatan Wajah Dasar',
    durationMinutes: 60,
    priceIdr: 175_000,
    activeStaffCount: 2,
  },
];

export function App({
  tenantDomain = 'salon-melati.antrerapi.test',
  timeZone = 'Asia/Jakarta',
  openedAtUtc = '2026-06-10T02:00:00Z',
  services = DEFAULT_SERVICES,
}: AppProps) {
  const summary = calculateOutletCapacity(services);

  return (
    <main className="console-shell">
      <header>
        <h1>AntreRapi Console · {tenantDomain}</h1>
        <p>Jadwal pembukaan: {formatSlotTime(openedAtUtc, timeZone)}</p>
        <p data-testid="capacity-summary">
          {summary.totalServices} layanan · {summary.totalActiveStaff} staf · Paket dasar{' '}
          {formatRupiah(summary.totalRevenuePotentialIdr)}
        </p>
      </header>
      <ul className="service-grid">
        {services.map((service) => (
          <ServiceCard key={service.serviceId} service={service} />
        ))}
      </ul>
    </main>
  );
}
```

```css
/* File: src/styles.css */
:root {
  color-scheme: light;
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  line-height: 1.5;
  color: #111827;
  background-color: #f8fafc;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 1.5rem;
}

.console-shell {
  max-width: 56rem;
  margin: 0 auto;
  display: grid;
  gap: 1rem;
}

.service-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: 1rem;
  padding: 0;
  list-style: none;
}

.service-card {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 0.75rem;
  padding: 1rem;
}
```

### Langkah 5 · Menguji kemurnian render di `test/app.test.tsx`

Karena Vitest dijalankan tanpa `globals: true`, kita mengimpor API Vitest dan memanggil `afterEach(() => cleanup())` secara eksplisit. Tanpa `cleanup()`, node DOM dari pengujian pertama akan tetap tertempel di `document.body` saat pengujian kedua berjalan, sehingga query seperti `getByRole('heading')` akan gagal dengan error elemen ganda. Suite ini memeriksa `isValidElement` pada JSX, me-render `<App />` di dalam `<StrictMode>`, serta menguji penolakan nominal float `1250.5` dan konversi zona waktu. Perhatikan pula pola regex `/10[.:]00 WITA/` dan `/Rp\s*175\.000/`: perbedaan versi ICU di Node.js dan sistem operasi dapat memakai titik atau titik dua pada jam Indonesia serta non-breaking space (`\u00a0`) setelah `Rp`, sehingga regex toleran memastikan test tetap deterministik di Windows, macOS, maupun container Linux CI.

```tsx
// File: test/app.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { isValidElement, StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { App, DEFAULT_SERVICES } from '../src/app.tsx';
import { formatRupiah, formatSlotTime } from '../src/domain/booking.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 01 React · Anatomi Vite 8 + React 19 + StrictMode', () => {
  it('merakit JSX menjadi ReactElement tree murni tanpa side effect', () => {
    const element = <App tenantDomain="klinik-sehat.antrerapi.test" />;
    expect(isValidElement(element)).toBe(true);
    expect(element.type).toBe(App);
    expect(element.props).toMatchObject({ tenantDomain: 'klinik-sehat.antrerapi.test' });
  });

  it('me-render konsol AntreRapi di dalam StrictMode dengan hasil deterministik', () => {
    render(
      <StrictMode>
        <App services={DEFAULT_SERVICES} timeZone="Asia/Makassar" openedAtUtc="2026-06-10T02:00:00Z" />
      </StrictMode>,
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('salon-melati.antrerapi.test');
    expect(screen.getByText(/10[.:]00 WITA/)).toBeTruthy();
    expect(screen.getByTestId('capacity-summary').textContent).toContain('2 layanan · 5 staf');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('menjaga integer IDR bebas floating-point dan zona waktu Indonesia', () => {
    expect(formatRupiah(175_000)).toMatch(/Rp\s*175\.000/);
    expect(() => formatRupiah(1250.5)).toThrow(RangeError);
    expect(formatSlotTime('2026-06-10T02:00:00Z', 'Asia/Jakarta')).toMatch(/09[.:]00 WIB/);
  });
});
```

### Menjalankan dan menguji

Masuk ke folder `kode/` modul 01, pasang dependensi, jalankan pengujian, lalu verifikasi keseluruhan modul dengan `uji.ps1`. Anda juga dapat menjalankan `pnpm run dev` untuk mengamati native ESM dan HMR di `http://localhost:5173` (tab Network DevTools), atau `pnpm run typecheck && pnpm run build` untuk memeriksa aset ber-hash di `dist/`.

```powershell
Set-Location .\01-react\bagian-1-fondasi-framework\01-anatomi-project-dan-mental-model-rendering\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` menjalankan tujuh lapis pemeriksaan berurutan:

1. Memastikan versi Node.js (`>= 26`) dan `pnpm` (`>= 10`) sesuai prasyarat toolchain.
2. Menjalankan `tsc --noEmit`, `vite build`, dan `vitest run` di direktori `kode/` (termasuk instalasi otomatis bila `node_modules/` belum ada).
3. Menjalankan `tsc --noEmit` dan `vitest run` di seluruh subfolder `solusi/latihan-1` hingga `solusi/latihan-4`.
4. Memeriksa keberadaan dan kesesuaian path header `File:` pada baris pertama seluruh berkas `.ts`, `.tsx`, `.css`, `.html`, `.js`, dan `.mjs`.
5. Memastikan tidak ada berkas yang mengandung byte UTF-8 BOM maupun byte NUL tersembunyi.
6. Memverifikasi kelengkapan berkas dokumentasi `README.md`, `pnpm-lock.yaml`, dan `vite.config.ts` di `kode/` serta keempat folder solusi.
7. Menyatakan kesiapan artefak build production **Vite 8** + **React 19.3**.

Keluaran akhir yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 01 React).
```

## Konvensi & best practice production

- **Wajibkan TypeScript `strict: true` bersama `noUncheckedIndexedAccess` dan `exactOptionalPropertyTypes`:** Kombinasi ini menangkap bug akses indeks `undefined` dan ambiguitas properti opsional sejak waktu kompilasi. Pasangkan pula `verbatimModuleSyntax` serta `erasableSyntaxOnly` agar kode kompatibel penuh dengan Oxc dan runtime Node.js modern.
- **Pertahankan `<StrictMode>` di `src/main.tsx`:** Jangan menghapusnya hanya karena log atau efek samping muncul dua kali saat dev. Perilaku itu adalah alarm dini pelanggaran **[Rules of React](../../../05-lampiran/glosarium.md#rules-of-react)**. Gunakan selalu `readonly` dan **[Immutability](../../../05-lampiran/glosarium.md#immutability)** pada tipe props serta array agar mutasi in-place ditolak compiler.
- **Pisahkan logika domain murni dari JSX:** Helper seperti `formatRupiah`, `formatSlotTime`, dan `calculateOutletCapacity` di `src/domain/booking.ts` dapat diuji cepat tanpa DOM serta mudah dipakai ulang lintas layar.
- **Hindari `React.FC` dan barrel file bertumpuk:** Deklarasikan parameter komponen dan interface props secara eksplisit. Hindari `src/components/index.ts` yang mengekspor ulang puluhan komponen sekaligus—lihat [Barrel file](../../../05-lampiran/glosarium.md#barrel-file)—karena rawan memicu **[Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency)**, memperlambat HMR Vite, dan mengganggu **[Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking)**.
- **Rangkai `tsc --noEmit` sebelum `vite build` di CI:** Karena Vite hanya men-transpile tipe memakai Oxc tanpa validasi penuh lintas file, pisahkan skrip `typecheck` lalu jalankan sebelum bundling agar artefak `dist/` dijamin bersih.
- **Tulis test berbasis perilaku pengguna:** Sesuai **[Testing Trophy](../../../05-lampiran/glosarium.md#testing-trophy)** dan **[Testing Library](../../../05-lampiran/glosarium.md#testing-library)**, cari elemen memakai peran ARIA (`getByRole`) dan teks nyata alih-alih selector class internal, dan bungkus render komponen dengan `<StrictMode>`.
- **Gunakan source map mode `hidden` saat rilis:** Lihat [Source map](../../../05-lampiran/glosarium.md#source-map)—jangan ekspos `.js.map` secara publik di CDN; unggah khusus ke alat pelacakan error agar stack trace tetap terbaca.

> [!IMPORTANT]
> **Di production:** `<StrictMode>` otomatis tidak menjalankan pemanggilan ganda pada hasil `vite build`, sehingga performa pengguna akhir tidak terpengaruh sama sekali. Mematikan `<StrictMode>` saat development hanya menyembunyikan bug mutasi yang kelak meledak tidak menentu ketika fitur concurrent seperti `useTransition` atau React Compiler diaktifkan.

## Kesalahan umum (anti-pattern)

### 1. Memutasi array prop atau variabel global di dalam render

Mengubah state di luar komponen atau mengurutkan array prop secara in-place membuat hasil UI bergantung pada jumlah pemanggilan render.

```tsx
// File: src/app.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
let renderCounter = 0;

function BrokenOutletBanner({ services }: { services: { name: string }[] }) {
  renderCounter += 1; // Mutasi global saat Render Phase!
  services.sort((a, b) => a.name.localeCompare(b.name)); // Mutasi in-place array prop!
  return <p>Render ke-{renderCounter} · Layanan utama: {services[0]?.name}</p>;
}
```

Akibatnya: di `<StrictMode>`, `renderCounter` melompat ganda (`2, 4, 6`) dan `.sort()` mengubah urutan array milik komponen induk secara diam-diam.

```tsx
// File: src/app.tsx (benar)
interface OutletBannerProps {
  readonly services: readonly { readonly name: string }[];
}

function PureOutletBanner({ services }: OutletBannerProps) {
  const sortedServices = [...services].sort((a, b) => a.name.localeCompare(b.name));
  return <p>Layanan utama: {sortedServices[0]?.name ?? 'Belum ada layanan'}</p>;
}
```

### 2. Efek samping DOM imperatif langsung saat Render Phase

Mengubah `document.title` atau memanggil `fetch` di baris atas fungsi komponen melanggar kontrak Render Phase.

```tsx
// File: src/app.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenTitleUpdater({ tenantDomain }: { tenantDomain: string }) {
  document.title = `AntreRapi · ${tenantDomain}`; // Efek samping sebelum Commit Phase!
  return <h1>{tenantDomain}</h1>;
}
```

Akibatnya: jika Fiber membatalkan pohon render karena ada pembaruan prioritas lebih tinggi, judul tab browser sudah terlanjur menampilkan domain yang salah dan tidak sinkron dengan isi halaman.

```tsx
// File: src/app.tsx (benar)
function OutletHeading({ tenantDomain }: { readonly tenantDomain: string }) {
  return <h1>AntreRapi Console · {tenantDomain}</h1>;
}
```

Taruh sinkronisasi sistem eksternal pada fase pasca-commit (`useEffect` di Modul 03) atau metadata dokumen resmi.

### 3. Memakai indeks array sebagai `key` pada daftar dinamis

```tsx
// File: src/app.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenServiceList({ services }: { readonly services: readonly { name: string }[] }) {
  return (
    <ul>
      {services.map((service, index) => (
        <li key={index}>{service.name}</li>
      ))}
    </ul>
  );
}
```

Akibatnya: ketika item difilter, diurutkan ulang, atau disisipkan di indeks `0`, React menganggap elemen lama di posisi `0` adalah item yang sama sehingga state lokal (seperti checkbox atau input catatan) menempel pada layanan yang salah.

```tsx
// File: src/app.tsx (benar)
function ServiceList({ services }: { readonly services: readonly { readonly serviceId: string; readonly name: string }[] }) {
  return (
    <ul>
      {services.map((service) => (
        <li key={service.serviceId}>{service.name}</li>
      ))}
    </ul>
  );
}
```

### 4. Menggunakan non-null assertion (`!`) pada elemen mounting root

```tsx
// File: src/main.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';

const rootEl = document.getElementById('root')!; // Membungkam compiler tanpa guard!
createRoot(rootEl).render(<App />);
```

Akibatnya: bila ID di `index.html` berubah menjadi `id="app"`, `tsc --noEmit` tetap lulus lalu aplikasi crash di browser dengan pesan error internal yang sulit dilacak.

```tsx
// File: src/main.tsx (benar)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';

const rootEl = document.getElementById('root');
if (rootEl === null) {
  throw new Error('Elemen #root tidak ditemukan pada index.html.');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

> [!WARNING]
> **Jebakan:** Vite tidak menjalankan `tsc` saat `pnpm run dev` maupun `pnpm run build`! Layar browser yang berjalan lancar tidak menjamin tipe TypeScript sudah valid. Selalu jalankan `pnpm run typecheck` secara terpisah sebelum commit dan jadikan gerbang wajib di CI.

## Di dunia nyata

- **Konsol operasional SaaS multi-tenant (`AntreRapi Console`):** Untuk platform yang melayani cabang lintas zona waktu—mulai dari `salon-melati.antrerapi.test` (WIB), cabang di Makassar (WITA), hingga `klinik-sehat.antrerapi.test` (WIT)—salah asumsi zona waktu atau pembulatan float langsung merusak jadwal dan laporan uang muka harian. Memisahkan helper murni (`formatRupiah`, `formatSlotTime`, `calculateOutletCapacity`) di luar JSX memungkinkan validasi cepat lewat unit test sebelum layar transaksi dibangun lebih kompleks.
- **Mencegah insiden angka ringkasan tidak sinkron:** Pada antarmuka imperatif, bug klasik di jam sibuk akhir pekan adalah angka total antrean di header berbeda dengan jumlah kartu di bawah. Dengan `UI = f(state)`, derived state langsung di render, dan `<StrictMode>` sejak hari pertama, kategori bug ini tersaring sebelum pernah mencapai pelanggan.
- **Modernisasi bertahap codebase warisan Create React App:** Banyak aplikasi internal perusahaan masih memakai `react-scripts` (Webpack), `ReactDOM.render`, dan `Class Component`. Tim umumnya memigrasikan build tool ke **Vite 8** terlebih dahulu untuk memangkas waktu CI, memperbarui root ke `createRoot`, lalu mengonversi komponen daun menjadi `Function Component` TypeScript strict seperti pada Latihan 4.
- **Kesiapan React Compiler & profiling:** Menegakkan immutability dan kemurnian render memudahkan aplikasi kelak dianalisis dengan **[React DevTools Profiler](../../../05-lampiran/glosarium.md#react-devtools-profiler)** serta langsung mendapat manfaat auto-memoization React Compiler tanpa refaktor besar.

## Latihan

Keempat latihan mandiri berikut memiliki implementasi referensi, `README.md`, dan suite **Vitest 5** di `solusi/latihan-1` hingga `solusi/latihan-4`. Kerjakan secara mandiri sebelum membuka solusi.

1. **[Dasar] Memperbaiki Komponen Tidak Murni di `<StrictMode>` (`solusi/latihan-1`)**: tulis ulang `PureQueueCounter` di `src/pure-queue-counter.tsx` tanpa memutasi variabel luar maupun array `items` agar jumlah pelanggan berstatus `waiting` dan penomoran `#1, #2, #3` akurat di dalam `<StrictMode>`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1` lulus dengan `waiting-count` bernilai `'Menunggu: 2'` dan daftar `'#1 · Siti Rahma'`, `'#2 · Budi Santoso'`, `'#3 · Adi Pratama'`.
2. **[Menengah] Inspeksi Pohon `ReactElement` (`solusi/latihan-2`)**: implementasikan `inspectElementTree(root)` pada `src/inspect-element-tree.ts` memakai `isValidElement` untuk mengubah pohon `ReactNode` menjadi `{ typeName, key, children }`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2` memverifikasi ekstraksi `'section'` (`key: 'root-sec'`), `'h1'` (`key: null`), dan `'CustomBadge'` (`key: 'badge-1'`) tanpa menyertakan string teks mentah.
3. **[Menengah] Header Tenant AntreRapi & Aturan Bisnis (`solusi/latihan-3`)**: bangun `OutletHeader` di `src/outlet-header.tsx` yang memvalidasi slug tenant (`BR-01`), menolak nominal float/negatif (`BR-02`), dan memformat jam UTC ke `WIB`, `WITA`, atau `WIT` (`BR-03`).
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3` meloloskan `'klinik-sehat.antrerapi.test'`, format `WIT`, label `'Rp 50.000'`, serta melempar `RangeError` untuk nominal `50.5`.
4. **[Tantangan] Migrasi Legacy `Class Component` + `ReactDOM.render` (`solusi/latihan-4`)**: migrasikan banner antrean warisan menjadi Function Component `ModernBookingBanner` dan helper `mountBookingBanner(container, props)` memakai `createRoot` + `<StrictMode>` di `src/modern-booking-banner.tsx`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4` membuktikan mounting ke DOM host memakai `createRoot` (tanpa `ReactDOM.render`), menampilkan `'Salon Melati'` serta `'3 antrean di depan Anda (estimasi 25 menit).'`, dan mendukung `root.unmount()` yang bersih.

## Ringkasan

- React menggantikan mutasi DOM imperatif dengan model deklaratif `UI = f(state)`, menyerahkan pembaruan DOM minimal ke engine rekonsiliasi.
- Stack track ini memadukan **Vite 8** (Rolldown + Oxc), **React 19.3** (`createRoot` + `<StrictMode>`), dan **TypeScript 7.0 strict** (`jsx: "react-jsx"`).
- JSX dikompilasi menjadi pemanggilan `jsx()` / `jsxs()` yang menghasilkan objek `ReactElement` ringan (`{ $$typeof, type, key, props }`), bukan string HTML atau node DOM.
- **Fiber reconciliation** memisahkan **Render Phase** (murni, dapat dijeda/diulang, double buffering `current` vs `workInProgress`) dari **Commit Phase** (sinkron, atomik).
- `<StrictMode>` memanggil fungsi render dua kali di dev dan test untuk menangkap ketidakmurnian sejak dini tanpa overhead di build production.
- Memisahkan helper domain murni (`formatRupiah`, `formatSlotTime`) ke luar JSX membuat aturan bisnis cepat diuji dan tetap deterministik.
- Pola warisan seperti `ReactDOM.render`, `Class Component`, `prop-types`, dan CRA dimigrasikan bertahap menuju `createRoot` dan `Function Component` terketik ketat.

## Referensi resmi

- [React Docs · Describing the UI & Keeping Components Pure](https://react.dev/learn/keeping-components-pure)
- [React Docs · Writing Markup with JSX](https://react.dev/learn/writing-markup-with-jsx)
- [React Docs · `createRoot`](https://react.dev/reference/react-dom/client/createRoot)
- [React Docs · `<StrictMode>`](https://react.dev/reference/react/StrictMode)
- [Vite Docs · Getting Started & Features (Vite 8)](https://vite.dev/guide/)
- [Vitest Docs · Getting Started](https://vitest.dev/guide/)
- [TypeScript Docs · TSConfig Reference](https://www.typescriptlang.org/tsconfig/)
- [MDN Web Docs · `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Struktur root proyek Vite 8 + React 19.3 + TypeScript 7.0 strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) dan mounting `createRoot` + `<StrictMode>` sudah terpasang rapi.
- [ ] Domain helper di `src/domain/` menegakkan format integer IDR bebas floating-point (`BR-02`) dan konversi UTC ke WIB/WITA/WIT (`BR-03`), serta seluruh komponen shell awal lulus `<StrictMode>` murni.

---

[Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [02 · Komponen, komposisi & control flow](../02-komponen-komposisi-dan-control-flow/README.md) →
