# Modul 27 · React 19 Compiler & Fine-Grained Optimization

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±5 jam
>
> **Prasyarat:** Memahami model rendering React (Modul 03 & 12) serta dasar memoization.

Modul ini membedah cara kerja [React Compiler](../../../05-lampiran/glosarium.md#react-compiler) pada ekosistem React 19.3 dan Vite 8 untuk mengotomatiskan [memoization](../../../05-lampiran/glosarium.md#memoization) berbutir halus saat build-time, beserta disiplin [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react) yang menjadi fondasinya. Di sepanjang modul, Anda akan mengaudit penyebab bailout compiler, membersihkan boilerplate `useMemo` dan `useCallback` tanpa merusak kontrak referensi pada konsol **AntreRapi**, serta merancang strategi optimasi berlapis untuk codebase operasional yang masih penuh pola legacy.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menjelaskan perbedaan model eksekusi manual memoization (`React.memo`, `useMemo`, `useCallback`) dengan auto-memoization build-time berbasis reactive scope pada [React Compiler](../../../05-lampiran/glosarium.md#react-compiler).
2. Membedakan komponen yang aman di-compile oleh React Compiler dari komponen yang mengalami bailout akibat pelanggaran [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react) seperti ketidakmurnian render, mutasi props atau state, akses `ref.current` di fase render, dan hook kondisional.
3. Membuat serta menguji utilitas audit statis untuk mendeteksi pola kode pemicu bailout dan menginventarisasi boilerplate `useMemo`/`useCallback` di codebase React pra-Compiler.
4. Mengonfigurasi strategi adopsi bertahap React Compiler menggunakan `compilationMode`, direktif `"use memo"` dan `"use no memo"`, serta verifikasi melalui `eslint-plugin-react-hooks` dan [React DevTools Profiler](../../../05-lampiran/glosarium.md#react-devtools-profiler).
5. Merancang optimasi performa berlapis pada fitur operasional **AntreRapi Console** dengan memadukan kemurnian render, stabilitas identitas referensi, state colocation, transisi concurrent, dan isolasi komputasi berat.
6. Men-debug regresi performa maupun bug tampilan tersembunyi akibat mutasi tidak disengaja, array dependency manual yang tidak lengkap, atau batas boundary memoization yang salah tempat.

## Konsep

### Masalah yang diselesaikan

Pada konsol operasional seperti **AntreRapi Console** — tempat resepsionis mengelola jadwal staf lintas cabang, slot layanan, antrean pelanggan, dan status check-in — masalah performa jarang berasal dari satu algoritma raksasa. Sebagian besar lag lahir dari ratusan re-render kecil yang tidak perlu saat satu interaksi terjadi. Ketika resepsionis `salon-melati.antrerapi.test` mengetik catatan pelanggan atau mengubah filter `CHECKIN`, daftar antrean, ringkasan omzet Rupiah, dan dropdown slot ikut di-render ulang hanya karena objek filter atau callback baru dibuat di parent.

Selama bertahun-tahun, tim React mengandalkan tiga primitif manual: `React.memo` untuk menahan re-render anak, `useMemo` untuk mempertahankan hasil komputasi dan [referential equality](../../../05-lampiran/glosarium.md#referential-equality), serta `useCallback` untuk menstabilkan fungsi handler. Pendekatan ini mekanis namun mahal dipelihara: developer terus menebak mana yang mahal, menulis dependency array, dan mewariskan memoization dari atas ke bawah. Begitu satu komponen di tengah pohon lupa membungkus objek literal atau callback, perlindungan `React.memo` di bawahnya langsung runtuh tanpa peringatan dari TypeScript maupun bundler.

Akibatnya, tim sering terjebak di dua ekstrem: over-memoization yang membungkus operasi ringan sekalipun (kode berisik dan sulit di-refactor), atau mengabaikan `exhaustive-deps` sehingga memicu bug stale closure seperti tarif layanan yang usang.

[React Compiler](../../../05-lampiran/glosarium.md#react-compiler) membalik beban tersebut ke analisis statis saat build-time. Compiler membaca AST komponen dan hook, memverifikasi kepatuhannya terhadap [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react), lalu menyuntikkan cache memoization berbutir halus otomatis. Anda cukup menulis kode deklaratif yang murni, sementara stabilitas referensi nilai dan JSX ditangani toolchain.

### Mental model: memoization manual vs reactive scope build-time

React Compiler jauh lebih halus daripada sekadar menyisipkan `useMemo`. Pada `React.memo`, batas caching ada di level komponen utuh: jika satu prop berubah (misalnya `selectedId`), seluruh isi komponen tetap dijalankan ulang kecuali dipecah manual. Compiler bekerja pada *reactive scopes* — blok kecil ekspresi dengan himpunan input reaktif yang sama — yang diikat ke memo cache (`c` dari `react/compiler-runtime`). Pada render berikutnya, React membandingkan dependensi slot cache dengan nilai terbaru lewat perbandingan referensi; jika sama, nilai dan JSX di dalamnya langsung di-reuse tanpa dievaluasi ulang.

Contoh berikut adalah ilustrasi komponen murni tanpa hook memoization (bukan file di `./kode/`):

```tsx
// Contoh konseptual (ilustrasi input developer, bukan file di kode/)
function PriceBadge({ amountRupiah, outletTz }: { amountRupiah: number; outletTz: string }) {
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);

  return (
    <span data-tz={outletTz}>
      {formatted}
    </span>
  );
}
```

Ketika compiler memproses fungsi di atas (contoh di bawah hanya ilustrasi konseptual keluaran transformasi compiler, bukan file yang ada di `./kode/`), compiler mengalokasikan array cache slot tetap menggunakan `c(n)`. Perhatikan bagaimana perhitungan string Rupiah (`formatted`) dan pembuatan elemen JSX dipisahkan ke dalam slot dependensi berbeda: jika `outletTz` berubah dari `Asia/Jakarta` ke `Asia/Makassar` tetapi `amountRupiah` tetap `150000`, `formatted` tidak perlu dihitung ulang.

```tsx
// Ilustrasi konseptual keluaran transformasi React Compiler (pseudo-output)
import { c as _c } from 'react/compiler-runtime';

function PriceBadge(t0) {
  const $ = _c(5);
  const { amountRupiah, outletTz } = t0;

  let formatted;
  if ($[0] !== amountRupiah) {
    formatted = new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amountRupiah);
    $[0] = amountRupiah;
    $[1] = formatted;
  } else {
    formatted = $[1];
  }

  let jsx;
  if ($[2] !== formatted || $[3] !== outletTz) {
    jsx = <span data-tz={outletTz}>{formatted}</span>;
    $[2] = formatted;
    $[3] = outletTz;
    $[4] = jsx;
  } else {
    jsx = $[4];
  }
  return jsx;
}
```

Keunggulan lain compiler adalah optimasi cabang kondisional. Berbeda dari `useMemo` manual yang dilarang berada di dalam `if` atau setelah early return, pemanggilan `_c(n)` selalu berada di top-level dengan ukuran slot tetap, sementara percabangan `if ($[0] !== ...)` hanyalah logika JavaScript biasa. Artinya compiler bisa men-cache ekspresi di cabang kondisional yang sebelumnya tidak mungkin di-memoize manual.

### Pipeline analisis internal React Compiler

Agar aman menyisipkan kode caching seperti di atas tanpa mengubah perilaku aplikasi, React Compiler harus memahami aliran data (data flow) dan kepemilikan mutasi (mutation ownership) jauh lebih dalam daripada transpiler JSX biasa. Compiler tidak melakukan regex atau substitusi sintaksis mentah. Ia menjalankan serangkaian fase analisis statis mirip compiler bahasa pemrograman modern:

```mermaid
flowchart LR
    A["AST Komponen / Hook"] --> B["HIR (High-level IR)"]
    B --> C["Analisis Tipe & Efek"]
    C --> D{"Validasi Rules of React?"}
    D -->|"Lolos"| E["Pengelompokan Reactive Scope"]
    E --> F["Codegen Memo Cache _c(n)"]
    D -->|"Melanggar"| G["Bailout (Skip Kompilasi)"]
```

Parser mengubah kode sumber menjadi AST, lalu menurunkannya ke High-level Intermediate Representation (HIR) agar alur kontrol (`if`, `switch`, loop, early return) mudah dianalisis seragam. Berikutnya, compiler menjalankan inferensi tipe ringan serta analisis alias dan mutasi untuk memisahkan alokasi lokal dari referensi eksternal (`props`, state, context).

Mutasi lokal pada array baru seperti `const draft = [...visible]; draft.sort(compare);` tetap aman karena `draft` belum bocor ke luar scope sehingga komponen tetap idempotent. Sebaliknya, mutasi yang menyentuh `props`, state, atau argumen eksternal merusak jaminan kemurnian. Ketika validasi Rules of React mendeteksi pelanggaran, compiler memilih **bailout**: melewati optimasi fungsi tersebut agar kebenaran runtime tetap terjaga.

### Rules of React dan empat penyebab bailout utama

Prinsip utama di balik compiler adalah kontrak dua arah: React memanggil komponen dan hook Anda sebagai [pure function](../../../05-lampiran/glosarium.md#pure-function), sehingga ia boleh melewati eksekusi ulang atau me-render ulang komponen berkali-kali (seperti pada mode StrictMode maupun [concurrent rendering](../../../05-lampiran/glosarium.md#concurrency)) tanpa efek samping yang mengejutkan. Apabila komponen melanggar kontrak tersebut, meng-cache hasilnya justru berisiko membekukan bug atau menyembunyikan perubahan data yang seharusnya tampil.

Secara praktis, dalam proyek harian React 19, ada empat kategori pelanggaran yang paling sering memicu bailout sekaligus menjadi fokus auditor pada modul ini:

1. **Ketidakmurnian render (`IMPURE_RENDER`):** Memanggil `Math.random()`, `Date.now()`, atau `crypto.randomUUID()` di badan komponen membuat hasil berbeda walau input sama. Pindahkan ke state, event handler, `useEffect`, atau turunkan dari timestamp UTC ISO-8601 deterministik.
2. **Mutasi props/state (`MUTATE_PROP_OR_STATE`):** Method mutatif `.push()`, `.pop()`, `.sort()`, `.reverse()`, dan `.splice()` pada array `props` atau state memicu bailout sekaligus merusak perbandingan `Object.is` saat [reconciliation](../../../05-lampiran/glosarium.md#reconciliation) di [Fiber](../../../05-lampiran/glosarium.md#fiber). Salin dulu dengan `[...items].sort(...)` atau gunakan `.toSorted()`.
3. **Akses `ref.current` saat render (`REF_DURING_RENDER`):** Karena compiler tidak melacak mutasi di balik `.current`, membaca atau menulisnya di fase render menimbulkan output bergantung state tersembunyi. Isolasi seluruh interaksi `ref.current` ke event handler atau `useEffect`.
4. **Hook kondisional (`CONDITIONAL_HOOK`):** Memanggil hook di dalam `if`, loop, atau sesudah early return merusak urutan slot hook pada node Fiber dan menyebabkan error runtime sekaligus bailout. Semua hook wajib berada di top-level.

Mari perhatikan bagaimana transformasi sederhana dari pola impure ke pola murni menjaga determinisme zona waktu dan angka Rupiah pada domain **AntreRapi**:

```typescript
// Contoh murni & deterministik: aman untuk React Compiler
export interface BookingSlot {
  readonly id: string;
  readonly startsAtUtc: string;
  readonly priceRupiah: number;
}

export function formatSlotRow(
  slot: BookingSlot,
  timeZone: 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura',
): { readonly id: string; readonly timeLabel: string; readonly priceLabel: string } {
  const timeLabel = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(slot.startsAtUtc));

  const priceLabel = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(slot.priceRupiah);

  return { id: slot.id, timeLabel, priceLabel };
}
```

Fungsi `formatSlotRow` di atas tidak pernah memanggil `Date.now()` atau memutasi objek `slot`. Selama `slot.startsAtUtc`, `slot.priceRupiah`, dan `timeZone` tidak berubah, keluarannya pasti identik di mesin resepsionis Jakarta (`Asia/Jakarta`), Makassar (`Asia/Makassar`), maupun Jayapura (`Asia/Jayapura`), termasuk saat dijalankan dalam suite pengujian otomatis dengan timezone lokal CI berbeda.

### Fine-grained optimization melampaui compiler

Ada kesalahpahaman umum saat tim pertama kali mendengar tentang React Compiler: mereka mengira semua masalah performa UI otomatis lenyap selamanya begitu compiler diaktifkan. Kenyataannya tidak sesederhana itu. React Compiler menghilangkan pekerjaan **re-evaluasi ekspresi dan alokasi referensi berlebih** di dalam siklus render React, tetapi compiler tidak bisa mengubah kompleksitas algoritmik maupun arsitektur pohon komponen yang kurang sehat.

Tabel berikut memetakan kapan Anda cukup mengandalkan React Compiler, kapan tetap perlu intervensi arsitektur, dan bagaimana alat bantunya saling melengkapi:

| Masalah performa di AntreRapi | Diselesaikan React Compiler? | Solusi utama yang tepat |
|---|---|---|
| Anak komponen ikut re-render karena callback/objek inline parent baru tiap render | Ya, otomatis via memo cache | Tulis kode biasa tanpa boilerplate `useCallback`/`useMemo` |
| Ekspresi turunan filter + sort 50 item antrean dijalankan ulang walau input sama | Ya, otomatis via reactive scope | Pastikan salinan non-mutatif `[...visible].sort(...)` |
| State ketikan pencarian di root dashboard membuat 20 widget lain ikut di-check | Sebagian (menghemat kerja, bukan akar) | Pindahkan state lebih dekat ke komponen yang butuh (*state colocation*) |
| List jadwal berisi 3.000 baris slot lintas bulan di-render sekaligus ke DOM | Tidak | Gunakan [virtualization](../../../05-lampiran/glosarium.md#virtualization) agar hanya item di viewport yang masuk DOM |
| Parsing JSON jadwal besar atau ekspor CSV memblokir main thread saat interaksi | Tidak | Pindahkan ke Web Worker atau hitung bertahap di sisi server |
| Filter tabel berat membuat ketikan input terasa patah-patah saat mengetik cepat | Tidak sepenuhnya | Bungkus pembaruan filter non-mendesak dengan `useTransition` atau `useDeferredValue` |
| Library pihak ketiga memutasi objek internal atau mengembalikan nilai non-referensial | Tidak (berisiko bailout/stale UI) | Bungkus dalam adapter murni atau beri `"use no memo"` sementara |

Poin lain yang krusial dalam level lanjut adalah memahami **kapan `useMemo` atau `useCallback` manual masih relevan meski React Compiler aktif**. Pada React 19 dengan compiler aktif, kasus tersisa biasanya sangat sempit: misalnya ketika Anda benar-benar membutuhkan jaminan identitas referensi lintas compiler opt-out, atau saat mengirim nilai ke array dependency `useEffect` yang memicu efek jaringan sensitif dan Anda ingin menandai kontrak dependensi itu secara eksplisit selama masa transisi. Bahkan di kasus `useEffect`, dokumentasi resmi React menekankan bahwa compiler menghormati memoization manual sebagai petunjuk melalui pemeriksaan `preserve-manual-memoization` — namun jika compiler tidak dapat membuktikan kecocokan dependency manual Anda, ia justru bisa melakukan bailout untuk menghindari mengubah perilaku aplikasi secara diam-diam.

### Integrasi dengan Vite 8, Rolldown, dan mode kompilasi

Pada arsitektur [Vite](../../../05-lampiran/glosarium.md#vite) 8 yang mengandalkan [Rolldown](../../../05-lampiran/glosarium.md#rolldown) dan [Oxc](../../../05-lampiran/glosarium.md#oxc) berbasis Rust, proses bundling dan transpilation default berlangsung sangat cepat. Namun perlu dipahami secara akurat bahwa React Compiler (`babel-plugin-react-compiler`) pada tahap integrasi Babel berjalan di atas pipeline transformasi AST JavaScript/TypeScript. Mengaktifkan plugin compiler di seluruh file proyek tanpa strategi bisa menambah waktu build atau waktu transformasi HMR bila digabungkan secara naif dengan plugin lain. Oleh karena itu, pada proyek produksi modern, penempatan dan cakupan compiler dirancang hati-hati: plugin dijalankan lewat `@vitejs/plugin-react` (opsi `babel.plugins`) atau dikombinasikan dengan filter path/direktori agar hanya memproses file komponen dan hook aplikasi, bukan vendor code di `node_modules`.

> **Catatan proyek referensi:** Pada `kode/vite.config.ts` modul ini, plugin `@vitejs/plugin-react` digunakan dalam konfigurasi minimalis tanpa mengaktifkan `babel-plugin-react-compiler` agar fokus latihan langsung pada audit statis Rules of React dan penulisan komponen murni yang siap di-compile. Pada aplikasi produksi seperti **AntreRapi Console**, Anda menambahkan `babel-plugin-react-compiler` ke konfigurasi build setelah audit kesiapan lulus.

React Compiler menyediakan tiga opsi konfigurasi penting untuk mengatur risiko adopsi:

1. **`compilationMode`:** Menentukan fungsi mana yang ditargetkan compiler. Nilai default `'infer'` otomatis mendeteksi komponen PascalCase dan custom hook berawalan `use`. Untuk proyek besar yang baru mulai bermigrasi, nilai `'annotation'` hanya meng-compile fungsi yang secara eksplisit memiliki direktif `"use memo"` di baris pertama badannya, sehingga risiko regresi langsung terkunci pada modul pilot.
2. **Direktif `"use memo"` dan `"use no memo"`:** Berfungsi sebagai mekanisme opt-in dan escape hatch di level fungsi tunggal. Jika satu komponen legacy kalender drag-and-drop belum sempat dibersihkan dari mutasi internal library eksternal, Anda dapat menempatkan `"use no memo";` sementara di baris pertama fungsi tersebut agar fitur lain di file yang sama tetap mendapat manfaat compiler tanpa menunggu refactor besar selesai.
3. **`panicThreshold` dan `target`:** Di lingkungan development atau pengujian CI, `panicThreshold` memungkinkan Anda memutuskan apakah pelanggaran Rules of React hanya dilewati diam-diam (bailout) atau menghentikan build agar cepat terlihat. Sementara `target` memungkinkan compiler menargetkan runtime React 19 secara native (`react/compiler-runtime`) atau versi lebih lama (React 17/18) dengan paket shim `react-compiler-runtime`.

```mermaid
flowchart TB
    A["Baseline: ESLint react-hooks v19"] --> B["Audit Modul Target (bersihkan bailout)"]
    B --> C["Tahap Pilot: compilationMode 'annotation'"]
    C --> D["Pasang 'use memo' & ukur Profiler"]
    D --> E["Tahap Luas: compilationMode 'infer'"]
    E --> F["Isolasi sisa legacy dgn 'use no memo'"]
    F --> G["Hapus boilerplate useMemo/useCallback bertahap"]
```

Diagram alur di atas menggambarkan urutan migrasi yang aman di dunia nyata: jangan pernah membalik urutan dengan menghapus semua `useMemo` terlebih dahulu sebelum compiler aktif dan terukur di [React DevTools Profiler](../../../05-lampiran/glosarium.md#react-devtools-profiler).

### Legacy Bridge Note

Hampir setiap codebase React enterprise yang berusia lebih dari tiga tahun memiliki pola warisan khas pra-Compiler: ratusan panggilan `useMemo` dan `useCallback` yang ditulis secara defensif di mana-mana, komentar `// eslint-disable-next-line react-hooks/exhaustive-deps` yang menumpuk, komponen class dengan `shouldComponentUpdate`, serta helper manipulasi tanggal manual (atau `moment.js`) yang memutasi objek tanggal di dalam badan render (`date.add(1, 'day')`).

Pada codebase legacy yang menggunakan `moment.js`, ingat bahwa objek `Moment` bersifat **mutable**: `start.add(30, 'minutes')` langsung mengubah `start` milik props dan berbahaya bagi compiler. Ganti dengan timestamp UTC ISO-8601 yang di-format via `Intl.DateTimeFormat`. Jangan melakukan refactor massal dalam satu PR; aktifkan `eslint-plugin-react-hooks` sebagai warning pada file lama dan error pada file baru, petakan direktori dengan densitas `useMemo`/`useCallback` tertinggi, lalu bersihkan bertahap sambil memantau [React DevTools Profiler](../../../05-lampiran/glosarium.md#react-devtools-profiler).

## Praktik

Pada bagian praktik ini, kita membedah proyek referensi **AntreRapi Modul 27** di folder `./kode/`. Aplikasi mini ini memperlihatkan dua sisi inti kesiapan React 19 Compiler: sebuah auditor statis Rules of React untuk menangkap empat penyebab bailout utama, serta komponen `QueueSummary` yang ditulis bersih sebagai JavaScript deklaratif tanpa boilerplate `useMemo` maupun `useCallback`.

### Langkah 1 · Memahami konfigurasi proyek dan toolchain

Proyek ini berjalan pada baseline React 19.3.1, Vite 8.4.2, TypeScript 7.0.2 strict, dan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5.1.2 dengan lingkungan `jsdom`. Pastikan tidak ada `useMemo` atau `useCallback` di komponen yang tidak memerlukannya, serta perhatikan bagaimana opsi TypeScript ketat (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) ikut memperkuat keamanan imutabilitas sejak tahap pengecekan tipe.

Berikut isi `kode/package.json`:

```json
{
  "name": "antrerapi-m27-react-compiler",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview --host 127.0.0.1 --port 4173 --strictPort",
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
    "@testing-library/user-event": "14.6.15",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "jsdom": "31.3.0",
    "typescript": "7.0.2",
    "vite": "8.4.2",
    "vitest": "5.1.2"
  }
}
```

Konfigurasi TypeScript di `kode/tsconfig.json`:

```json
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

Konfigurasi Vite dan Vitest terpadu di `kode/vite.config.ts` memakai `@vitejs/plugin-react` dan runner `jsdom` untuk pengujian DOM komponen:

```typescript
// File: vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

Titik masuk HTML minimal berada di `kode/index.html`:

```html
<!-- File: index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AntreRapi — React 19 Compiler & Fine-Grained Optimization</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

### Langkah 2 · Membangun auditor statis Rules of React

Sebelum mengaktifkan compiler pada ratusan file, tim membutuhkan sinyal cepat untuk mendeteksi komponen yang melanggar Rules of React. Di `kode/src/compiler/rules-of-react-audit.ts`, kita mendefinisikan union type ketat untuk empat kode temuan (`IMPURE_RENDER`, `MUTATE_PROP_OR_STATE`, `REF_DURING_RENDER`, `CONDITIONAL_HOOK`) dan fungsi `auditReactCompilerReadiness` yang mengembalikan flag `compilable` beserta daftar temuannya.

```typescript
// File: src/compiler/rules-of-react-audit.ts
export interface BailoutFinding {
  readonly rule: 'IMPURE_RENDER' | 'MUTATE_PROP_OR_STATE' | 'REF_DURING_RENDER' | 'CONDITIONAL_HOOK';
  readonly message: string;
}

export interface CompilerAuditResult {
  readonly compilable: boolean;
  readonly findings: readonly BailoutFinding[];
}

export function auditReactCompilerReadiness(source: string): CompilerAuditResult {
  const findings: BailoutFinding[] = [];

  if (/\b(?:Math\.random|Date\.now)\s*\(/.test(source)) {
    findings.push({
      rule: 'IMPURE_RENDER',
      message: 'Hindari Math.random() atau Date.now() langsung di tubuh render; pindahkan ke event/effect.',
    });
  }

  if (/\bprops\.[a-zA-Z0-9_]+\.(?:push|sort|reverse|splice)\s*\(/.test(source)) {
    findings.push({
      rule: 'MUTATE_PROP_OR_STATE',
      message: 'Mutasi langsung pada array props memicu bailout React Compiler; salin dulu dengan [...arr].',
    });
  }

  if (/return\s+[\s\S]*\bref\.current\b|\b[a-zA-Z0-9_]+Ref\.current\b/.test(source) && !/useEffect|useCallback|function handle/.test(source)) {
    findings.push({
      rule: 'REF_DURING_RENDER',
      message: 'Membaca atau menulis ref.current saat render melanggar Rules of React.',
    });
  }

  if (/if\s*\([^)]+\)\s*\{[^}]*\buse(?:State|Effect|Memo|Callback|Ref)\s*\(/.test(source)) {
    findings.push({
      rule: 'CONDITIONAL_HOOK',
      message: 'Hook tidak boleh dipanggil di dalam blok kondisional if.',
    });
  }

  return {
    compilable: findings.length === 0,
    findings,
  };
}
```

Perlu dicatat trade-off rancangan ini: auditor berbasis regular expression di atas sengaja dibuat ringkas sebagai alat ajar dan pre-screening cepat di pipeline ringan tanpa beban parser penuh. Di lingkungan production, auditor ini tidak menggantikan parser AST resmi milik `eslint-plugin-react-hooks` maupun compiler itu sendiri, karena regex bisa menghasilkan *false negative* (misalnya mutasi prop lewat variabel alias `const list = props.items; list.sort();`) maupun *false positive* (misalnya pola teks di dalam komentar atau string literal, atau keberadaan `useEffect` di fungsi lain dalam file yang sama). Kita akan memperdalam batas ini di bagian anti-pattern dan best practice.

### Langkah 3 · Menulis komponen `QueueSummary` yang murni dan bebas boilerplate

Sekarang perhatikan bagaimana komponen daftar antrean AntreRapi ditulis di `kode/src/components/queue-summary.tsx`. Tidak ada satu pun `useMemo`, `useCallback`, atau `React.memo` di dalam file ini.

```tsx
// File: src/components/queue-summary.tsx
export interface QueueItem {
  readonly id: string;
  readonly patientName: string;
  readonly status: 'MENUNGGU' | 'CHECKIN' | 'SELESAI';
}

export function QueueSummary({
  items,
  selectedStatus,
  onSelectItem,
}: {
  items: readonly QueueItem[];
  selectedStatus: QueueItem['status'] | 'SEMUA';
  onSelectItem: (id: string) => void;
}) {
  const visible =
    selectedStatus === 'SEMUA'
      ? items
      : items.filter((item) => item.status === selectedStatus);

  const sorted = [...visible].sort((a, b) => a.patientName.localeCompare(b.patientName, 'id-ID'));

  return (
    <ul data-testid="queue-list">
      {sorted.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={() => onSelectItem(item.id)}>
            {item.patientName} ({item.status})
          </button>
        </li>
      ))}
    </ul>
  );
}
```

Ada tiga detail penting yang membuat komponen ini ramah compiler sekaligus aman bagi TypeScript 7 strict:

1. **Kontrak `readonly`:** Properti `items` bertipe `readonly QueueItem[]` dan seluruh field interface `QueueItem` ditandai `readonly`. TypeScript langsung menolak panggilan `items.sort()` atau `items.push()` sebelum auditor runtime maupun compiler sempat berjalan.
2. **Salinan array sebelum pengurutan:** Baris `const sorted = [...visible].sort(...)` membuat array lokal baru yang sepenuhnya terisolasi dari `props.items`. Pengurutan menggunakan `localeCompare(..., 'id-ID')` agar konsisten dengan aturan penyortiran nama Indonesia.
3. **Callback inline sederhana:** `onClick={() => onSelectItem(item.id)}` dapat di-cache otomatis oleh compiler di dalam scope elemen list yang bersangkutan sehingga kode tetap ringkas dan idiomatis.

### Langkah 4 · Merangkai UI inspektor kesiapan compiler di `App`

Komponen root `kode/src/app.tsx` menghubungkan auditor `auditReactCompilerReadiness` dengan dua contoh potongan kode (bersih vs impure) serta menampilkan `QueueSummary` agar developer bisa melihat status compile dan interaksi daftar antrean secara langsung.

```tsx
// File: src/app.tsx
import { useState } from 'react';
import { auditReactCompilerReadiness } from './compiler/rules-of-react-audit.ts';
import { QueueSummary, type QueueItem } from './components/queue-summary.tsx';

const SAMPLE_ITEMS: readonly QueueItem[] = [
  { id: 'B-1', patientName: 'Siti Rahma', status: 'MENUNGGU' },
  { id: 'B-2', patientName: 'Budi Santoso', status: 'CHECKIN' },
];

const CLEAN_SNIPPET = `function PureCard({ items }: { items: readonly string[] }) {
  const sorted = [...items].sort();
  return <div>{sorted.length}</div>;
}`;

const IMPURE_SNIPPET = `function DirtyCard(props: { items: string[] }) {
  props.items.sort();
  const id = Math.random();
  return <div>{id}</div>;
}`;

export function App() {
  const [inspectImpure, setInspectImpure] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<string>('');

  const audit = auditReactCompilerReadiness(inspectImpure ? IMPURE_SNIPPET : CLEAN_SNIPPET);

  return (
    <main className="shell">
      <section className="panel">
        <h1>React 19 Compiler &amp; Fine-Grained Optimization</h1>
        <button type="button" onClick={() => setInspectImpure((v) => !v)}>
          {inspectImpure ? 'Audit Kode Bersih' : 'Audit Kode Impure'}
        </button>
        <p data-testid="compiler-status">
          Status Compiler: {audit.compilable ? 'SIAP AUTO-MEMOIZE' : `BAILOUT (${audit.findings.length} temuan)`}
        </p>
      </section>

      <section className="panel">
        <h2>Komponen Tanpa Boilerplate useMemo/useCallback</h2>
        <QueueSummary items={SAMPLE_ITEMS} selectedStatus="SEMUA" onSelectItem={setSelectedId} />
        {selectedId && <p data-testid="selected-item">Dipilih: {selectedId}</p>}
      </section>
    </main>
  );
}
```

Perhatikan pula bahwa `SAMPLE_ITEMS` dideklarasikan di luar fungsi `App` sebagai konstanta module-level bertipe `readonly`, bukan array literal baru di dalam render. Meskipun React Compiler nantinya tetap mampu men-cache array statis di dalam badan komponen, menaruh data fixture statis di luar komponen tetap merupakan praktik bersih dan zero-allocation.

### Langkah 5 · Entry point StrictMode dan styling dasar

Pada `kode/src/main.tsx`, aplikasi dibungkus `<StrictMode>`. Ini sangat relevan untuk topik compiler: `StrictMode` sengaja me-render ulang fungsi komponen dua kali di development untuk langsung menyingkap ketidakmurnian render seperti `Math.random()`, mutasi `props`, atau efek samping liar sebelum kode sampai ke production.

```tsx
// File: src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

Dan stylesheet ringan pada `kode/src/styles.css`:

```css
/* File: src/styles.css */
:root {
  color-scheme: light;
  font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
  background: #f8fafc;
  color: #0f172a;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
}

.shell {
  max-width: 920px;
  margin: 0 auto;
  padding: 2rem 1.25rem;
}

.panel {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.25rem;
  margin-bottom: 1rem;
}

button {
  border: 1px solid #0284c7;
  background: #0284c7;
  color: #ffffff;
  padding: 0.45rem 0.85rem;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  margin-right: 0.5rem;
}
```

### Langkah 6 · Menguji auditor dan komponen dengan Vitest & Testing Library

Pengujian pada `kode/test/compiler-opt.test.tsx` memverifikasi dua skenario inti: pertama, keempat aturan bailout terdeteksi tepat ketika kode mengandung semua pelanggaran sekaligus; kedua, komponen `App` menampilkan status `SIAP AUTO-MEMOIZE` untuk kode bersih, berubah ke `BAILOUT` ketika tombol inspeksi kode impure ditekan, dan `QueueSummary` tetap interaktif tanpa satu pun `useMemo`/`useCallback` manual.

```tsx
// File: test/compiler-opt.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { auditReactCompilerReadiness } from '../src/compiler/rules-of-react-audit.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 27 — React 19 Compiler & Rules of React Audit', () => {
  it('mendeteksi mutasi prop, Math.random, ref.current saat render, dan conditional hook', () => {
    const dirty = `
      function Bad(props) {
        props.items.push('x');
        const n = Math.random();
        const r = myRef.current;
        if (n > 0) { useState(0); }
        return r;
      }
    `;
    const res = auditReactCompilerReadiness(dirty);
    expect(res.compilable).toBe(false);
    expect(res.findings.map((f) => f.rule)).toEqual([
      'IMPURE_RENDER',
      'MUTATE_PROP_OR_STATE',
      'REF_DURING_RENDER',
      'CONDITIONAL_HOOK',
    ]);
  });

  it('meloloskan komponen murni dan merender QueueSummary tanpa useMemo manual', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId('compiler-status').textContent).toContain('SIAP AUTO-MEMOIZE');
    await user.click(screen.getByRole('button', { name: /audit kode impure/i }));
    expect(screen.getByTestId('compiler-status').textContent).toContain('BAILOUT');

    await user.click(screen.getByRole('button', { name: /Budi Santoso/i }));
    expect(screen.getByTestId('selected-item').textContent).toBe('Dipilih: B-2');
  });
});
```

### Menjalankan dan menguji

Masuk ke folder `kode/`, pasang dependensi, jalankan unit test, lalu jalankan skrip verifikasi menyeluruh `uji.ps1` yang memeriksa versi Node.js/pnpm, typecheck, build Vite 8, suite test `kode/` serta keempat `solusi/latihan-1..4/`, kelengkapan header `File:`, dan ketiadaan BOM/byte NUL:

```powershell
cd 01-react/bagian-6-integrasi-dan-topik-khusus/27-react-19-compiler-dan-fine-grained-optimization/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 27 React · React 19 Compiler & Fine-Grained Optimization ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
...
dist/index.html                   0.47 kB │ gzip:  0.32 kB
dist/assets/index-BRMb6b3m.css    0.51 kB │ gzip:  0.31 kB
dist/assets/index-D-XS-3fv.js   221.38 kB │ gzip: 69.60 kB
✓ built in 114ms
...
 ✓ test/compiler-opt.test.tsx (2 tests) 163ms
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
...
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Rules of React audit & komponen bebas useMemo boilerplate terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 27 React).
```

Anda juga dapat menjalankan `pnpm run dev` untuk membuka UI inspektor kesiapan compiler di browser lokal, menekan tombol **Audit Kode Impure**, dan mengamati perubahan status dari `SIAP AUTO-MEMOIZE` ke `BAILOUT (2 temuan)`.

## Konvensi & best practice production

Menjadikan React Compiler sebagai bagian dari arsitektur production bukan sekadar menambahkan satu baris plugin lalu berharap semua beres. Tim engineering profesional memperlakukan compiler seperti type checker atau linter keamanan: ada pagar otomatis di CI, metrik observabilitas sebelum-dan-sesudah, serta aturan penulisan komponen yang konsisten di seluruh repositori.

> [!IMPORTANT]
> **Di production:** Aktifkan plugin ESLint `eslint-plugin-react-hooks` versi React 19 / Compiler di CI agar pelanggaran Rules of React tertangkap sebagai error sebelum kode masuk ke `main`. Tanpa gerbang CI ini, satu PR tergesa-gesa yang menyisipkan mutasi prop atau pembacaan `ref.current` di fase render akan diam-diam memicu bailout compiler, menurunkan performa fitur vital, dan jarang ketahuan sampai pengguna mengeluhkan UI lambat.

Berikut kumpulan konvensi yang direkomendasikan saat mengelola proyek React 19 + TypeScript 7 strict:

- **Gunakan `readonly` di seluruh kontrak props dan state domain.** Pada TypeScript 7 dengan `strict: true`, memberi penanda `readonly` pada properti objek dan `readonly T[]` pada array (seperti `QueueItem` dan `SAMPLE_ITEMS` di proyek referensi) mencegah kelas bug mutasi terbesar langsung di editor sebelum ESLint maupun React Compiler dijalankan.
- **Mulai adopsi dari mode bertahap, bukan sekaligus.** Pada codebase baru, `compilationMode: 'infer'` sejak hari pertama adalah pilihan terbaik. Pada codebase legacy dengan ratusan komponen, mulai dengan mengaktifkan `eslint-plugin-react-hooks` sebagai linter mandiri terlebih dahulu, lalu jalankan compiler dengan `compilationMode: 'annotation'` pada 2–3 fitur pilot. Gunakan direktif `"use no memo"` hanya sebagai solusi transisi sementara yang wajib disertai tiket hutang teknis dan tautan alasan mengapa komponen tersebut di-skip.
- **Ukur dengan bukti, bukan firasat.** Sebelum membersihkan `useMemo` atau `useCallback` lama, rekam baseline Interaction to Next Paint (INP) dan flamegraph commit di [React DevTools Profiler](../../../05-lampiran/glosarium.md#react-devtools-profiler) untuk skenario padat interaksi (misalnya check-in cepat 10 pelanggan berturut-turut). Di DevTools terbaru, komponen yang berhasil dioptimalkan compiler menampilkan badge **Memo ✨** sehingga Anda mudah membedakannya dari yang bailout.
- **Pelihara pemisahan murni antara render dan waktu eksekusi.** Seluruh timestamp domain wajib disimpan sebagai string UTC ISO-8601 dan di-format deterministik ke zona waktu outlet (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) lewat `Intl.DateTimeFormat`. Harga layanan dan uang muka (DP) wajib berupa integer Rupiah yang di-format dengan `Intl.NumberFormat('id-ID', ...)`.
- **Perhatikan kompatibilitas library pihak ketiga.** Beberapa library tabel atau grafik lama mengembalikan instance objek yang dimutasi di tempat (`table.getRowModel()` yang referensinya tetap sama meski isinya berubah). Apabila React Compiler me-memoize pemanggilan method tersebut karena menganggap referensinya tidak berubah, UI akan tampak "beku". Isolasi pemanggilan library semacam itu dengan `"use no memo"` atau bungkus ke dalam adapter yang menghasilkan snapshot array/objek immutable baru.
- **Tetap terapkan arsitektur performa makro.** Compiler sangat efektif menghilangkan re-render lokal berlebih, tetapi jangan abaikan state colocation, pembagian chunk route (`React.lazy`), [virtualization](../../../05-lampiran/glosarium.md#virtualization) untuk tabel ribuan baris, serta `useTransition` untuk transisi filter berat.
- **Periksa efek samping build di Vite 8.** Karena transformasi compiler masih berbasis AST Babel sementara bundler utama Vite 8 menggunakan [Rolldown](../../../05-lampiran/glosarium.md#rolldown)/[Oxc](../../../05-lampiran/glosarium.md#oxc), pantau durasi build CI dan waktu HMR dev server. Batasi plugin compiler agar hanya memproses direktori `src/` aplikasi Anda dan hindari transformasi ulang file test murni atau utilitas non-React.

## Kesalahan umum (anti-pattern)

Berikut empat kesalahan nyata yang paling sering menghambat adopsi React Compiler dan menurunkan kualitas performa maupun kebenaran aplikasi di production.

### 1. Memutasi array `props` langsung dengan `.sort()`, `.push()`, atau `.splice()`

Pengembang sering lupa bahwa method bawaan JavaScript seperti `.sort()` dan `.reverse()` memutasi array secara *in-place* sekaligus mengembalikan referensi yang sama.

```tsx
// File: src/components/queue-summary.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
export function QueueSummaryBad(props: { items: { id: string; patientName: string }[] }) {
  const sorted = props.items.sort((a, b) => a.patientName.localeCompare(b.patientName, 'id-ID'));
  return (
    <ul>
      {sorted.map((item) => (
        <li key={item.id}>{item.patientName}</li>
      ))}
    </ul>
  );
}
```

Akibatnya: array milik parent termutasi diam-diam. React Compiler langsung melakukan bailout sehingga fitur kehilangan auto-memoization, sementara komponen saudara lain yang menerima referensi array sama ikut menampilkan urutan yang tidak terduga atau gagal ter-update saat parent membandingkan referensi dengan `Object.is`.

```tsx
// File: src/components/queue-summary.tsx (benar)
export function QueueSummaryGood({
  items,
}: {
  items: readonly { readonly id: string; readonly patientName: string }[];
}) {
  const sorted = [...items].sort((a, b) => a.patientName.localeCompare(b.patientName, 'id-ID'));
  return (
    <ul>
      {sorted.map((item) => (
        <li key={item.id}>{item.patientName}</li>
      ))}
    </ul>
  );
}
```

> [!WARNING]
> **Jebakan:** Menyalin `props.items.sort()` tanpa `[...props.items]` langsung memutasi array milik parent, yang bukan hanya memicu bailout React Compiler tetapi juga menimbulkan bug tampilan tersembunyi. Bahkan lebih berbahaya lagi bila array tersebut berasal dari cache TanStack Query atau store Zustand: satu mutasi in-place bisa mengotori seluruh halaman yang membaca data yang sama selama sesi berlangsung.

### 2. Memanggil `Date.now()` atau `Math.random()` langsung di tubuh render

Pola ini sering muncul ketika developer ingin membuat label "diperbarui baru saja", menghitung sisa menit menuju slot booking, atau membangkitkan `key` sementara untuk list.

```tsx
// File: src/components/ticket-card.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
export function TicketCardBad({ label }: { label: string }) {
  const tempKey = Math.random().toString(36).slice(2);
  const renderedAt = Date.now();
  return (
    <article key={tempKey}>
      <h3>{label}</h3>
      <span>Dicek pada {renderedAt}</span>
    </article>
  );
}
```

Akibatnya: komponen melanggar kontrak idempotensi Rules of React. Pada React tanpa compiler, `key` acak memaksa unmount/remount DOM di setiap render (menghilangkan fokus keyboard dan me-reset state internal). Dengan React Compiler, pemanggilan impure memicu bailout atau membekukan timestamp yang tidak akurat.

```tsx
// File: src/components/ticket-card.tsx (benar)
export function TicketCardGood({
  ticketId,
  label,
  checkedAtUtc,
  timeZone,
}: {
  ticketId: string;
  label: string;
  checkedAtUtc: string;
  timeZone: 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';
}) {
  const formattedTime = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(checkedAtUtc));

  return (
    <article data-ticket-id={ticketId}>
      <h3>{label}</h3>
      <span>Dicek pada {formattedTime}</span>
    </article>
  );
}
```

### 3. Membaca atau menaikkan `ref.current` selama fase render

Sebagian developer menulis penghitung jumlah render atau menyimpan nilai `previousProps` dengan mengubah `ref.current` langsung di badan komponen.

```tsx
// File: src/components/render-badge.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
import { useRef } from 'react';

export function RenderBadgeBad({ status }: { status: string }) {
  const renderCountRef = useRef(0);
  renderCountRef.current += 1;
  return <span>{status} (render ke-{renderCountRef.current})</span>;
}
```

Akibatnya: nilai yang tampil bergantung pada berapa kali React memutuskan memanggil fungsi komponen di belakang layar (misalnya dua kali pada `StrictMode` atau diulang saat transisi concurrent dibatalkan). Mutasi tersebut merupakan efek samping selama render yang memicu bailout React Compiler dan menghasilkan angka yang tidak konsisten antara development dan production.

```tsx
// File: src/components/render-badge.tsx (benar)
import { useEffect, useRef } from 'react';

export function RenderBadgeGood({ status }: { status: string }) {
  const commitCountRef = useRef(0);

  useEffect(() => {
    commitCountRef.current += 1;
  });

  return <span>{status}</span>;
}
```

Bila memang perlu mencatat metrik render atau memicu fokus DOM, lakukan mutasi `ref.current` di dalam `useEffect` (fase commit) atau di dalam event handler pengguna.

### 4. Mengandalkan `useMemo` manual yang dependency-nya bohong atau menghapus semua memoization secara membabi buta

Dalam migrasi legacy, ada dua kutub ekstrem yang sama-sama merusak: tetap mempertahankan `useMemo` dengan komentar penonaktifan `exhaustive-deps` yang menyembunyikan dependency penting, atau langsung menghapus seluruh `useMemo`/`useCallback` di repositori pada hari pertama sebelum compiler benar-benar aktif dan diverifikasi.

```tsx
// File: src/components/revenue-total.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
import { useMemo } from 'react';

export function RevenueTotalBad({
  prices,
  discountRupiah,
}: {
  prices: readonly number[];
  discountRupiah: number;
}) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const net = useMemo(() => prices.reduce((sum, p) => sum + p, 0) - discountRupiah, [prices]);
  return <strong>{net}</strong>;
}
```

Akibatnya: ketika `discountRupiah` berubah tetapi referensi `prices` tetap sama, total pendapatan yang tampil di layar kasir menjadi **salah** (stale value). Pada saat compiler menganalisis kode seperti ini, ketidakcocokan antara dependency manual dan nilai yang dibaca juga memaksa compiler menyerah (bailout) demi mencegah kerusakan logika bisnis.

```tsx
// File: src/components/revenue-total.tsx (benar)
export function RevenueTotalGood({
  prices,
  discountRupiah,
}: {
  prices: readonly number[];
  discountRupiah: number;
}) {
  const net = prices.reduce((sum, p) => sum + p, 0) - discountRupiah;
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(net);

  return <strong>{formatted}</strong>;
}
```

Setelah kode ditulis murni tanpa `useMemo` berbohong, nilai `net` selalu akurat ketika `prices` atau `discountRupiah` berubah, sementara React Compiler tetap bisa men-cache string Rupiah `formatted` secara otomatis begitu kedua nilainya tidak berubah.

## Di dunia nyata

Pada aplikasi SaaS operasional seperti **AntreRapi Console** — yang melayani cabang tenant di Jakarta (`salon-melati.antrerapi.test`, `Asia/Jakarta`), Makassar (`klinik-sehat.antrerapi.test`, `Asia/Makassar`), dan Jayapura (`barber-jayapura.antrerapi.test`, `Asia/Jayapura`) — beban rendering memuncak saat akhir pekan: pembaruan Server-Sent Events (SSE) masuk setiap beberapa detik, dua resepsionis membuka kalender staf sekaligus, dan manajer memfilter tarif layanan integer Rupiah lintas tenant.

Di kondisi inilah *manual memoization fatigue* terasa nyata. Reviewer PR sulit melacak apakah satu prop objek literal di parent merusak `React.memo` tiga tingkat di bawahnya, sehingga `INP > 200ms` diam-diam kembali muncul di laptop kasir berspesifikasi menengah. Adopsi React Compiler yang terstruktur memberi tiga manfaat operasional:

- **Performa default tahan regresi:** Penambahan tombol aksi atau ringkasan status `CHECKIN` pada satu baris antrean tidak memaksa 40 baris lainnya ikut di-reconcile ulang.
- **Code review kembali ke logika bisnis:** Diskusi PR berfokus pada isolasi tenant, ketepatan konversi waktu UTC ke WIB/WITA/WIT, privasi pelanggan, dan imutabilitas state — bukan debat `useMemo` kecil.
- **Migrasi legacy terukur:** Inventarisasi per direktori memungkinkan tim mengaktifkan compiler bertahap dan menyisakan `"use no memo"` hanya pada satu atau dua widget chart pihak ketiga lawas.

Tetap pisahkan optimasi mikro (React Compiler) dari optimasi makro: untuk riwayat transaksi puluhan ribu baris, solusi utama tetap pagination server, [virtualization](../../../05-lampiran/glosarium.md#virtualization), dan state colocation.

## Latihan

Seluruh latihan berikut memiliki proyek mandiri teruji dengan TypeScript 7 dan Vitest 5 di dalam subfolder `./solusi/`. Pastikan Anda menjalankan `pnpm install --frozen-lockfile && pnpm test` di masing-masing folder untuk memverifikasi pekerjaan Anda.

1. **[Dasar] Detektor Ketidakmurnian Render** — Lengkapi fungsi `detectRenderImpurities(componentSource)` pada [solusi/latihan-1/](solusi/latihan-1/README.md) (`src/impurity-detector.ts`) agar memindai kode sumber komponen dan melaporkan `IMPURE_CALL` untuk pemanggilan `Math.random()` / `Date.now()` serta `PROP_MUTATION` untuk mutasi array `props.*` (`.push()`, `.sort()`, `.splice()`). Setelah selesai, perluas eksperimen Anda sendiri dengan memeriksa apakah `.reverse()` juga perlu ditambahkan.
   - *Kriteria selesai:* Mutasi `props.list.sort()` dan pemanggilan `Date.now()` mengembalikan `['IMPURE_CALL', 'PROP_MUTATION']` tepat seperti diuji pada `solusi/latihan-1/test/impurity-detector.test.ts` serta seluruh `pnpm test` di folder latihan lulus.
2. **[Dasar] Nilai Turunan Murni Tanpa `useMemo`** — Implementasikan `selectActiveSlotIds(slots)` pada [solusi/latihan-2/](solusi/latihan-2/README.md) (`src/pure-derived.ts`) untuk mengambil daftar ID slot yang berstatus `active: true` sebagai transformasi murni tanpa memutasi array input dan tanpa membungkusnya dengan hook memoization manual.
   - *Kriteria selesai:* Pemanggilan `selectActiveSlotIds` mengembalikan `['S1']` untuk data uji dan panjang serta isi array sumber `source` tetap utuh (`source.length === 2`), dibuktikan dengan lulusnya `pnpm test` pada `solusi/latihan-2/`.
3. **[Menengah] Isolasi Mutasi Ref ke Effect / Event Handler** — Bangun guard `recordRenderCountSafe(counterBox, inCommitPhase)` pada [solusi/latihan-3/](solusi/latihan-3/README.md) (`src/ref-isolation.ts`) yang secara tegas menolak mutasi counter ref apabila dipanggil di fase render (`inCommitPhase = false`) dengan melempar `Error`, serta hanya menaikkan nilai counter saat dipanggil pada fase commit (`inCommitPhase = true`).
   - *Kriteria selesai:* Pemanggilan dengan `inCommitPhase = false` melempar error yang cocok dengan `/fase render/i` tanpa mengubah `box.count`, dan pemanggilan dengan `inCommitPhase = true` mengembalikan `1`, seluruh test di `solusi/latihan-3/` lulus.
4. **[Tantangan] Audit Boilerplate `useMemo` & `useCallback` Legacy** — Buat helper `countManualMemoHooks(source)` pada [solusi/latihan-4/](solusi/latihan-4/README.md) (`src/legacy-memo-audit.ts`) untuk menghitung jumlah kemunculan hook `useMemo(` dan `useCallback(` pada string kode sumber modul legacy sehingga tim dapat mengurutkan prioritas direktori saat melakukan pembersihan pasca-adopsi React Compiler.
   - *Kriteria selesai:* Contoh kode yang berisi satu `useMemo` dan satu `useCallback` menghasilkan nilai `2`, kode tanpa kedua hook menghasilkan `0`, dan `pnpm test` di `solusi/latihan-4/` lulus tanpa error typecheck maupun test.

## Ringkasan

- React Compiler adalah compiler build-time yang menyisipkan auto-memoization berbutir halus per *reactive scope* menggunakan slot cache runtime, bukan sekadar membungkus seluruh komponen seperti `React.memo`.
- Keamanan transformasi compiler bergantung penuh pada kepatuhan terhadap Rules of React: komponen dan hook wajib murni serta idempotent, tanpa mutasi `props`/state, tanpa pembacaan/penulisan `ref.current` di fase render, dan tanpa pemanggilan hook kondisional.
- Apabila compiler menemukan pelanggaran yang tidak dapat diverifikasi aman, ia melakukan **bailout** (melewati optimasi fungsi tersebut) alih-alih mengubah perilaku aplikasi secara diam-diam.
- Gunakan `readonly` pada kontrak props/state TypeScript 7, salinan array non-mutatif (`[...visible].sort(...)`), serta format uang integer Rupiah dan waktu UTC ke WIB/WITA/WIT yang deterministik agar komponen siap di-compile.
- Pasang plugin ESLint `eslint-plugin-react-hooks` versi React 19 / Compiler di CI agar pelanggaran Rules of React gagal sebelum masuk ke branch utama, dan ukur dampak perubahan memakai React DevTools Profiler.
- Untuk codebase legacy yang penuh `useMemo`/`useCallback` manual atau helper tanggal mutable seperti `moment.js`, lakukan migrasi bertahap memakai `compilationMode: 'annotation'`, direktif `"use memo"`/`"use no memo"`, dan audit densitas boilerplate per direktori.
- React Compiler mengatasi re-render lokal berlebih, tetapi tetap padukan dengan arsitektur performa makro seperti state colocation, `useTransition`, dan virtualisasi untuk data berukuran ribuan baris.

## Referensi resmi

- [React Docs — React Compiler](https://react.dev/learn/react-compiler) — Gambaran umum cara kerja, instalasi, adopsi bertahap, dan troubleshooting React Compiler.
- [React Docs — Rules of React](https://react.dev/reference/rules) — Spesifikasi resmi kemurnian komponen, idempotensi render, imutabilitas props/state, dan Rules of Hooks.
- [React Docs — React Compiler `compilationMode` Reference](https://react.dev/reference/react-compiler/compilationMode) — Dokumentasi opsi mode kompilasi (`infer`, `annotation`, `syntax`, `all`).
- [React Docs — `"use no memo"` Directive](https://react.dev/reference/react-compiler/directives/use-no-memo) — Panduan penggunaan direktif escape hatch sementara untuk komponen yang belum kompatibel.
- [MDN Web Docs — `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat) — Referensi standar pemformatan angka dan mata uang `IDR` yang deterministik.
- [MDN Web Docs — `Intl.DateTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat) — Referensi standar konversi timestamp UTC ke zona waktu `Asia/Jakarta`, `Asia/Makassar`, dan `Asia/Jayapura`.

## Checkpoint capstone

Terapkan konsep dan audit modul ini pada [Capstone AntreRapi Milestone M5](../../capstone-saas-booking-console/README.md):

- [x] Audit kesiapan React Compiler bersih tanpa pelanggaran Rules of React serta bundle akhir Capstone bersih dari warning build pada [Capstone AntreRapi Milestone M5](../../capstone-saas-booking-console/README.md).
- [ ] Seluruh komponen ringkasan antrean dan tampilan jadwal cabang yang baru ditambahkan mematuhi `BR-02` (integer Rupiah via `Intl.NumberFormat('id-ID')`) dan `BR-03` (timestamp UTC di-format ke WIB/WITA/WIT) secara murni tanpa `Date.now()` di badan render.
- [ ] Sebelum menghapus `useMemo`/`useCallback` warisan di modul capstone lain, catat bukti sebelum-dan-sesudah di React DevTools Profiler serta pastikan `pwsh -NoProfile -File .\uji.ps1` lulus tanpa peringatan.

---

← [Modul 26 · Integrasi AI/LLM di Frontend (Streaming, RAG UI & MCP)](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) · [Modul 28 · Canvas, Data Visualization & Rich Interactive Editor](../28-canvas-data-visualization-dan-rich-interactive-editor/README.md) →
