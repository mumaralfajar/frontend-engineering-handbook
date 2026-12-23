# Modul 25 · Internationalization (i18n), Format Indonesia & Multi-Timezone

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±4 jam  
> **Prasyarat:** Memahami React state, testing Vitest, serta arsitektur multi-tenant AntreRapi dari Bagian I–V.

Modul ini membahas arsitektur lokalisasi production-ready pada aplikasi React 19.3 dengan TypeScript 7.0 strict: pemuatan kamus i18n secara lazy per namespace, pluralisasi berbasis `Intl.PluralRules`, pemformatan nominal Rupiah (IDR) bebas floating-point drift menggunakan integer dan `bigint`, serta konversi timestamp UTC ke tiga zona waktu resmi Indonesia (`Asia/Jakarta`, `Asia/Makassar`, dan `Asia/Jayapura`) secara deterministik lintas mesin pengguna dan runner CI. Seluruh pola diterapkan langsung pada domain multi-tenant **AntreRapi Console** (`salon-melati.antrerapi.test`, `klinik-sehat.antrerapi.test`) tanpa ketergantungan pada library manipulasi tanggal berat seperti `moment.js`.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Merancang arsitektur [i18n](../../../05-lampiran/glosarium.md#i18n) untuk bahasa Indonesia (`id`) dan Inggris (`en`) dengan lazy loading namespace kamus per domain fitur serta penetapan arah tata letak `ltr`/`rtl` pada kontainer akar.
2. Menerapkan pluralisasi dan interpolasi pesan dinamis menggunakan `Intl.PluralRules` tanpa percabangan manual yang rapuh antar bahasa.
3. Mengimplementasikan pemformatan mata uang Rupiah (IDR) bebas floating-point drift dengan validasi bilangan bulat (`number` integer atau `bigint`) melalui `Intl.NumberFormat('id-ID')` sesuai aturan bisnis `BR-02`.
4. Mengonversi timestamp UTC ISO-8601 secara deterministik ke `Asia/Jakarta` (WIB), `Asia/Makassar` (WITA), dan `Asia/Jayapura` (WIT) memakai `Intl.DateTimeFormat` dengan `timeZone` IANA eksplisit sesuai aturan bisnis `BR-03`.
5. Menguji perilaku switch locale, pluralisasi, validasi `RangeError`, dan konversi zona waktu dengan [Vitest](../../../05-lampiran/glosarium.md#vitest) dan [Testing Library](../../../05-lampiran/glosarium.md#testing-library) sehingga hasil test identik di mesin lokal maupun runner CI berzona waktu UTC.
6. Menjelaskan strategi migrasi bertahap (strangler fig) dari penggabungan string manual `"Rp " + angka`, kamus JSON monolitik, dan ketergantungan `moment.js` menuju Web Standard `Intl` API yang ringan dan selaras dengan anggaran bundle.

## Konsep

### Masalah yang diselesaikan

Pada tahap awal pengembangan aplikasi SaaS lokal, teks antarmuka, nominal uang, dan jadwal kunjungan biasanya ditulis langsung di dalam komponen React. Resepsionis di Jakarta melihat angka `Rp 150.000` dan jam `09.30` yang terlihat benar di laptopnya sendiri. Masalah muncul begitu **AntreRapi Console** mulai melayani ekspansi multi-cabang dan pelanggan internasional, misalnya klinik `klinik-sehat.antrerapi.test` yang memiliki cabang di Jakarta (WIB), Makassar (WITA), dan Jayapura (WIT), sekaligus pasien ekspatriat yang memilih antarmuka berbahasa Inggris.

Tanpa batas arsitektur lokalisasi yang disiplin, empat kelas bug production akan muncul secara berulang:

- **Pembengkakan bundle awal:** satu berkas `translations.json` monolitik yang di-import langsung ke bundle utama memaksa browser mengunduh seluruh string seluruh bahasa dan seluruh fitur (booking, billing, pengaturan tenant, laporan) sebelum halaman login selesai di-render. Di jaringan seluler resepsionis cabang, waktu interaktif memburuk dan melampaui [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di pipeline CI.
- **Drift presisi dan salah pemisah mata uang:** penggunaan angka pecahan `number` (IEEE 754 binary64) untuk menghitung subtotal, pajak, atau diskon memicu selisih seperti `0.1 + 0.2 === 0.30000000000000004`. Di sisi tampilan, penggabungan string `"Rp " + total.toLocaleString()` tanpa argumen locale akan menampilkan `Rp 150,000` di browser ber-locale `en-US` alih-alih `Rp 150.000`.
- **Pergeseran jadwal lintas zona waktu:** panggilan `new Date(iso).toLocaleTimeString()` atau `date.getHours()` membaca zona waktu sistem operasi milik pengguna. Jika resepsionis di Jakarta membuka jadwal cabang Makassar untuk slot `2026-12-16T02:30:00.000Z`, ia melihat `09.30` alih-alih `10.30 WITA`, lalu menginformasikan jam datang yang salah kepada pasien. Bug yang sama membuat unit test hijau di laptop pengembang (WIB) tetapi merah di runner CI (UTC).
- **Tata bahasa kaku pada pluralisasi:** percabangan manual seperti `count === 1 ? 'patient' : 'patients'` mengasumsikan semua bahasa hanya memiliki dua kategori jamak seperti bahasa Inggris. Begitu aplikasi mendukung bahasa dengan aturan jamak berbeda atau perlu memisahkan variasi copywriting per konteks antrean, logika tersebut menyebar di puluhan komponen dan sulit dirawat.

Modul ini menyelesaikan keempat masalah tersebut sekaligus menggunakan fondasi standar web (`Intl.PluralRules`, `Intl.NumberFormat`, dan `Intl.DateTimeFormat`) yang sudah tersedia di seluruh browser modern dan Node.js tanpa menambah runtime dependency eksternal.

### Arsitektur i18n modern: lazy loading namespace, locale tag & arah teks LTR/RTL

Secara konseptual, lokalisasi di frontend sebaiknya dibagi menjadi tiga lapisan yang tidak saling bercampur: **katalog pesan (dictionaries)**, **formatter nilai terstruktur (angka, mata uang, tanggal, waktu)**, dan **konteks presentasi UI (`lang` dan `dir`)**. Pemisahan ini menjaga komponen tetap menjadi [pure function](../../../05-lampiran/glosarium.md#pure-function) terhadap data domain dan konfigurasi locale aktif.

Pada strategi pemuatan katalog, pendekatan terbaik untuk aplikasi konsol multi-modul adalah memecah kamus pada dua dimensi: **locale** (`id`, `en`) dan **namespace** fitur (`common`, `booking`, `billing`, dan seterusnya). Dengan [code splitting](../../../05-lampiran/glosarium.md#code-splitting) berbasis dynamic `import()` (atau loader asynchronous di layer data), pengguna yang membuka halaman antrean berbahasa Indonesia hanya mengunduh potongan kamus `id/common` dan `id/booking`. Kamus bahasa Inggris maupun namespace admin tidak pernah menyentuh memori browser sampai dibutuhkan.

```mermaid
flowchart LR
    A["Locale Aktif (id / en)"] --> B["loadNamespace(locale, 'common')"]
    A --> C["loadNamespace(locale, 'booking')"]
    B --> D["Penggabungan DictionaryMap"]
    C --> D
    D --> E["formatMessage() & formatPlural()"]
    A --> F["getLocaleDirection(locale)"]
    F --> G["Atribut DOM lang & dir (ltr / rtl)"]
    E --> H["UI Konsol AntreRapi"]
    G --> H
```

Perhatikan juga perbedaan antara **language code** (`id`, `en`) dan **BCP 47 locale tag** (`id-ID`, `en-GB`, `en-US`). Untuk pemilihan kamus teks antarmuka, kode dua huruf seperti `id` dan `en` cukup ringkas dan stabil sebagai kunci namespace. Namun, untuk pemformatan tanggal, waktu, atau angka, tag regional sangat berpengaruh: `en-US` menampilkan `Dec 16, 2026` dengan urutan bulan-tanggal-tahun, sedangkan `en-GB` menampilkan `16 Dec 2026` yang selaras dengan kebiasaan pembacaan tanggal di Indonesia (`16 Des 2026`). Karena itulah AntreRapi memetakan `'id'` ke `'id-ID'` dan `'en'` ke `'en-GB'` saat memanggil `Intl.DateTimeFormat` untuk bagian tanggal.

Dimensi ketiga yang sering dilupakan sejak hari pertama adalah arah penulisan (`dir`). Meskipun AntreRapi saat ini menargetkan `id` dan `en` yang sama-sama `ltr` (left-to-right), menyiapkan fungsi seperti `getLocaleDirection(locale)` dan menyematkan atribut `dir={dir}` serta `lang={locale}` pada elemen akar membuat arsitektur siap menerima bahasa `rtl` (right-to-left) seperti Arab (`ar-SA`) atau Ibrani (`he`) di masa depan tanpa perombakan struktur DOM. Penetapan `lang` juga krusial bagi aksesibilitas karena screen reader menggunakan atribut tersebut untuk memilih model pengucapan suara yang tepat; tanpa `lang="id"`, teks bahasa Indonesia dibaca dengan aksen bahasa Inggris yang membingungkan petugas dengan gangguan penglihatan.

Di sisi manajemen state asynchronous, pergantian locale yang dipicu klik cepat pengguna berisiko memicu [race condition](../../../05-lampiran/glosarium.md#race-condition). Bayangkan pengguna menekan tombol ganti bahasa dari `id` ke `en`, lalu sepersekian detik kemudian kembali ke `id`. Jika promise kamus `en` selesai lebih lambat daripada promise `id`, hasil `en` yang usang bisa menimpa state `id` yang terbaru. Pola penanda pembatalan (`let cancelled = false` pada cleanup `useEffect`) menjadi pengaman minimal agar hanya respons dari locale terakhir yang diizinkan memperbarui state.

### Mental model Intl.PluralRules, interpolasi pesan & komposisi gramatikal

Mengapa interpolasi pesan berbasis template seperti `'{count} patients waiting in queue'` jauh lebih aman daripada merangkai potongan JSX seperti `{count} {label} waiting in queue`? Karena urutan tata bahasa (word order) berbeda antar bahasa. Dalam bahasa Jepang, angka dan satuan berada di posisi berbeda dibanding bahasa Indonesia atau Inggris. Bahkan di antara bahasa Indonesia dan Inggris, kata keterangan bisa berpindah dari depan ke belakang. Jika string dipecah menjadi beberapa fragmen terpisah untuk ditempel manual di JSX, penerjemah tidak memiliki kebebasan menyusun kalimat alami.

Dengan template pesan ber-placeholder bernama (`{count}`, `{staffName}`, `{slotTime}`), penerjemah memegang kendali penuh atas susunan kalimat. Mesin interpolasi cukup mencari token `/\{(\w+)\}/g` dan menggantinya dengan nilai parameter yang tersedia. Jika sebuah parameter kebetulan tidak dikirim saat runtime, mempertahankan token `{token}` asli jauh lebih informatif untuk debugging daripada mencetak string `undefined` yang merusak kepercayaan pengguna di layar produksi. Demikian pula, fallback `dict[key] ?? key` pada saat kamus belum selesai dimuat atau kunci belum terdaftar memastikan tim QA segera melihat kunci yang hilang tanpa membuat aplikasi crash.

Untuk pluralisasi, standar CLDR (Common Locale Data Repository) yang diekspos oleh JavaScript melalui `Intl.PluralRules` membagi angka ke dalam enam kategori kanonis: `zero`, `one`, `two`, `few`, `many`, dan `other`.

| Locale | Input `count` | Kategori `Intl.PluralRules` | Pola kunci kamus |
| :--- | :---: | :---: | :--- |
| `id` | `0`, `1`, `3`, `12` | Selalu `other` | `queueSummary_other` (atau fallback dari `_one`) |
| `en` | `1` | `one` | `queueSummary_one` → `1 patient waiting in queue` |
| `en` | `0`, `2`, `3`, `10` | `other` | `queueSummary_other` → `3 patients waiting in queue` |
| `ar` (referensi masa depan) | `0`, `1`, `2`, `5`, `11` | `zero`, `one`, `two`, `few`, `many` | Masing-masing kategori dipetakan langsung |

Di balik layar, `Intl.PluralRules('en').select(1)` mengembalikan `'one'`, sementara untuk `0` maupun `3` ia mengembalikan `'other'`. Pada bahasa Indonesia (`'id'`), `Intl.PluralRules('id').select(n)` selalu mengembalikan `'other'` karena secara gramatikal bahasa Indonesia tidak membedakan infleksi kata benda tunggal dan jamak dengan akhiran `-s`. Fungsi `formatPlural` yang menggabungkan `select(count)` dengan fallback ke `${baseKey}_other` membuat pemanggil tidak perlu menulis satu baris pun `if (locale === 'en')` di dalam komponen React. Jika suatu saat AntreRapi menambahkan bahasa baru yang memiliki bentuk `few` atau `many`, Anda hanya perlu menambahkan kunci `queueSummary_few` dan `queueSummary_many` di kamus bahasa tersebut.

### Presisi finansial Rupiah (IDR): integer, BigInt & Intl.NumberFormat

Di JavaScript, tipe `number` direpresentasikan sebagai bilangan titik-mengambang presisi ganda (IEEE 754 binary64). Format ini hanya menyimpan 53 bit signifikansi presisi integer yang aman (hingga `Number.MAX_SAFE_INTEGER`, yaitu `9.007.199.254.740.991`) dan **tidak mampu** merepresentasikan banyak pecahan desimal basis 10 secara eksak. Nilai `0.1`, `0.2`, atau potongan diskon `15%` yang dibagi tanpa pembulatan eksplisit memicu akumulasi error pembulatan yang terlihat kecil pada satu baris transaksi, tetapi menimbulkan selisih rekonsiliasi jutaan rupiah saat dijumlahkan pada laporan penutupan kasir bulanan.

Untuk mata uang Rupiah (IDR), domain bisnis AntreRapi (`BR-02`) mengambil keputusan desain yang sangat bersih: **semua nilai uang disimpan, dikirim lewat API, dan dihitung sebagai bilangan bulat Rupiah penuh** (tanpa sen desimal). Pada level fungsi formatter, kita menerapkan *fail-fast validation*:

- Jika nilai bertipe `number`, periksa `!Number.isInteger(amount)`. Bila ada angka pecahan seperti `150.5` — biasanya akibat hasil kalkulasi diskon atau pajak yang lupa dibulatkan menggunakan `Math.round` / kebijakan pembulatan bisnis — segera lempar `RangeError`. Membiarkan pecahan lolos secara diam-diam hanya menyembunyikan bug kalkulasi finansial hingga masuk ke invoice pelanggan.
- Terima juga tipe `bigint` (`amount: bigint | number`). Metode `Intl.NumberFormat.prototype.format` di spesifikasi ECMAScript modern mendukung `bigint` secara native, sehingga agregasi pendapatan tahunan lintas ratusan tenant yang berpotensi melampaui `Number.MAX_SAFE_INTEGER` tetap eksak tanpa kehilangan satu rupiah pun.
- Gunakan opsi `{ style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }` dengan locale `'id-ID'`. Perlu diperhatikan bahwa output standar ICU di V8/Node.js menempatkan karakter non-breaking space (`\u00a0`) di antara simbol `Rp` dan digit pertama (misalnya `"Rp\u00a0150.000"`). Karakter ini sebenarnya menguntungkan di UI karena mencegah simbol `Rp` terpisah baris (line break) dari angkanya pada kartu layar sempit. Namun, dalam pengujian otomatis, Anda harus berhati-hati agar tidak gagal hanya karena membandingkan spasi biasa (`' '`) terhadap non-breaking space (`'\u00a0'`).

```ts
// Ilustrasi perilaku integer vs float dan NBSP pada Intl.NumberFormat('id-ID')
const subtotal = 0.1 + 0.2; // 0.30000000000000004 (berbahaya untuk uang)
const feeIdr = 150000n; // bigint Rupiah eksak

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

console.log(Number.isInteger(subtotal)); // false -> harus ditolak RangeError
console.log(idrFormatter.format(feeIdr)); // "Rp 150.000" (dengan \u00a0 setelah Rp)
```

Satu catatan penting mengenai locale ketika bahasa UI berubah ke `'en'`: untuk mata uang Rupiah di AntreRapi, simbol dan pemisah ribuan **tetap memakai format `'id-ID'`** (`Rp 150.000`) pada konsol operasional Indonesia agar kasir dan auditor tidak salah membaca koma sebagai desimal (atau sebaliknya). Apabila kelak produk melayani pembayaran multi-mata uang (`USD`, `SGD`), setiap nilai uang harus dipasangkan dengan kode mata uang ISO 4217 eksplisit dalam struktur objek `{ amountMinor: bigint, currency: 'IDR' | 'USD' }` — bukan angka mentah tanpa konteks mata uang.

### Determinisme waktu UTC ke WIB, WITA, dan WIT

Indonesia membentang sepanjang tiga zona waktu yang tidak menerapkan Daylight Saving Time (DST):

| Zona waktu publik | Identifier IANA resmi | Offset UTC | Contoh kota operasional |
| :--- | :--- | :---: | :--- |
| WIB (Waktu Indonesia Barat) | `Asia/Jakarta` | `UTC+7` | Jakarta, Bandung, Surabaya, Medan |
| WITA (Waktu Indonesia Tengah) | `Asia/Makassar` | `UTC+8` | Makassar, Denpasar, Balikpapan, Manado |
| WIT (Waktu Indonesia Timur) | `Asia/Jayapura` | `UTC+9` | Jayapura, Ambon, Sorong, Merauke |

Mengapa kita **wajib** memakai identifier IANA (`Asia/Jakarta`, bukan sekadar string `'WIB'` atau penjumlahan manual `hours + 7`)? Pertama, mesin JavaScript (`Intl.DateTimeFormat`) hanya mengenali nama IANA TZDB (Time Zone Database), bukan singkatan lokal seperti `'WIB'` yang ambigu secara internasional. Kedua, jika suatu saat pemerintah mengubah aturan zona waktu atau memperbarui batas wilayah administratif, pembaruan TZDB di runtime OS/browser/Node.js langsung memperbarui hasil konversi tanpa mengubah rumus aritmetika manual di kode aplikasi.

```mermaid
flowchart TD
    A["API / Server (UTC ISO-8601): 2026-12-16T02:30:00.000Z"] --> B{"Cara memformat di frontend"}
    B -->|"Salah: tanpa timeZone"| C["new Date(iso).toLocaleTimeString()"]
    C --> D["Bergantung TZ OS (UTC: 02.30 / WIB: 09.30)"]
    B -->|"Benar: IANA eksplisit"| E["Intl.DateTimeFormat dengan timeZone outlet"]
    E --> F["Asia/Jakarta -> 09.30 WIB"]
    E --> G["Asia/Makassar -> 10.30 WITA"]
    E --> H["Asia/Jayapura -> 11.30 WIT"]
```

Dalam aturan bisnis `BR-03` AntreRapi, batas arsitekturnya tegas:

1. **Transport & penyimpanan selalu UTC ISO-8601** (contoh: `2026-12-16T02:30:00.000Z`). Akhiran `Z` menandakan nol offset (Zulu/UTC) sehingga satu titik waktu di semesta hanya memiliki satu representasi kanonis di database PostgreSQL maupun payload JSON API.
2. **Validasi timestamp sebelum memformat.** `new Date('bukan-tanggal')` di JavaScript tidak melempar error — ia mengembalikan `Invalid Date` yang nilai `getTime()`-nya adalah `NaN`. Tanpa pemeriksaan `Number.isNaN(date.getTime())`, pemanggilan `Intl.DateTimeFormat.prototype.format` akan melempar error generik atau merusak tampilan jadwal. Melempar `RangeError` dengan pesan yang menyebutkan input bermasalah jauh mempercepat pelacakan bug kontrak API.
3. **Konversi dilakukan hanya di layer tampilan berdasarkan zona waktu outlet**, bukan zona waktu browser resepsionis. Selain itu, kita wajib menyertakan label zona waktu (`WIB`, `WITA`, `WIT`) tepat di sebelah jam kunjungan. Jika staf kantor pusat di Jakarta sedang melihat dashboard cabang Makassar dan Jayapura secara berdampingan, label `10.30 WITA` dan `11.30 WIT` mencegah salah tafsir operasional.
4. **Perhatikan `hour12: false` dan format titik jam Indonesia.** Di locale `'id-ID'`, `Intl.DateTimeFormat` memformat jam dan menit menggunakan pemisah titik (`09.30`, bukan `09:30`). Untuk waktu tengah malam, beberapa implementasi engine lawas kadang memformat `hour12: false` sebagai `24.00` alih-alih `00.00`; bila aplikasi Anda menampilkan slot shift 24 jam penuh (misalnya klinik darurat), menambahkan `hourCycle: 'h23'` menjamin tengah malam selalu tampil sebagai `00.00`.
5. **Waspadai [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch) bila memakai SSR di masa depan.** Jika komponen yang menampilkan waktu di-render di server berzona waktu UTC dan di-hydrate di browser pengguna berzona waktu WIB, tanpa `timeZone` eksplisit teks HTML server dan klien tidak akan cocok. Meneruskan `timeZone` IANA eksplisit dari metadata outlet tenant sekaligus menyelesaikan potensi ketidakcocokan tersebut secara total.

### Trade-off arsitektur: native Intl API dibanding library i18n

Keputusan memakai wrapper tipis di atas `Intl` API dibanding memasang library pihak ketiga seperti `react-i18next` atau `FormatJS` (`react-intl`) adalah trade-off teknis yang perlu ditimbang secara sadar:

| Kriteria | Native `Intl` + loader tipis (Modul ini) | Library matang (`react-i18next` / `FormatJS`) |
| :--- | :--- | :--- |
| Ukuran bundle tambahan | **0 KB** dependency eksternal | ~8–25 KB gzipped (tergantung plugin) |
| Kurva belajar & debugging | Rendah, standar web langsung | Sedang, perlu memahami API provider/extractor |
| Rich-text interpolation (JSX di tengah kalimat) | Perlu helper tambahan jika kompleks | Built-in (`<Trans>` / ICU MessageFormat tags) |
| Ekosistem integrasi TMS (Crowdin/Lokalise) | Perlu script ekstraksi kustom | Ekosistem extractor & format baku siap pakai |
| Kebutuhan kasus AntreRapi M5 | Sangat cocok (2 bahasa, format IDR & WIB/WITA/WIT) | Disarankan bila >5 bahasa dan tim translator besar |

Untuk AntreRapi dengan dua bahasa aktif dan fokus kuat pada presisi finansial serta performa bundel awal, wrapper tipis `dictionaries.ts` dan `format-indonesia.ts` memberikan kontrol penuh, nol bloat dependency, dan keterbacaan kode tinggi. Jika produk kemudian berkembang ke sepuluh bahasa dengan kolaborasi tim lokalisasi eksternal yang menggunakan ICU MessageFormat bersarang (nested select/gender/plural dengan markup HTML di tengah kalimat), kontrak fungsi `formatMessage` dan `formatPlural` di layer modul i18n membuat migrasi internal ke FormatJS atau i18next tetap terisolasi tanpa menyentuh puluhan komponen UI.

### Legacy Bridge Note

Pada banyak aplikasi React legacy yang dibangun beberapa tahun lalu (khususnya era CRA/Webpack 4), Anda akan sering menemukan tiga pola lama yang membebani performa dan memicu bug produksi halus:

1. **Ketergantungan `moment.js` (dan `moment-timezone`) hanya untuk memformat jam:** `moment.js` beserta seluruh berkas locale dan data zona waktunya bisa menyumbang ratusan kilobyte ke bundle utama, bersifat *mutable* (memanggil `.add()` mengubah objek tanggal asli!), dan telah berstatus maintenance mode. Pada codebase modern dengan target `ES2024`, menggantinya dengan `Intl.DateTimeFormat` + zona waktu IANA memangkas beban JavaScript secara drastis dan menghilangkan risiko mutasi tanggal yang sulit di-debug.
2. **Penggabungan string manual `"Rp " + harga.toLocaleString()` dan `translations.json` monolitik:** alih-alih melakukan refactor big-bang di seluruh repository dalam satu PR berisiko tinggi, terapkan pola [strangler fig](../../../05-lampiran/glosarium.md#strangler-fig). Bungkus pemformatan harga lama ke adapter terpusat seperti `migrateLegacyPriceString` yang membulatkan angka legacy lalu mengoperkannya ke `Intl.NumberFormat('id-ID')`. Setelah semua pemanggil lama melewati adapter tersebut dan terlindungi test, migrasikan modul satu per satu agar mewajibkan integer Rupiah penuh tanpa pembulatan diam-diam. Untuk kamus JSON raksasa, pecah bertahap per domain fitur (`common`, `booking`, `billing`) agar Vite 8 otomatis memecahnya menjadi chunk terpisah saat di-build.
3. **Memoization manual berlebihan (`useMemo`/`useCallback`) di sekitar helper formatter:** di kode legacy, pengembang sering membungkus setiap panggilan `formatMessage` atau `formatOutletDateTime` dengan `useMemo` dan `useCallback` karena takut re-render. Di era React 19.3 dengan [React Compiler](../../../05-lampiran/glosarium.md#react-compiler), optimasi memoization komponen ditangani secara otomatis pada waktu compile. Fokus optimasi yang jauh lebih berdampak pada performa runtime justru memindahkan pembuatan objek berat `new Intl.NumberFormat(...)` dan `new Intl.DateTimeFormat(...)` keluar dari siklus render (module-level cache), bukan menaburkan `useMemo` di setiap baris JSX.

## Praktik

Pada bagian ini kita menelusuri implementasi referensi Modul 25 di folder `./kode/` yang berjalan dengan **React 19.3.1**, **Vite 8.4.2**, **TypeScript 7.0.2 strict** (`noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`), dan **Vitest 5.1.2** dengan lingkungan `jsdom 31.3.0`. Seluruh berkas kode memakai header `File:` dan disusun ramping agar mudah dibaca serta diuji ulang.

### Langkah 1 · Konfigurasi Vite 8 & TypeScript strict

Pastikan runner test menggunakan `jsdom` agar komponen React beserta interaksi DOM seperti tombol switch bahasa dan dropdown zona waktu dapat diuji penuh dengan `@testing-library/react` dan `@testing-library/user-event`. Konfigurasi di `vite.config.ts` menggabungkan plugin React dengan blok konfigurasi Vitest dalam satu berkas agar konsisten antara mode build dan mode test.

```ts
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

Perhatikan juga `tsconfig.json` di folder `./kode/`: opsi `strict: true`, `noUncheckedIndexedAccess: true`, dan `exactOptionalPropertyTypes: true` memaksa kita selalu menangani kemungkinan nilai `undefined` saat mengakses indeks kamus `dict[key]` — sangat membantu mencegah bug kunci terjemahan hilang lolos saat kompilasi.

### Langkah 2 · Loader namespace lazy, interpolasi & `Intl.PluralRules`

Berkas `src/i18n/dictionaries.ts` memusatkan kontrak locale (`'id' | 'en'`), namespace (`'common' | 'booking'`), loader asynchronous per namespace, deteksi arah teks (`ltr`/`rtl`), interpolasi token pesan, dan pemetaan pluralisasi standar CLDR.

```ts
// File: src/i18n/dictionaries.ts
export type SupportedLocale = 'id' | 'en';
export type I18nNamespace = 'common' | 'booking';

export type DictionaryMap = Readonly<Record<string, string>>;

const NAMESPACE_LOADERS: Record<SupportedLocale, Record<I18nNamespace, () => Promise<DictionaryMap>>> = {
  id: {
    common: async () => ({
      title: 'Konsol Jadwal Multi-Timezone AntreRapi',
      localeLabel: 'Bahasa Aktif',
      timezoneLabel: 'Zona Waktu Outlet',
      feeLabel: 'Biaya Layanan',
      queueSummary_one: '{count} pasien menunggu di antrean',
      queueSummary_other: '{count} pasien menunggu di antrean',
    }),
    booking: async () => ({
      slotTimeLabel: 'Waktu Kunjungan',
      confirmedBadge: 'Jadwal Terkonfirmasi',
    }),
  },
  en: {
    common: async () => ({
      title: 'AntreRapi Multi-Timezone Schedule Console',
      localeLabel: 'Active Language',
      timezoneLabel: 'Outlet Timezone',
      feeLabel: 'Service Fee',
      queueSummary_one: '{count} patient waiting in queue',
      queueSummary_other: '{count} patients waiting in queue',
    }),
    booking: async () => ({
      slotTimeLabel: 'Appointment Time',
      confirmedBadge: 'Schedule Confirmed',
    }),
  },
};

export async function loadNamespace(
  locale: SupportedLocale,
  namespace: I18nNamespace,
): Promise<DictionaryMap> {
  return NAMESPACE_LOADERS[locale][namespace]();
}

export function getLocaleDirection(locale: string): 'ltr' | 'rtl' {
  return locale.startsWith('ar') || locale.startsWith('he') ? 'rtl' : 'ltr';
}

export function formatMessage(
  dict: DictionaryMap,
  key: string,
  params: Readonly<Record<string, string | number>> = {},
): string {
  const template = dict[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, token: string) =>
    params[token] !== undefined ? String(params[token]) : `{${token}}`,
  );
}

export function formatPlural(
  dict: DictionaryMap,
  baseKey: string,
  count: number,
  locale: SupportedLocale,
): string {
  const rule = new Intl.PluralRules(locale).select(count);
  const resolvedKey = dict[`${baseKey}_${rule}`] !== undefined ? `${baseKey}_${rule}` : `${baseKey}_other`;
  return formatMessage(dict, resolvedKey, { count });
}
```

Beberapa detail penting dari implementasi ini layak dicermati. Pertama, `NAMESPACE_LOADERS` didesain sebagai fungsi `() => Promise<DictionaryMap>`, sehingga di proyek production yang memisahkan kamus ke berkas JSON/TS terpisah Anda cukup mengganti body fungsi menjadi `() => import('./locales/id/booking.ts').then((m) => m.default)` tanpa mengubah satu pun pemanggil `loadNamespace`. Kedua, `DictionaryMap` bertipe `Readonly<Record<string, string>>` agar tidak ada komponen yang tidak sengaja memutasi objek kamus bersama. Ketiga, pada `formatPlural`, pemeriksaan `dict[\`${baseKey}_${rule}\`] !== undefined` memastikan aturan `noUncheckedIndexedAccess` TypeScript 7 terpenuhi sekaligus menyediakan fallback aman ke `${baseKey}_other` jika kunci kategori spesifik tidak disediakan.

### Langkah 3 · Formatter Rupiah integer & konverter WIB/WITA/WIT

Berkas `src/i18n/format-indonesia.ts` mengisolasi seluruh aturan bisnis `BR-02` dan `BR-03` dalam dua fungsi murni yang memvalidasi input secara ketat dan menolak nilai berbahaya dengan `RangeError`.

```ts
// File: src/i18n/format-indonesia.ts
import type { SupportedLocale } from './dictionaries.ts';

export type IndonesianTimeZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

const TIMEZONE_LABEL: Record<IndonesianTimeZone, 'WIB' | 'WITA' | 'WIT'> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

export function formatIdrFromRupiah(amount: bigint | number): string {
  if (typeof amount === 'number' && !Number.isInteger(amount)) {
    throw new RangeError('Nominal Rupiah harus bilangan bulat agar bebas drift floating-point.');
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatOutletDateTime(
  isoUtc: string,
  timeZone: IndonesianTimeZone,
  locale: SupportedLocale,
): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Timestamp ISO tidak valid: ${isoUtc}`);
  }

  const localeTag = locale === 'id' ? 'id-ID' : 'en-GB';
  const datePart = new Intl.DateTimeFormat(localeTag, {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);

  const timePart = new Intl.DateTimeFormat('id-ID', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return `${datePart}, ${timePart} ${TIMEZONE_LABEL[timeZone]}`;
}
```

Perhatikan alasan mengapa `datePart` dan `timePart` diformat dengan dua konfigurasi `Intl.DateTimeFormat` terpisah. Ketika pengguna berpindah ke bahasa Inggris (`'en'`), nama bulan pada tanggal berubah menjadi bahasa Inggris dengan urutan `en-GB` (`16 Dec 2026`), sementara format jam 24-jam bergaya titik Indonesia (`09.30`) tetap konsisten berdampingan dengan label `WIB`/`WITA`/`WIT` sehingga petugas operasional cabang tetap cepat memindai jadwal secara visual.

### Langkah 4 · Integrasi UI konsol jadwal multi-timezone di `App`

Berkas `src/app.tsx` menghubungkan kedua modul i18n ke komponen konsol jadwal **AntreRapi**. Perhatikan penggunaan `cancelled` flag di dalam `useEffect` untuk mencegah race condition ketika tombol **Ganti Bahasa** ditekan cepat berulang kali, serta pengikatan `dir={dir}` dan `lang={locale}` pada elemen `<main>`.

```tsx
// File: src/app.tsx
import { useEffect, useState } from 'react';
import {
  formatMessage,
  formatPlural,
  getLocaleDirection,
  loadNamespace,
  type DictionaryMap,
  type SupportedLocale,
} from './i18n/dictionaries.ts';
import {
  formatIdrFromRupiah,
  formatOutletDateTime,
  type IndonesianTimeZone,
} from './i18n/format-indonesia.ts';

const SAMPLE_UTC = '2026-12-16T02:30:00.000Z';

export function App() {
  const [locale, setLocale] = useState<SupportedLocale>('id');
  const [timeZone, setTimeZone] = useState<IndonesianTimeZone>('Asia/Jakarta');
  const [waitingCount, setWaitingCount] = useState<number>(1);
  const [dict, setDict] = useState<DictionaryMap>({});

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadNamespace(locale, 'common'), loadNamespace(locale, 'booking')]).then(
      ([commonDict, bookingDict]) => {
        if (!cancelled) {
          setDict({ ...commonDict, ...bookingDict });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const dir = getLocaleDirection(locale);

  return (
    <main className="shell" dir={dir} lang={locale}>
      <section className="panel">
        <h1 data-testid="page-title">{formatMessage(dict, 'title')}</h1>
        <div className="row">
          <button
            type="button"
            onClick={() => setLocale((prev) => (prev === 'id' ? 'en' : 'id'))}
          >
            Ganti Bahasa ({locale.toUpperCase()})
          </button>

          <label htmlFor="tz-select">{formatMessage(dict, 'timezoneLabel')}:</label>
          <select
            id="tz-select"
            value={timeZone}
            onChange={(e) => setTimeZone(e.target.value as IndonesianTimeZone)}
          >
            <option value="Asia/Jakarta">WIB (Jakarta)</option>
            <option value="Asia/Makassar">WITA (Makassar)</option>
            <option value="Asia/Jayapura">WIT (Jayapura)</option>
          </select>

          <button type="button" onClick={() => setWaitingCount((c) => (c === 1 ? 3 : 1))}>
            Ubah Antrean ({waitingCount})
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="grid">
          <article className="card">
            <strong>{formatMessage(dict, 'slotTimeLabel')}</strong>
            <p data-testid="formatted-time">{formatOutletDateTime(SAMPLE_UTC, timeZone, locale)}</p>
          </article>
          <article className="card">
            <strong>{formatMessage(dict, 'feeLabel')}</strong>
            <p data-testid="formatted-idr">{formatIdrFromRupiah(150000)}</p>
          </article>
          <article className="card">
            <strong>{formatMessage(dict, 'confirmedBadge')}</strong>
            <p data-testid="plural-summary">{formatPlural(dict, 'queueSummary', waitingCount, locale)}</p>
          </article>
        </div>
      </section>
    </main>
  );
}
```

### Langkah 5 · Entrypoint HTML, `main.tsx` dan styling dasar

Entrypoint HTML menetapkan atribut awal `lang="id"` agar halaman memiliki informasi bahasa bahkan sebelum JavaScript selesai dieksekusi, sementara `src/main.tsx` me-render `App` di dalam `<StrictMode>` sehingga efek pemuatan namespace ganda di mode development segera menguji apakah cleanup `cancelled` bekerja benar.

```html
<!-- File: index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AntreRapi — i18n, Format Indonesia & Multi-Timezone</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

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

### Langkah 6 · Suite pengujian unit & integrasi UI di Vitest

Pengujian di `test/i18n-timezone.test.tsx` memverifikasi keempat kontrak utama sekaligus: konversi UTC ke WIB/WITA/WIT yang deterministik, pemformatan Rupiah beserta penolakan desimal, penentuan arah `ltr`/`rtl`, serta alur interaksi pengguna nyata saat mengganti bahasa, mengubah jumlah antrean (pluralisasi), dan mengganti dropdown zona waktu.

```tsx
// File: test/i18n-timezone.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { getLocaleDirection } from '../src/i18n/dictionaries.ts';
import { formatIdrFromRupiah, formatOutletDateTime } from '../src/i18n/format-indonesia.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 25 — i18n, Format Indonesia & Multi-Timezone', () => {
  it('mengonversi UTC ke WIB, WITA, dan WIT secara deterministik', () => {
    const utc = '2026-12-16T02:30:00.000Z';
    expect(formatOutletDateTime(utc, 'Asia/Jakarta', 'id')).toContain('09.30 WIB');
    expect(formatOutletDateTime(utc, 'Asia/Makassar', 'id')).toContain('10.30 WITA');
    expect(formatOutletDateTime(utc, 'Asia/Jayapura', 'id')).toContain('11.30 WIT');
  });

  it('memformat IDR tanpa floating-point drift dan menolak desimal non-integer', () => {
    const formatted = formatIdrFromRupiah(150000);
    expect(formatted).toContain('Rp');
    expect(formatted).toContain('150.000');
    expect(() => formatIdrFromRupiah(150.5)).toThrow(/bilangan bulat/i);
  });

  it('menentukan arah teks LTR/RTL dengan benar', () => {
    expect(getLocaleDirection('id')).toBe('ltr');
    expect(getLocaleDirection('ar-SA')).toBe('rtl');
  });

  it('memuat kamus lazy ID/EN, mengubah pluralisasi, dan mengganti timezone di UI', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('page-title').textContent).toBe('Konsol Jadwal Multi-Timezone AntreRapi');
    });

    await user.click(screen.getByRole('button', { name: /ganti bahasa/i }));
    await waitFor(() => {
      expect(screen.getByTestId('page-title').textContent).toBe('AntreRapi Multi-Timezone Schedule Console');
    });
    expect(screen.getByTestId('plural-summary').textContent).toBe('1 patient waiting in queue');

    await user.click(screen.getByRole('button', { name: /ubah antrean/i }));
    expect(screen.getByTestId('plural-summary').textContent).toBe('3 patients waiting in queue');

    await user.selectOptions(screen.getByLabelText(/outlet timezone/i), 'Asia/Makassar');
    expect(screen.getByTestId('formatted-time').textContent).toContain('10.30 WITA');
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut dari direktori `kode/` di PowerShell untuk memasang dependency, menjalankan typecheck TypeScript 7, me-build bundle Vite 8, mengeksekusi suite Vitest 5, serta menjalankan skrip verifikasi lengkap modul (`uji.ps1`):

```powershell
cd 01-react/bagian-6-integrasi-dan-topik-khusus/25-internationalization-format-indonesia-dan-multi-timezone/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan (ringkas):

```text
 RUN  v5.1.2 .../25-internationalization-format-indonesia-dan-multi-timezone/kode

 ✓ test/i18n-timezone.test.tsx (4 tests) 315ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
```

Keluaran `pwsh -NoProfile -File .\uji.ps1` yang diharapkan:

```text
=== Menguji Modul 25 React · i18n, Format Indonesia & Multi-Timezone ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] i18n lazy namespace, format IDR bebas float & konversi WIB/WITA/WIT terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 25 React).
```

## Konvensi & best practice production

Di luar proyek contoh kecil, ada sejumlah disiplin operasional yang menjaga sistem lokalisasi tetap cepat, aman, dan dapat diprediksi saat dipakai ratusan tenant secara bersamaan.

> [!IMPORTANT]
> **Di production:** Jangan pernah mengandalkan `new Date(iso).toLocaleTimeString()` tanpa parameter `timeZone` eksplisit. Di runner CI (umumnya UTC) maupun laptop staf yang sedang bepergian ke zona waktu lain, jam outlet akan bergeser dan memicu salah jadwal pasien. Selain itu, wajibkan semua payload uang API bertipe integer Rupiah (tanpa sen desimal) dan selalu format lewat `Intl.NumberFormat('id-ID')`.

Terapkan konvensi berikut di codebase tim Anda:

- **Cache instance `Intl` di level modul untuk daftar besar:** konstruksi `new Intl.DateTimeFormat(...)` dan `new Intl.NumberFormat(...)` jauh lebih mahal daripada pemanggilan `.format(...)`. Pada tabel antrean atau kalender harian yang me-render 500+ slot sekaligus, simpan instance di dalam `Map` berdasarkan kunci `${localeTag}:${timeZone}` agar biaya resolusi data CLDR hanya terjadi sekali per kombinasi locale dan zona waktu.
- **Sinkronkan `document.documentElement.lang` dan `dir`:** contoh di `kode/src/app.tsx` memasang `lang` dan `dir` pada `<main>` agar terisolasi dalam test. Di aplikasi SPA penuh, sinkronkan pula ke `document.documentElement` ketika locale aktif berubah agar dialog portal (misalnya modal konfirmasi yang di-render lewat `createPortal` di luar `<main>`) ikut mewarisi arah tata letak dan pengucapan screen reader.
- **Isolasi kamus per namespace dan tetapkan strategi fallback saat gagal muat:** karena dynamic import chunk kamus bisa gagal akibat jaringan seluler tidak stabil, bungkus `loadNamespace` dengan fallback aman ke bahasa default (`id`) serta log terstruktur ke telemetry. Hindari layar putih kosong hanya karena satu berkas terjemahan mengalami timeout.
- **Jalankan uji regresi zona waktu di beberapa nilai `TZ`:** di pipeline CI GitHub Actions, jalankan `pnpm test` dengan variasi environment `TZ=UTC` dan `TZ=America/New_York`. Apabila seluruh assertion waktu tetap hijau di kedua zona waktu tersebut, Anda memiliki jaminan empiris bahwa tidak ada komponen yang diam-diam membaca zona waktu sistem operasi.
- **Jaga kepatuhan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-05`) di dalam pesan terlokalisasi:** saat menyusun pesan konfirmasi, notifikasi toast, atau log error yang dikirim ke layanan observability, jangan menyisipkan nomor telepon penuh atau NIK ke dalam parameter interpolasi pesan. Masking data sensitif (misalnya `0812-****-8901`) harus dilakukan sebelum nilai diteruskan ke `formatMessage`.
- **Gunakan penamaan kunci semantik, bukan teks sumber:** pilih kunci seperti `booking.cancelConfirmTitle` daripada `booking.apakah_anda_yakin_ingin_membatalkan`. Kunci berbasis kalimat sumber akan langsung usang begitu tim produk memperbaiki copywriting satu kata saja.

## Kesalahan umum (anti-pattern)

Berikut empat kesalahan yang paling sering lolos ke production saat mengimplementasikan lokalisasi dan penjadwalan lintas zona waktu di React.

> [!WARNING]
> **Jebakan:** Menggabungkan string `"Rp " + total.toLocaleString()` tanpa locale `'id-ID'` akan menghasilkan pemisah koma (`Rp 150,000`) pada browser dengan pengaturan bahasa Inggris. Kesalahan kecil ini sering tidak terdeteksi selama masa QA di laptop tim Indonesia, tetapi langsung membingungkan pelanggan ekspatriat maupun sistem audit yang menginterpretasikan koma sebagai tanda desimal.

### 1. Penggabungan string manual `"Rp " + angka` & kalkulasi uang floating-point

```ts
// SALAH: bergantung locale browser dan rawan floating-point drift
const total = 75000.1 + 75000.2;
const label = 'Rp ' + total.toLocaleString();
// Di browser en-US: "Rp 150,000.3"
```

**Akibatnya:** Nominal di UI menjadi tidak konsisten antar browser pengguna, menyisipkan desimal tak diinginkan akibat representasi biner IEEE 754, dan berpotensi memicu selisih laporan kasir harian.

```ts
// BENAR: validasi integer/bigint + Intl.NumberFormat('id-ID')
import { formatIdrFromRupiah } from './i18n/format-indonesia.ts';

const total = 75000 + 75000;
const label = formatIdrFromRupiah(total); // "Rp 150.000"
```

### 2. Menggunakan `getHours()` atau `toLocaleTimeString()` tanpa `timeZone` IANA

```ts
// SALAH: mengikuti timezone OS browser / runner CI
const isoUtc = '2026-12-16T02:30:00.000Z';
const date = new Date(isoUtc);
const label = `${date.getHours()}:${date.getMinutes()} WITA`;
// Di Jakarta (WIB): "9:30 WITA" (salah 1 jam!)
// Di CI (UTC): "2:30 WITA" (salah 8 jam!)
```

**Akibatnya:** Jam jadwal kunjungan bergeser setiap kali staf cabang pusat membuka jadwal outlet di pulau berbeda, dan unit test gagal tidak deterministik di pipeline CI.

```ts
// BENAR: teruskan timeZone IANA eksplisit milik outlet
import { formatOutletDateTime } from './i18n/format-indonesia.ts';

const label = formatOutletDateTime('2026-12-16T02:30:00.000Z', 'Asia/Makassar', 'id');
// Hasil selalu memuat "10.30 WITA" di semua mesin
```

### 3. Hardcode aturan plural bahasa Inggris & impor kamus monolitik

```ts
// SALAH: memuat seluruh bahasa sekaligus dan hardcode bentuk jamak
import allTranslations from './translations.json'; // 400 KB di bundle awal

const text = count === 1
  ? `${count} ${allTranslations.en.patient} waiting`
  : `${count} ${allTranslations.en.patients} waiting`;
```

**Akibatnya:** Bundle awal membengkak karena memuat semua bahasa sekaligus, susunan kalimat terkunci pada tata bahasa Inggris, dan menambahkan bahasa baru memaksa perubahan logika di banyak komponen.

```ts
// BENAR: lazy namespace loader + Intl.PluralRules
const commonDict = await loadNamespace(locale, 'common');
const text = formatPlural(commonDict, 'queueSummary', count, locale);
```

### 4. Mengabaikan race condition saat switch bahasa cepat

```tsx
// SALAH: tanpa pembatalan, promise lambat bisa menimpa pilihan terbaru
useEffect(() => {
  void Promise.all([loadNamespace(locale, 'common'), loadNamespace(locale, 'booking')]).then(
    ([commonDict, bookingDict]) => {
      setDict({ ...commonDict, ...bookingDict });
    },
  );
}, [locale]);
```

**Akibatnya:** Jika pengguna cepat berpindah `id` → `en` → `id`, respons jaringan `en` yang tiba belakangan menimpa kamus `id`, sehingga sebagian layar tampil dalam bahasa yang tidak sesuai pilihan aktif.

```tsx
// BENAR: gunakan penanda cancelled pada fungsi cleanup useEffect
useEffect(() => {
  let cancelled = false;
  void Promise.all([loadNamespace(locale, 'common'), loadNamespace(locale, 'booking')]).then(
    ([commonDict, bookingDict]) => {
      if (!cancelled) {
        setDict({ ...commonDict, ...bookingDict });
      }
    },
  );
  return () => {
    cancelled = true;
  };
}, [locale]);
```

## Di dunia nyata

Bayangkan jaringan klinik dan salon fiktif yang berlangganan **AntreRapi**, dengan subdomain `klinik-sehat.antrerapi.test` dan `salon-melati.antrerapi.test`. Tenant klinik mengoperasikan tiga cabang: cabang pusat di Jakarta Selatan (`Asia/Jakarta`), cabang kedua di Makassar (`Asia/Makassar`), dan cabang baru di Jayapura (`Asia/Jayapura`). Tim layanan pelanggan (CS) terpusat duduk di kantor Jakarta dan bertugas menjadwalkan ulang slot pasien untuk ketiga cabang tersebut dari satu konsol web yang sama.

Pada jam `09.30` waktu Jakarta, seorang pasien di Jayapura menelepon CS pusat untuk memesan slot layanan perawatan senilai `Rp 150.000` dengan uang muka `Rp 50.000`. Di database server, slot yang dipilih tersimpan secara kanonis sebagai `2026-12-16T02:30:00.000Z` dan harga disimpan sebagai integer `150000` serta `50000`. Saat resepsionis Jakarta membuka detail booking cabang Jayapura, AntreRapi Console memformat jam slot menggunakan metadata `timeZone: 'Asia/Jayapura'` milik outlet tujuan, bukan zona waktu laptop Jakarta — layar langsung menampilkan `16 Des 2026, 11.30 WIT`. Jika kebetulan resepsionis perlu memverifikasi jadwal terhadap waktu lokal kantor pusat, ia dapat beralih pada pembanding tampilan zona waktu sambil tetap melihat label `WIB`/`WITA`/`WIT` secara tegas sehingga tidak mungkin salah menyebutkan jam kedatangan kepada pasien.

Di minggu yang sama, seorang pasien ekspatriat meminta ringkasan antrean berbahasa Inggris via meja resepsionis. Begitu operator menekan tombol switch bahasa ke `en`, AntreRapi hanya mengunduh chunk namespace `common` dan `booking` untuk locale `en`, menyetel atribut `lang="en"`, menyesuaikan ringkasan plural menjadi `1 patient waiting in queue` (atau `3 patients waiting in queue` saat antrean bertambah), mengubah format tanggal ke `16 Dec 2026`, namun tetap mempertahankan format Rupiah `Rp 150.000` sesuai standar tagihan operasional Indonesia.

Sementara itu, pada pipeline CI yang berjalan di container Linux berzona waktu `UTC`, suite Vitest memeriksa bahwa slot `2026-12-16T02:30:00.000Z` tetap terformat menjadi `09.30 WIB`, `10.30 WITA`, dan `11.30 WIT`, serta memastikan setiap kalkulasi tarif pecahan atau negatif langsung tertangkap oleh `RangeError` sebelum kode sempat di-deploy ke staging.

## Latihan

Seluruh latihan mandiri berada di subfolder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`, lengkap dengan konfigurasi TypeScript 7, suite Vitest 5, dan penjelasan keputusan desain di `README.md` masing-masing. Kerjakan sendiri terlebih dahulu sebelum membandingkan dengan solusi referensi.

1. **[Dasar] Formatter IDR Bebas Floating-Point** — Implementasikan fungsi `sumAndFormatIdr(itemsInRupiah)` yang menjumlahkan array nominal integer non-negatif lalu memformat hasilnya memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`. Lihat referensi di [solusi/latihan-1/README.md](solusi/latihan-1/README.md), [src/idr-formatter.ts](solusi/latihan-1/src/idr-formatter.ts), dan [test/idr-formatter.test.ts](solusi/latihan-1/test/idr-formatter.test.ts).
   - *Kriteria selesai:* Penjumlahan `[75000, 125000]` mengembalikan string berisi `Rp` dan `200.000`, sedangkan input pecahan (`1000.25`) atau negatif (`-500`) melempar `RangeError`; `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1/` lulus seluruhnya.

2. **[Menengah] Konverter Deterministik WIB, WITA, dan WIT** — Buat fungsi `formatSlotWibWitaWit(isoUtc, zone)` yang memvalidasi timestamp ISO-8601 lalu mengonversi waktu UTC ke format `HH.mm` dengan akhiran label `WIB`, `WITA`, atau `WIT` menggunakan `timeZone` IANA eksplisit. Lihat referensi di [solusi/latihan-2/README.md](solusi/latihan-2/README.md), [src/timezone-converter.ts](solusi/latihan-2/src/timezone-converter.ts), dan [test/timezone-converter.test.ts](solusi/latihan-2/test/timezone-converter.test.ts).
   - *Kriteria selesai:* Input `2026-12-16T02:30:00.000Z` selalu menghasilkan `'09.30 WIB'`, `'10.30 WITA'`, dan `'11.30 WIT'` baik di mesin lokal WIB maupun dengan `TZ=UTC`; input timestamp tidak valid melempar `RangeError`.

3. **[Menengah] Lazy Namespace Loader & `Intl.PluralRules`** — Tulis helper `formatSlotCount(locale, count)` yang memanfaatkan `Intl.PluralRules(locale).select(count)` serta helper `loadLocaleChunk(locale, loaders)` yang hanya memanggil fungsi dynamic loader milik locale aktif. Lihat referensi di [solusi/latihan-3/README.md](solusi/latihan-3/README.md), [src/plural-loader.ts](solusi/latihan-3/src/plural-loader.ts), dan [test/plural-loader.test.ts](solusi/latihan-3/test/plural-loader.test.ts).
   - *Kriteria selesai:* `formatSlotCount('en', 1)` mengembalikan `'1 slot available'`, `formatSlotCount('en', 4)` mengembalikan `'4 slots available'`, `formatSlotCount('id', 4)` mengembalikan `'4 slot tersedia'`, dan spy loader bahasa lain dipastikan tidak pernah dipanggil (`not.toHaveBeenCalled()`).

4. **[Tantangan] Adapter Migrasi String Harga Legacy** — Terapkan pendekatan strangler fig dengan membangun adapter `migrateLegacyPriceString(rawRupiah)` yang membungkus keluaran angka legacy menjadi string Rupiah resmi ber-locale `'id-ID'` menggunakan `Math.round` dan `Intl.NumberFormat`. Lihat referensi di [solusi/latihan-4/README.md](solusi/latihan-4/README.md), [src/legacy-i18n-bridge.ts](solusi/latihan-4/src/legacy-i18n-bridge.ts), dan [test/legacy-i18n-bridge.test.ts](solusi/latihan-4/test/legacy-i18n-bridge.test.ts).
   - *Kriteria selesai:* Input `150000` menghasilkan output yang memuat `Rp` dan `150.000` terlepas dari locale default browser/OS, serta seluruh pengujian Vitest di `solusi/latihan-4/` lulus tanpa warning typecheck.

## Ringkasan

- Pisahkan lokalisasi menjadi tiga lapisan jelas: kamus pesan per locale dan namespace, formatter data terstruktur (`Intl`), serta atribut konteks DOM (`lang` dan `dir`).
- Pecah kamus terjemahan berdasarkan locale dan namespace fitur memakai loader asynchronous agar ukuran bundle awal tetap ramping dan sesuai anggaran CI.
- Gunakan `Intl.PluralRules` beserta template pesan ber-placeholder bernama alih-alih percabangan manual `count === 1` atau perakitan fragmen string di JSX.
- Wajibkan nominal Rupiah (IDR) berupa bilangan bulat (`number` integer atau `bigint`) dan format melalui `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar bebas floating-point drift dan salah pemisah ribuan (`BR-02`).
- Simpan serta kirim waktu selalu dalam UTC ISO-8601, validasi `Invalid Date`, lalu konversi ke `Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura` menggunakan `timeZone` IANA eksplisit pada `Intl.DateTimeFormat` (`BR-03`).
- Lindungi efek pemuatan kamus asynchronous dari race condition menggunakan penanda `cancelled` (cleanup `useEffect`) agar respons bahasa lama tidak menimpa state terbaru.
- Migrasikan kode legacy (`moment.js`, `"Rp " + angka`, kamus JSON monolitik) secara inkremental menggunakan pola strangler fig tanpa membungkus helper formatter dengan `useMemo` manual berlebihan.

## Referensi resmi

- [MDN Web Docs — `Intl.DateTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)
- [MDN Web Docs — `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)
- [MDN Web Docs — `Intl.PluralRules`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules)
- [W3C Internationalization — Structural markup and right-to-left text in HTML](https://www.w3.org/International/questions/qa-html-dir)
- [React Official Docs — Synchronizing with Effects (`useEffect` cleanup)](https://react.dev/reference/react/useEffect)
- [MDN Web Docs — `Date.prototype.toISOString()` (UTC ISO-8601)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/toISOString)

## Checkpoint capstone

- [x] Switch bahasa ID/EN dan konversi zona waktu lintas WIB/WITA/WIT yang deterministik diintegrasikan ke [Capstone AntreRapi Milestone M5](../../capstone-saas-booking-console/README.md).
- [x] Formatter Rupiah integer bebas floating-point memenuhi aturan bisnis `BR-02` dan konversi UTC ke zona waktu outlet memenuhi `BR-03`.
- [ ] (Opsional pengayaan) Tambahkan uji regresi `TZ=UTC` dan `TZ=America/New_York` di pipeline CI serta cache `Map` untuk instance `Intl.DateTimeFormat` pada tabel antrean berskala besar.

---

← [Modul 24 · Hosting, CDN Caching & PWA Offline-First](../../bagian-5-devops-dan-operasi/24-hosting-cdn-caching-dan-pwa-offline-first/README.md) · [Modul 26 · Integrasi AI/LLM di Frontend (Streaming, RAG UI & MCP)](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) →
