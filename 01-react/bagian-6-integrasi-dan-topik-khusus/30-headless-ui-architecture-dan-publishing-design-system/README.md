# Modul 30 · Headless UI Architecture & Publishing Design System

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±4 jam  
> **Prasyarat:** Menguasai aksesibilitas WCAG 2.2 AA (Modul 10 & 11) dan monorepo tooling (Modul 20).

Modul ini membahas perancangan komponen [Headless UI](../../../05-lampiran/glosarium.md#headless-ui) yang memisahkan logika interaksi, state, dan aksesibilitas keyboard dari styling visual, sekaligus standar pengemasan paket design system ESM agar aman di-consume lintas tim dan optimal saat tree-shaking. Di akhir modul, Anda akan menguji arsitektur tersebut langsung pada kode referensi `@antrerapi/ui` beserta gate validasi `package.json` sebelum publikasi.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Merancang API komponen [Headless UI](../../../05-lampiran/glosarium.md#headless-ui) yang mendukung mode [controlled dan uncontrolled](../../../05-lampiran/glosarium.md#controlled-vs-uncontrolled) secara deterministik melalui kontrak `useControllableState` tanpa memicu pergantian mode state di tengah siklus hidup komponen.
2. Menerapkan pola komposisi polimorfik `Slot` (`asChild`) untuk menggabungkan `className`, atribut [ARIA](../../../05-lampiran/glosarium.md#aria), dan event handler ke elemen anak tanpa menambah elemen pembungkus ekstra di DOM.
3. Mengimplementasikan state visual berbasis atribut `data-state` serta navigasi keyboard [roving tabindex](../../../05-lampiran/glosarium.md#roving-tabindex) (`ArrowLeft`, `ArrowRight`, `Home`, `End`) yang selaras dengan pedoman [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA.
4. Mengonfigurasi dan mengaudit `package.json` paket design system berbasis [ESM](../../../05-lampiran/glosarium.md#esm) (`"type": "module"`, `"sideEffects": false`, urutan kondisi `exports`, dan `peerDependencies` React) agar ramah [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) di [Vite](../../../05-lampiran/glosarium.md#vite) 8 serta TypeScript 7 `moduleResolution: "bundler"`.
5. Menguji perilaku interaksi komponen headless dan skenario kegagalan konfigurasi publikasi secara otomatis menggunakan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 dan [Testing Library](../../../05-lampiran/glosarium.md#testing-library).
6. Menyusun strategi migrasi bertahap dari komponen UI kit monolitik yang kaku (penuh prop boolean dan prop `as` klasik) menuju primitif headless yang dapat dikomposisikan.

---

## Konsep

### Masalah yang diselesaikan

Ketika sebuah produk SaaS seperti **AntreRapi Console** tumbuh dari satu aplikasi tunggal menjadi ekosistem yang mencakup konsol resepsionis desktop, widget reservasi pelanggan publik, dan layar kiosk check-in di puluhan cabang (`salon-melati.antrerapi.test`, `klinik-sehat.antrerapi.test`), tim frontend hampir selalu menabrak batas yang sama pada komponen UI bersama. Di fase awal, satu komponen `BookingSlotButton` terasa cukup dengan beberapa prop seperti `isPrimary`, `isSelected`, `isCompact`, dan `as="a"`. Enam bulan kemudian, setiap tenant atau tim fitur meminta variasi tampilan, integrasi dengan router link, tooltip, atau aturan aksesibilitas khusus. Komponen tersebut membengkak menjadi ratusan baris cabang kondisional yang saling berbenturan: menambah satu gaya baru berisiko merusak tampilan layar check-in, mengubah elemen `<button>` menjadi `<a>` mematahkan tipe TypeScript, dan logika navigasi keyboard disalin ulang secara tidak konsisten di lima tempat berbeda.

Di sisi distribusi paket, masalah kedua muncul tepat ketika komponen tersebut diekstrak menjadi paket internal seperti `@antrerapi/ui` di dalam [monorepo](../../../05-lampiran/glosarium.md#monorepo) atau dipublikasikan ke registry privat. Banyak paket UI gagal memberikan pengalaman produksi yang sehat bukan karena bug rendering React, melainkan karena kesalahan metadata `package.json`: paket masih di-build sebagai CommonJS sehingga [Rolldown](../../../05-lampiran/glosarium.md#rolldown) tidak dapat melakukan tree-shaking optimal, field `"sideEffects"` dibiarkan kosong sehingga satu import `SlotPicker` ikut menyeret seluruh modul kalender, kondisi `"types"` berada di bawah `"import"` sehingga TypeScript gagal membaca deklarasi `.d.ts`, atau `react` tertulis di `dependencies` sehingga dua instance React ter-bundle bersamaan dan langsung mematahkan aturan hook.

Arsitektur **Headless UI** bersama disiplin **ESM package publishing** menyelesaikan kedua kelas masalah tersebut secara struktural. Primitif headless bertindak sebagai kontrak perilaku: ia bertanggung jawab atas manajemen state lokal atau eksternal, propagasi atribut aksesibilitas, fokus keyboard, serta penandaan status lewat `data-state`, sementara konsumen sepenuhnya memegang kendali atas markup visual, [design tokens](../../../05-lampiran/glosarium.md#design-tokens), maupun utilitas [Tailwind CSS](../../../05-lampiran/glosarium.md#tailwind-css) 4. Pada lapisan distribusi, kontrak `package.json` yang tervalidasi secara otomatis di CI memastikan setiap konsumen hanya membayar ukuran bundle sebesar komponen yang benar-benar di-import.

```mermaid
flowchart LR
    A["Aplikasi Konsumen (Console / Widget / Kiosk)"] --> B["Design Tokens & Styling (Tailwind CSS / CSS Vars)"]
    A --> C["@antrerapi/ui (Headless Primitives ESM)"]
    C --> D["useControllableState (value / defaultValue)"]
    C --> E["Slot asChild (merge className, ARIA, onClick)"]
    C --> F["Roving Tabindex & data-state"]
    B --> G["DOM Semantik & Visual Kustom"]
    C --> G
```

### Pemisahan perilaku dan presentasi dalam arsitektur headless UI

Mengapa kita memisahkan lapisan perilaku dari lapisan visual, bukan sekadar menyediakan tema melalui prop `variant` atau `color`? Karena **frekuensi perubahan** keduanya sangat berbeda. Aturan aksesibilitas sebuah kelompok pilihan slot kunjungan (`role="radiogroup"`, `aria-checked`, pergerakan fokus dengan tombol panah, dan pencegahan scroll saat menekan `ArrowRight`) berakar pada spesifikasi W3C yang relatif stabil selama bertahun-tahun. Sebaliknya, kebutuhan visual, identitas merek tiap tenant SaaS, kerapatan tabel untuk resepsionis desktop, dan ukuran tombol sentuh di kiosk berubah hampir setiap kuartal.

Jika perilaku dan visual disatukan dalam satu komponen kaku, setiap penyesuaian visual memaksa tim memperbarui API komponen bersama. Akhirnya timbul *API explosion*: prop seperti `headerClassName`, `iconLeft`, `disableBorder`, `wrapperStyle`, hingga `renderCustomWrapper`. Sebaliknya, pendekatan headless membalik arah ketergantungan tersebut lewat prinsip inversi kendali (*inversion of control*):

1. **Lapisan primitif headless** menyediakan mekanisme invariant: status terpilih, kontrak keyboard, sinkronisasi `tabIndex`, serta atribut `data-state="selected"` atau `data-state="idle"`.
2. **Lapisan styling konsumen** (atau paket komponen ter-style tipis di atasnya yang dapat memakai [Class Variance Authority (`cva`)](../../../05-lampiran/glosarium.md#cva) dan [CSS Custom Properties](../../../05-lampiran/glosarium.md#css-custom-properties)) hanya membaca atribut `data-state` tersebut untuk menentukan warna, border, dan transisi.
3. **Lapisan domain aplikasi** merakit primitif dengan format bisnis Indonesia—misalnya menampilkan harga slot dalam integer Rupiah lewat `Intl.NumberFormat('id-ID', ...)` serta waktu kunjungan UTC ISO-8601 yang dikonversi ke zona cabang `Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`.

Pendekatan berlapis ini membuat satu primitif seperti `SlotPicker` tetap kecil, mudah diuji tanpa snapshot visual yang rapuh, dan tetap tahan perubahan ketika aplikasi melakukan rebranding besar-besaran atau mengadopsi [Cascade layers (`@layer`)](../../../05-lampiran/glosarium.md#cascade-layers) baru.

### Kontrak `useControllableState`: controlled vs uncontrolled state

Komponen design system yang dipakai banyak tim harus melayani dua pola integrasi yang sama-sama sah. Pada kasus sederhana—misalnya prototipe halaman atau widget kiosk berdiri sendiri—pemanggil hanya ingin menulis `defaultValue="09:00"` dan membiarkan komponen mengelola state pilihannya sendiri (*uncontrolled*). Pada kasus kompleks—misalnya form reservasi AntreRapi yang disinkronkan ke URL query parameter, React Hook Form, atau store global—pemanggil harus menjadi satu-satunya sumber kebenaran melalui pasangan `value` dan `onChange` (*controlled*).

Mental model paling aman untuk hook `useControllableState` bertumpu pada satu prinsip: **satu nilai kebenaran pada satu waktu**. Hook selalu menyimpan slot `useState` internal agar jumlah dan urutan hook React tidak berubah di antara render. Selanjutnya, ia mengevaluasi `const isControlled = params.value !== undefined`:

- Ketika `isControlled` bernilai `true`, nilai aktif yang dikembalikan selalu berasal dari `params.value`. Saat pengguna memilih slot baru, setter **tidak** memperbarui state internal; ia hanya memanggil `params.onChange?.(next)`. Jika induk tidak ikut mengubah prop `value` (misalnya karena menunggu validasi kuota dari backend atau karena slot sedang terkunci), tampilan komponen secara otomatis tetap menampilkan nilai `params.value` yang sah dari induk.
- Ketika `isControlled` bernilai `false`, nilai aktif berasal dari state internal (`uncontrolled`). Saat pengguna memilih slot baru, setter memperbarui state internal dan **tetap** memanggil `params.onChange?.(next)` sehingga komponen induk tetap dapat mengamati perubahan untuk analitik atau pembaruan ringkasan harga.

Perhatikan satu detail penting di TypeScript 7 dengan `exactOptionalPropertyTypes: true`: pada parameter hook `useControllableState`, properti opsional ditulis eksplisit `value?: T | undefined` dan `onChange?: ((next: T) => void) | undefined`. Tanpa union `| undefined` tersebut, pemanggil yang meneruskan `{ value }` dari prop opsional lain bertipe `string | undefined` akan langsung ditolak oleh compiler strict. Di sisi lain, penulisan `useCallback` eksplisit di dalam hook library reusable tetap bernilai penting: tidak semua aplikasi konsumen telah mengaktifkan [React Compiler](../../../05-lampiran/glosarium.md#react-compiler), sehingga menjaga stabilitas referensi setter membantu mencegah re-render yang tidak perlu di pohon komponen konsumen legacy.

Namun, ada batas desain yang wajib dijaga: **jangan pernah mengganti mode komponen di tengah masa hidupnya** (misalnya render pertama `value={undefined}`, lalu render kedua `value="09:30"`). Secara arsitektur, `isControlled` hanya dimaksudkan konstan selama komponen ter-mount. Di aplikasi produksi, pemanggilan setter dari komponen yang sebelumnya uncontrolled lalu berubah menjadi controlled berisiko memunculkan ketidaksinkronan antara state DOM internal dan state induk.

### Polimorfisme `Slot` (`asChild`) dibanding prop `as` klasik

Di ekosistem React, tim UI sering membutuhkan komponen yang mempertahankan perilaku dan gaya suatu primitif, tetapi di-render memakai elemen HTML atau komponen lain—misalnya item pemilih slot yang berupa `<a href="#...">` atau `<Link>` dari router alih-alih `<button>`. Pendekatan klasik untuk masalah ini adalah prop polimorfik `as` (`<Button as="a" href="/jadwal">`).

Sekilas prop `as` terlihat sederhana, tetapi ia membawa tiga biaya tersembunyi di codebase berskala besar:

1. **Kompleksitas tipe [Generics](../../../05-lampiran/glosarium.md#generics):** untuk memvalidasi bahwa `href` hanya boleh hadir saat `as="a"` dan `type` hanya saat `as="button"`, Anda perlu menulis signature generic polimorfik berlapis yang sering melambatkan IntelliSense dan menghasilkan pesan error TypeScript yang sulit dibaca.
2. **Konflik komposisi berlapis:** ketika dua primitif berbeda sama-sama memakai prop `as` (misalnya `<TooltipTrigger as={SlotTrigger} as="a">`), tidak jelas komponen mana yang seharusnya memenangkan tag DOM akhir dan bagaimana prop `ref` serta event handler dirangkai.
3. **Kelebihan wrapper DOM:** jalan pintas dengan membungkus elemen anak di dalam `<div role="button">` melanggar [Semantic HTML](../../../05-lampiran/glosarium.md#semantic-html), merusak layout flexbox/grid induk, dan mematahkan selector CSS seperti `:first-child` atau `subgrid`.

Pola **`Slot` (`asChild`)** yang dipopulerkan ekosistem seperti Radix UI mengganti pewarisan tag melalui prop `as` dengan **komposisi elemen anak**. Alih-alih memerintahkan primitif mengganti tag internalnya, pemanggil menyerahkan elemen React yang diinginkan sebagai `children`, dan `Slot` memindahkan (`cloneElement`) seluruh props perilaku, atribut ARIA, serta handler ke elemen anak tersebut tanpa menambah satu pun node DOM pembungkus.

Agar `Slot` aman di production, ada tiga aturan penggabungan (*prop merging*) yang wajib dipatuhi:

- **Penggabungan `className`:** class bawaan dari `Slot` (misalnya `'slot-btn'`) dan class kustom milik elemen anak (misalnya `'custom-link'`) digabung dengan pemisah spasi setelah memfilter nilai kosong atau non-string. Jika `childProps` menimpa `slotProps` secara naif lewat spread objek, styling dasar dari design system akan hilang total.
- **Rantai pemanggilan event handler:** jika `Slot` dan elemen anak sama-sama mendefinisikan `onClick`, kedua fungsi harus dijalankan. Dalam implementasi modul ini, `childProps.onClick` dieksekusi lebih dulu, lalu `slotProps.onClick` menyusul. Dengan demikian, handler navigasi atau pencatatan analitik milik anak tetap berjalan bersama handler pembaruan state milik primitif. Pada implementasi produksi yang lebih lengkap, Anda biasanya menambahkan pemeriksaan `event.defaultPrevented` bila anak ingin membatalkan perilaku bawaan primitif.
- **Validasi elemen tunggal:** `Slot` wajib memverifikasi `isValidElement(children)`. Jika pemanggil melempar teks mentah, array, `null`, atau beberapa sibling element, `Slot` gagal cepat dengan error deskriptif saat development agar bug tidak bersembunyi diam-diam sebagai DOM rusak.

### Atribut `data-state` dan navigasi keyboard roving tabindex

Ketika komponen headless tidak lagi memaksakan kelas CSS visual, bagaimana pemanggil mengetahui apakah sebuah item sedang aktif, terbuka, atau menunggu? Jawabannya adalah **kontrak atribut `data-*` standar HTML**—khususnya `data-state`. Pada `SlotPicker`, setiap item memancarkan `data-state="selected"` saat terpilih dan `data-state="idle"` saat tidak aktif.

Mengapa `data-state` jauh lebih baik dibanding meneruskan string class kustom atau prop callback styling? Karena `data-state` bersifat deklaratif, mudah diperiksa langsung di browser DevTools maupun automated test, terhubung mulus dengan selector CSS standar (`.slot-btn[data-state='selected']`) maupun modifier Tailwind CSS (`data-[state=selected]:bg-sky-600`), serta memiliki [Specificity](../../../05-lampiran/glosarium.md#specificity) rendah dan terprediksi. Dengan cara ini, konsumen dapat mengganti seluruh sistem warna light/dark hanya dengan mengganti variabel CSS tanpa menyentuh satu baris pun kode TypeScript primitif.

Di sisi interaksi keyboard, sekelompok kontrol saling eksklusif seperti pilihan slot waktu jadwal merupakan contoh klasik pola WAI-ARIA Radio Group. Tanpa **roving tabindex**, seorang resepsionis atau pengguna screen reader harus menekan tombol `Tab` sepuluh kali hanya untuk melompati sepuluh slot jadwal pagi menuju tombol "Konfirmasi Reservasi". Pola roving tabindex menyelesaikan hambatan tersebut dengan dua aturan ketat:

1. **Tepat satu tab stop di dalam grup:** item yang sedang terpilih memiliki `tabIndex={0}`, sementara seluruh item lainnya memiliki `tabIndex={-1}` (tetap dapat menerima fokus secara terprogram via `.focus()`, tetapi dilewati saat pengguna menekan `Tab`).
2. **Navigasi intra-grup via tombol panah dan batas:** `ArrowRight` memajukan fokus dan pilihan secara siklis `(index + 1) % total`, `ArrowLeft` memundurkan fokus secara siklis `(index - 1 + total) % total`, `Home` melompat ke indeks `0`, dan `End` melompat ke indeks terakhir `total - 1`. Memanggil `e.preventDefault()` penting agar penekanan tombol tersebut tidak ikut menggeser scroll kontainer atau halaman.

Perlu diingat juga aturan [Tabindex](../../../05-lampiran/glosarium.md#tabindex) global: jangan pernah memakai angka positif seperti `tabIndex={1}` karena merusak urutan fokus alami dokumen dan menyulitkan perawatan.

```mermaid
flowchart LR
    K0["Tab masuk ke RadioGroup"] --> K1["Item aktif (tabIndex=0, data-state='selected')"]
    K1 -- "ArrowRight" --> K2["Item berikutnya (mod total)"]
    K1 -- "ArrowLeft" --> K3["Item sebelumnya (+total mod total)"]
    K1 -- "Home / End" --> K4["Item pertama (0) / terakhir (total-1)"]
    K2 --> K5["Tab keluar dari RadioGroup"]
    K3 --> K5
    K4 --> K5
```

### Anatomi packaging dan publishing design system ESM siap tree-shaking

Merancang komponen headless yang elegan baru menyelesaikan separuh pekerjaan. Separuh lainnya adalah memastikan paket `@antrerapi/ui` berperilaku sempurna ketika di-consume oleh aplikasi berbasis Vite 8, Next.js 16, Angular wrapper, maupun TypeScript 7.

Empat pilar utama pada `package.json` paket design system modern saling mengunci:

| Field `package.json` | Nilai yang disarankan | Alasan teknis & dampak produksi |
|---|---|---|
| `"type"` | `"module"` | Menjadikan seluruh file `.js` sebagai native [ESM](../../../05-lampiran/glosarium.md#esm) di Node.js dan bundler modern sehingga impor statis bisa dianalisis untuk penghapusan kode mati. |
| `"sideEffects"` | `false` (atau `["*.css"]` bila mengekspor CSS) | Memberi sinyal eksplisit kepada Rolldown/Rollup/Webpack bahwa modul tanpa impor yang terpakai boleh dibuang total saat build production ([tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking)). |
| `"exports"` | `{ ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" } }` | Menjadi gerbang publik resmi paket (*encapsulation*); jalur internal yang tidak terdaftar di `exports` otomatis diblokir dari deep import ilegal. Urutan `"types"` **wajib** di atas `"import"` agar resolver TypeScript berhenti di deklarasi tipe lebih dulu. |
| `"peerDependencies"` | `{ "react": ">=19.0.0", "react-dom": ">=19.0.0" }` | Menjamin paket UI menggunakan instance React tunggal milik aplikasi host sehingga dispatcher internal hooks tidak pernah terduplikasi. |

```mermaid
flowchart TD
    P["Aplikasi Konsumen impor { SlotPicker } from '@antrerapi/ui'"] --> R{"Resolver (Node / Vite 8 / TS 7)"}
    R -->|"Pengecekan Tipe (TS moduleResolution bundler)"| T["exports['.'].types (urutan pertama!) -> ./dist/index.d.ts"]
    R -->|"Bundling Runtime ESM"| I["exports['.'].import -> ./dist/index.js"]
    I --> S{"sideEffects === false?"}
    S -->|"Ya"| TS["Tree-shaking buang komponen tak terpakai"]
    S -->|"Tidak / hilang"| BL["Bundle membengkak dengan kode mati"]
```

Perlu diperhatikan juga hubungan antara [Barrel file](../../../05-lampiran/glosarium.md#barrel-file) (`index.ts`) dan `sideEffects: false`. Sebuah barrel file di entry point `.` hanya ramah tree-shaking apabila tidak ada satu pun file turunan yang menjalankan side effect di top-level (seperti menyuntikkan tag `<style>`, mengubah `window`, atau memanggil polyfill global). Apabila paket Anda turut mendistribusikan file CSS berbasis token (`./styles.css`), daftarkan `"sideEffects": ["**/*.css"]` dan sediakan subpath export eksplisit `"./styles.css": "./dist/styles.css"` agar stylesheet yang di-import konsumen tidak ikut terbuang oleh bundler.

Di sisi format data bisnis yang biasa menyertai contoh komponen design system AntreRapi—misalnya menampilkan slot kunjungan dan biaya konsultasi di dalam UI konsumen—tetap terapkan disiplin lokalisasi ketat sejak level contoh dokumentasi dan test:

```ts
// Format integer Rupiah tanpa floating-point (BR-02)
export function formatRupiah(amountIdr: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountIdr);
}

// Konversi waktu UTC ISO-8601 ke zona waktu cabang outlet (BR-03)
export function formatSlotTime(
  utcIso: string,
  timeZone: 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura',
): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(new Date(utcIso));
}
```

### Legacy Bridge Note

Di codebase legacy berbasis Create React App (CRA) atau Webpack 4, UI kit internal biasanya tumbuh sebagai satu paket monolitik dengan puluhan prop boolean (`isPrimary`, `isSmall`, `isRounded`, `hasShadow`, `as="a"`), pembungkus `React.forwardRef` di mana-mana, utilitas `moment.js` untuk memformat jam slot kunjungan, serta `useMemo` dan `useCallback` manual defensif yang disalin ke seluruh komponen tanpa dukungan React Compiler. Mengganti seluruh UI kit tersebut dalam satu sprint (*big-bang rewrite*) hampir selalu menghentikan pengiriman fitur bisnis.

Strategi migrasi bertahap yang terbukti aman berjalan dalam empat fase:

1. **Bekukan penambahan prop boolean baru** pada komponen monolitik lama dan buat komponen headless modern berdampingan (pola *coexistence*), misalnya mengekspor subpath baru `@antrerapi/ui/primitives` sembari membiarkan root lama tidak berubah.
2. **Ekstrak perilaku lebih dulu:** pindahkan logika controlled/uncontrolled ke `useControllableState` dan navigasi keyboard ke helper roving tabindex, lalu bungkus primitif baru tersebut di balik API komponen lama sebagai adapter sementara agar kontrak prop lama tetap hidup tanpa regresi.
3. **Ganti `as` dan `forwardRef` secara inkremental:** pada React 19, `ref` sudah menjadi prop biasa pada function component sehingga tidak lagi memerlukan `forwardRef`. Saat memigrasikan tombol atau link interaktif, sediakan `asChild` berbasis `Slot` agar integrasi router tidak lagi membebani tipe generic.
4. **Modernisasi metadata distribusi terakhir:** sebelum memutus dependensi CJS legacy, jalankan audit seperti `validateDesignSystemPackageJson` di CI, migrasi consumer satu per satu ke `"type": "module"`, lalu hapus fallback `require()` begitu telemetri build menunjukkan seluruh aplikasi telah berjalan di Vite 8 dan ESM.

---

## Praktik

Pada bagian praktik ini kita membedah implementasi nyata di direktori `./kode/` secara berurutan, dari konfigurasi proyek, primitif headless inti, integrasi aplikasi, validator publishing ESM, hingga unit/integration test. Setiap berkas ditampilkan apa adanya sesuai header `File:` masing-masing.

### Langkah 1 · Meninjau kontrak konfigurasi `package.json`, `tsconfig.json`, dan `vite.config.ts`

Sebelum menulis komponen, pastikan lingkungan TypeScript 7 strict dan Vitest 5 sudah dikonfigurasi dengan ketat. Di `kode/package.json`, paket proyek memakai `"type": "module"` dengan baseline React `19.3.1`, TypeScript `7.0.2`, Vite `8.4.2`, dan Vitest `5.1.2`. Perhatikan juga `kode/tsconfig.json`: tiga flag strict yang sangat berperan dalam keamanan API headless adalah `"strict": true`, `"noUncheckedIndexedAccess": true` (membuat akses array `options[index]` selalu bertipe `SlotOption | undefined`), serta `"exactOptionalPropertyTypes": true` (membedakan properti opsional yang tidak ada dari properti yang sengaja diberi nilai `undefined`).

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

Konfigurasi Vitest dan plugin React disatukan pada `kode/vite.config.ts` memakai lingkungan `jsdom` agar interaksi klik dan keyboard dapat diuji layaknya browser.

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

### Langkah 2 · Membangun hook `useControllableState`

Buka `kode/src/headless/use-controllable-state.ts`. Hook ini menerima satu objek parameter generic `<T>` berisi `value` (opsional), `defaultValue` (wajib sebagai fallback awal), dan `onChange` (opsional). Kembaliannya berupa tuple `readonly [T, (next: T) => void]` memakai `as const` agar inferensi tipe selalu tepat seperti `useState`.

```ts
// File: src/headless/use-controllable-state.ts
import { useCallback, useState } from 'react';

export function useControllableState<T>(params: {
  value?: T | undefined;
  defaultValue: T;
  onChange?: ((next: T) => void) | undefined;
}): readonly [T, (next: T) => void] {
  const [uncontrolled, setUncontrolled] = useState<T>(params.defaultValue);
  const isControlled = params.value !== undefined;
  const current = isControlled ? (params.value as T) : uncontrolled;

  const setValue = useCallback(
    (next: T) => {
      if (!isControlled) {
        setUncontrolled(next);
      }
      params.onChange?.(next);
    },
    [isControlled, params.onChange],
  );

  return [current, setValue] as const;
}
```

Cermati dua alasan desain penting pada berkas ini. Pertama, `useState(params.defaultValue)` tetap dieksekusi di setiap render baik pada mode controlled maupun uncontrolled agar aturan hook React terpenuhi secara mutlak. Kedua, `params.onChange?.(next)` tetap dipanggil pada **kedua** mode sehingga komponen induk di konsol AntreRapi dapat mencatat metrik analitik atau memperbarui pratinjau total harga slot meskipun pemilih slot sedang berjalan dalam mode uncontrolled.

### Langkah 3 · Merancang primitif polimorfik `Slot` (`asChild`)

Selanjutnya periksa `kode/src/headless/slot.tsx`. Komponen `Slot` menjadi fondasi komposisi tanpa elemen DOM pembungkus ekstra.

```tsx
// File: src/headless/slot.tsx
import { cloneElement, isValidElement, type HTMLAttributes, type ReactNode } from 'react';

export function Slot({
  children,
  ...slotProps
}: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  if (!isValidElement<Record<string, unknown>>(children)) {
    throw new Error('Slot (asChild) wajib menerima tepat satu elemen React yang valid.');
  }

  const childProps = children.props;
  const mergedClassName = [slotProps.className, childProps.className]
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .join(' ');

  const mergedProps: Record<string, unknown> = {
    ...slotProps,
    ...childProps,
  };

  if (mergedClassName) {
    mergedProps.className = mergedClassName;
  }

  if (typeof slotProps.onClick === 'function' || typeof childProps.onClick === 'function') {
    mergedProps.onClick = (event: unknown) => {
      if (typeof childProps.onClick === 'function') {
        (childProps.onClick as (e: unknown) => void)(event);
      }
      if (typeof slotProps.onClick === 'function') {
        (slotProps.onClick as (e: unknown) => void)(event);
      }
    };
  }

  return cloneElement(children, mergedProps);
}
```

Urutan penyebaran `{ ...slotProps, ...childProps }` sengaja membiarkan prop eksplisit milik elemen anak memenangkan properti statis seperti `id` atau `href`, tetapi **khusus** untuk `className` dan `onClick` kita melakukan penggabungan eksplisit. Hal ini menjamin styling dasar dari `Slot` tidak hilang dan kedua callback klik tetap dieksekusi secara berurutan (handler milik anak terlebih dahulu, lalu handler milik `Slot`).

### Langkah 4 · Merakit `SlotPicker` dengan `data-state` dan roving tabindex

Berkas `kode/src/headless/slot-picker.tsx` menggabungkan `useControllableState`, `Slot`, `data-state`, atribut ARIA `radiogroup`/`radio`, serta manajemen fokus keyboard berbasis array ref `btnRefs`.

```tsx
// File: src/headless/slot-picker.tsx
import { useRef, type KeyboardEvent, type ReactElement } from 'react';
import { Slot } from './slot.tsx';
import { useControllableState } from './use-controllable-state.ts';

export interface SlotOption {
  readonly id: string;
  readonly label: string;
}

export function SlotPicker({
  options,
  value,
  defaultValue,
  onChange,
  asChild = false,
  renderOption,
}: {
  options: readonly SlotOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (nextId: string) => void;
  asChild?: boolean;
  renderOption?: (option: SlotOption, state: 'selected' | 'idle') => ReactElement;
}) {
  const [selectedId, setSelectedId] = useControllableState<string>({
    value,
    defaultValue: defaultValue ?? options[0]?.id ?? '',
    onChange,
  });
  const btnRefs = useRef<(HTMLElement | null)[]>([]);

  function handleKeyDown(e: KeyboardEvent<HTMLElement>, index: number) {
    let nextIndex = index;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % options.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + options.length) % options.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = options.length - 1;
    else return;

    e.preventDefault();
    const nextOption = options[nextIndex];
    if (nextOption) {
      setSelectedId(nextOption.id);
      btnRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div role="radiogroup" aria-label="Pilih slot kunjungan">
      {options.map((opt, idx) => {
        const isSelected = selectedId === opt.id;
        const dataState = isSelected ? 'selected' : 'idle';
        const commonProps = {
          role: 'radio' as const,
          'aria-checked': isSelected,
          'data-state': dataState,
          tabIndex: isSelected ? 0 : -1,
          className: 'slot-btn',
          onClick: () => setSelectedId(opt.id),
          onKeyDown: (e: KeyboardEvent<HTMLElement>) => handleKeyDown(e, idx),
        };

        if (asChild && renderOption) {
          return (
            <Slot key={opt.id} {...commonProps}>
              {renderOption(opt, dataState)}
            </Slot>
          );
        }

        return (
          <button
            key={opt.id}
            type="button"
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            {...commonProps}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
```

Perhatikan satu catatan ketekunan yang bernilai untuk Anda amati saat membandingkan cabang default (`<button>`) dan cabang `asChild`: karena `noUncheckedIndexedAccess` aktif, baris `const nextOption = options[nextIndex]; if (nextOption) { ... }` secara eksplisit mengamankan akses array dari nilai `undefined`. Selain itu, pada cabang `asChild && renderOption`, implementasi ringkas modul ini belum meneruskan callback `ref` ke dalam `Slot`; artinya ketika nanti Anda mengembangkan versi production `@antrerapi/ui`, Anda perlu menggabungkan (`composeRefs`) `ref` milik `SlotPicker` dengan `ref` milik elemen anak agar `btnRefs.current[nextIndex]?.focus()` tetap bekerja pada mode `asChild`.

Di lapisan styling `kode/src/styles.css`, perhatikan bagaimana tampilan tombol terpilih cukup menarget atribut `data-state='selected'` tanpa logika JavaScript tambahan.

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

.slot-btn {
  border: 1px solid #94a3b8;
  background: #ffffff;
  color: #0f172a;
  padding: 0.45rem 0.85rem;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  margin-right: 0.5rem;
}

.slot-btn[data-state='selected'] {
  background: #0284c7;
  border-color: #0284c7;
  color: #ffffff;
}
```

### Langkah 5 · Mengaudit `package.json` ESM dan merakit `App`

Berkas `kode/src/publishing/exports-audit.ts` menunjukkan gate pemeriksaan minimal sebelum sebuah paket design system seperti `@antrerapi/ui` dipublikasikan ke registry privat atau publik.

```ts
// File: src/publishing/exports-audit.ts
export interface PublishPackageJson {
  readonly name?: string;
  readonly type?: string;
  readonly sideEffects?: boolean;
  readonly exports?: Record<string, { readonly types?: string; readonly import?: string }>;
  readonly peerDependencies?: Record<string, string>;
}

export function validateDesignSystemPackageJson(pkg: PublishPackageJson): readonly string[] {
  const issues: string[] = [];

  if (pkg.type !== 'module') {
    issues.push('Paket design system wajib memakai "type": "module" (ESM).');
  }
  if (pkg.sideEffects !== false) {
    issues.push('Tetapkan "sideEffects": false agar tree-shaking bundler optimal.');
  }
  const rootExport = pkg.exports?.['.'];
  if (!rootExport?.types || !rootExport?.import) {
    issues.push('Field exports["."] wajib mendefinisikan "types" dan "import".');
  }
  if (!pkg.peerDependencies?.react) {
    issues.push('react wajib dideklarasikan sebagai peerDependencies agar tidak terduplikasi.');
  }

  return issues;
}
```

Selanjutnya `kode/src/app.tsx` menghubungkan `SlotPicker` dalam mode controlled (`value={controlledSlot}` dan `onChange={setControlledSlot}`) dengan hasil audit konfigurasi `@antrerapi/ui`.

```tsx
// File: src/app.tsx
import { useState } from 'react';
import { SlotPicker, type SlotOption } from './headless/slot-picker.tsx';
import { validateDesignSystemPackageJson } from './publishing/exports-audit.ts';

const SLOT_OPTIONS: readonly SlotOption[] = [
  { id: '09:00', label: '09:00 WIB' },
  { id: '09:30', label: '09:30 WIB' },
  { id: '10:00', label: '10:00 WIB' },
];

export function App() {
  const [controlledSlot, setControlledSlot] = useState<string>('09:30');
  const publishIssues = validateDesignSystemPackageJson({
    name: '@antrerapi/ui',
    type: 'module',
    sideEffects: false,
    exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    peerDependencies: { react: '>=19.0.0' },
  });

  return (
    <main className="shell">
      <section className="panel">
        <h1>Headless UI Architecture &amp; Publishing Design System</h1>
        <h2>Controlled SlotPicker</h2>
        <SlotPicker options={SLOT_OPTIONS} value={controlledSlot} onChange={setControlledSlot} />
        <p data-testid="controlled-value">Slot Terpilih: {controlledSlot}</p>
      </section>

      <section className="panel">
        <h2>Audit Paket @antrerapi/ui</h2>
        <p data-testid="publish-status">
          {publishIssues.length === 0 ? 'SIAP PUBLISH ESM' : `${publishIssues.length} masalah`}
        </p>
      </section>
    </main>
  );
}
```

### Langkah 6 · Menguji interaksi keyboard, `Slot`, dan validator dengan Vitest 5

Berkas `kode/test/headless-ui.test.tsx` menguji perilaku dari sudut pandang pengguna nyata lewat [Testing Library](../../../05-lampiran/glosarium.md#testing-library) (`getByRole`, `userEvent.click`, `userEvent.keyboard`) bukan memeriksa detail implementasi state internal.

```tsx
// File: test/headless-ui.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import { Slot } from '../src/headless/slot.tsx';
import { SlotPicker } from '../src/headless/slot-picker.tsx';
import { validateDesignSystemPackageJson } from '../src/publishing/exports-audit.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 30 — Headless UI & Publishing Design System', () => {
  it('menggabungkan props, className, dan onClick pada primitif Slot (asChild)', async () => {
    const parentClick = vi.fn();
    const childClick = vi.fn();
    const user = userEvent.setup();

    render(
      <Slot className="slot-base" onClick={parentClick}>
        <a href="#slot" className="custom-link" onClick={childClick}>
          Pilih Jadwal
        </a>
      </Slot>,
    );

    const link = screen.getByRole('link', { name: 'Pilih Jadwal' });
    expect(link.className).toContain('slot-base');
    expect(link.className).toContain('custom-link');
    await user.click(link);
    expect(childClick).toHaveBeenCalledTimes(1);
    expect(parentClick).toHaveBeenCalledTimes(1);
  });

  it('mendukung navigasi keyboard roving tabindex dan mode uncontrolled pada SlotPicker', async () => {
    const user = userEvent.setup();
    render(
      <SlotPicker
        options={[
          { id: 'A', label: 'Pagi' },
          { id: 'B', label: 'Siang' },
        ]}
      />,
    );

    const pagi = screen.getByRole('radio', { name: 'Pagi' });
    const siang = screen.getByRole('radio', { name: 'Siang' });
    expect(pagi.getAttribute('data-state')).toBe('selected');

    pagi.focus();
    await user.keyboard('{ArrowRight}');
    expect(siang.getAttribute('data-state')).toBe('selected');
  });

  it('memvalidasi konfigurasi exports & sideEffects package.json sebelum publish', () => {
    expect(validateDesignSystemPackageJson({ type: 'commonjs' }).length).toBeGreaterThanOrEqual(3);
    render(<App />);
    expect(screen.getByTestId('publish-status').textContent).toBe('SIAP PUBLISH ESM');
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut dari dalam direktori `kode/` untuk memasang dependensi, memeriksa tipe TypeScript 7, menjalankan build Vite 8, mengeksekusi suite Vitest 5, serta menjalankan skrip verifikasi lengkap modul (`kode/`, `solusi/latihan-1..4`, header `File:`, bebas UTF-8 BOM dan byte NUL):

```powershell
cd 01-react/bagian-6-integrasi-dan-topik-khusus/30-headless-ui-architecture-dan-publishing-design-system/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pwsh -NoProfile -File .\uji.ps1` yang diharapkan:

```text
=== Menguji Modul 30 React · Headless UI Architecture & Publishing Design System ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0

vite v8.4.2 building client environment for production...
transforming...
✓ 20 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.47 kB │ gzip:  0.32 kB
dist/assets/index-CjuenJPd.css    0.60 kB │ gzip:  0.35 kB
dist/assets/index-4Zp0kAnS.js   221.75 kB │ gzip: 69.68 kB

✓ built in 135ms

 RUN  v5.1.2

 ✓ test/headless-ui.test.tsx (3 tests) 125ms

LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Headless UI (Slot asChild, roving ARIA, exports ESM) terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 30 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu letakkan kondisi `"types"` di urutan paling atas pada setiap entri `exports` di `package.json` agar TypeScript `moduleResolution: "bundler"` (dan resolver `node16`/`nodenext`) selalu menemukan berkas `.d.ts` paket Anda sebelum berhenti pada kondisi `"import"` atau `"default"`.

Ketika Anda mengelola paket design system yang dipakai oleh beberapa tim atau produk secara simultan, disiplin operasional berikut menjaga rilis tetap stabil dan dapat diandalkan:

1. **Pisahkan kontrak subpath untuk menjaga tree-shaking dan isolasi bundel:** alih-alih mengekspor seluruh komponen berat (date picker, data table, modal portal) dari satu entry point raksasa saja, sediakan subpath `exports` terstruktur seperti `"./slot-picker"`, `"./slot"`, dan `"./styles.css"`. Dengan kombinasi `"sideEffects": false` (atau `["**/*.css"]` jika paket menyertakan CSS), konsumen dapat mengimpor tepat modul yang dibutuhkan.
2. **Deklarasikan `peerDependencies` dengan rentang kompatibilitas sadar:** tulis `"react": ">=19.0.0"` dan `"react-dom": ">=19.0.0"` pada `peerDependencies`, sekaligus taruh versi uji spesifik di `devDependencies` agar unit test di dalam repo paket tetap deterministik tanpa memaksa aplikasi host menginstal versi patch yang identik. Ingat pula mencegah [phantom dependency](../../../05-lampiran/glosarium.md#phantom-dependency) dengan mengandalkan struktur `node_modules` ketat bawaan `pnpm`.
3. **Verifikasi tarball hasil build, bukan hanya source code:** jalankan pemeriksaan otomatis di pipeline CI setelah `pnpm run build` dan `tsc --emitDeclarationOnly` menggunakan alat pemeriksa paket (seperti `publint` dan `arethetypeswrong`) serta skrip `validateDesignSystemPackageJson`. Banyak regresi tipe hanya muncul setelah berkas `.d.ts` benar-benar dikemas di dalam tarball `.tgz` dengan field `"files": ["dist"]`.
4. **Terapkan [Conventional Commits](../../../05-lampiran/glosarium.md#conventional-commits) dan Semantic Versioning ketat:** perubahan pada nama atribut `data-state`, struktur role ARIA, atau penghapusan prop merupakan *breaking change* (`MAJOR`). Pastikan perubahan kontrak perilaku terdokumentasi di `CHANGELOG.md` bersama panduan codemod bila diperlukan, dan pertimbangkan menyertakan [SBOM](../../../05-lampiran/glosarium.md#sbom) pada setiap rilis paket internal perusahaan.
5. **Kombinasikan `ref` merging pada primitif produksi:** pada React 19, `ref` hadir langsung sebagai prop biasa (`children.props.ref`). Ketika mengembangkan `Slot` versi production untuk menopang [Focus trap](../../../05-lampiran/glosarium.md#focus-trap), tooltip positioning, maupun `roving tabindex` pada mode `asChild`, selalu tulis helper `composeRefs` agar `ref` internal primitif dan `ref` milik konsumen keduanya menerima instance node DOM yang sama.
6. **Jaga API event handler tetap hormat pada `defaultPrevented`:** bila elemen anak memanggil `event.preventDefault()` di dalam `onClick` atau `onKeyDown`, primitif headless idealnya memeriksa flag tersebut sebelum mengeksekusi mutasi state bawaan, sehingga konsumen memiliki pintu keluar yang bersih tanpa melakukan hack DOM.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menaruh `react` dan `react-dom` di `dependencies` paket UI alih-alih `peerDependencies` dapat menyebabkan dua salinan React ter-bundle sekaligus di aplikasi konsumen dan mematahkan Rules of Hooks (*Invalid hook call*).

Berikut empat kesalahan arsitektur yang paling sering terjadi saat membangun komponen headless dan mempublikasikan design system:

### 1. Menaruh `react` di `dependencies` paket design system

```json
// ❌ SALAH — memicu potensi duplikasi React di aplikasi host
{
  "name": "@antrerapi/ui",
  "dependencies": {
    "react": "^19.3.1",
    "react-dom": "^19.3.1"
  }
}
```

**Akibatnya:** apabila aplikasi host memakai `react@19.2.x` atau `19.3.0` sementara paket UI mengunci salinan berbeda di nested `node_modules`, bundle akhir dapat memuat dua instance React berbeda. Begitu komponen dari `@antrerapi/ui` memanggil `useState`, React melempar error runtime fatal `Invalid hook call` karena dispatcher hooks internal tidak terhubung dengan tree renderer milik host.

```json
// ✅ BENAR — selalu bagikan runtime React dari aplikasi host
{
  "name": "@antrerapi/ui",
  "peerDependencies": {
    "react": ">=19.0.0",
    "react-dom": ">=19.0.0"
  },
  "devDependencies": {
    "react": "19.3.1",
    "react-dom": "19.3.1"
  }
}
```

### 2. Mengganti mode controlled ke uncontrolled di tengah masa hidup komponen

```tsx
// ❌ SALAH — awalnya undefined (uncontrolled), lalu berubah menjadi string (controlled)
function BookingPanel() {
  const [slot, setSlot] = useState<string | undefined>(undefined);

  return (
    <SlotPicker
      options={OPTIONS}
      value={slot}
      onChange={(next) => setSlot(next)}
    />
  );
}
```

**Akibatnya:** pada render pertama `params.value === undefined` sehingga `SlotPicker` berjalan dalam mode uncontrolled memakai state internal. Saat pengguna mengklik slot pertama, induk mengisi `slot` menjadi `'09:00'`, membalik `isControlled` menjadi `true`. Jika komponen direset kembali ke `undefined`, tampilan melompat ke state internal lama yang sudah usang (*stale*).

```tsx
// ✅ BENAR — pilih satu mode konsisten sejak render pertama
function BookingPanel() {
  const [slot, setSlot] = useState<string>('09:00');

  return (
    <SlotPicker
      options={OPTIONS}
      value={slot}
      onChange={setSlot}
    />
  );
}
```

### 3. Spread props naif di `Slot` yang menimpa `className` dan `onClick`

```tsx
// ❌ SALAH — className dan onClick milik Slot tertimpa oleh childProps
export function BrokenSlot({ children, ...slotProps }: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  if (!isValidElement<Record<string, unknown>>(children)) return null;
  return cloneElement(children, { ...slotProps, ...children.props });
}
```

**Akibatnya:** saat konsumen menulis `<Slot className="slot-btn" onClick={selectSlot}><a href="#x" className="custom-link" onClick={trackClick}>Pilih</a></Slot>`, class `slot-btn` hilang dan callback `selectSlot` tidak pernah dipanggil. Lebih buruk lagi, mengembalikan `null` saat menerima teks mentah atau `Fragment` menyembunyikan bug pemakaian hingga ke production.

```tsx
// ✅ BENAR — validasi elemen tunggal lalu gabungkan className dan rantai onClick
if (!isValidElement<Record<string, unknown>>(children)) {
  throw new Error('Slot (asChild) wajib menerima tepat satu elemen React yang valid.');
}

const mergedClassName = [slotProps.className, children.props.className]
  .filter((v): v is string => typeof v === 'string' && v.length > 0)
  .join(' ');
```

### 4. Urutan kondisi `exports` terbalik dan tanpa `"sideEffects": false`

```json
// ❌ SALAH — tanpa sideEffects dan "import" ditaruh sebelum "types"
{
  "name": "@antrerapi/ui",
  "main": "./dist/index.js",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "types": "./dist/index.d.ts"
    }
  }
}
```

**Akibatnya:** beberapa resolver TypeScript dan bundler menghentikan pencocokan di kondisi `"import"` pertama sebelum sempat membaca `"types"`, sehingga impor kehilangan definisi tipe dan jatuh ke `any` implisit. Ketiadaan `"sideEffects": false` juga memaksa Rolldown/Vite 8 bersikap konservatif dengan tetap menyertakan modul komponen lain yang tidak pernah dipakai.

```json
// ✅ BENAR — ESM penuh, sideEffects: false, kondisi "types" selalu di urutan paling atas
{
  "name": "@antrerapi/ui",
  "type": "module",
  "sideEffects": false,
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    }
  }
}
```

---

## Di dunia nyata

Pada platform SaaS multi-tenant seperti **AntreRapi Console**, satu paket design system headless `@antrerapi/ui` melayani tiga permukaan produk dengan kebutuhan visual dan operasional yang sangat kontras:

1. **Konsol operasional resepsionis (`salon-melati.antrerapi.test`):** tampilan berdensitas tinggi di layar desktop. Resepsionis sering bekerja cepat hanya dengan keyboard saat melayani telepon masuk: mereka berpindah antar-slot layanan memakai `ArrowLeft`/`ArrowRight`, menekan `Home` untuk melihat slot paling awal, dan langsung melihat tarif integer Rupiah yang diformat `Intl.NumberFormat('id-ID', ...)` (misalnya `Rp125.000` untuk potong & styling). Di konsol ini, `SlotPicker` dipakai dalam mode **controlled** karena state slot terpilih wajib disinkronkan dengan URL filter cabang serta validasi konflik jadwal real-time.
2. **Widget reservasi pelanggan publik (`klinik-sehat.antrerapi.test`):** di-embed pada halaman web ringan untuk perangkat seluler dengan anggaran performa ketat. Widget ini meng-import hanya primitif yang dibutuhkan dari `@antrerapi/ui` berkat `"sideEffects": false` dan native ESM, lalu membungkus elemen anak menggunakan `Slot` (`asChild`) agar pilihan slot berinteraksi mulus dengan tema warna merek klinik masing-masing serta menampilkan waktu kunjungan UTC ISO-8601 sesuai zona outlet (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`).
3. **Kiosk check-in mandiri (`studio-aroma.antrerapi.test`):** layar sentuh besar di meja lobi yang membutuhkan target klik minimal `48x48px` dan kontras warna tinggi sesuai WCAG 2.2 AA. Tim kiosk tidak perlu membuat komponen pemilih baru ataupun meminta perubahan prop ukuran pada `@antrerapi/ui`; mereka cukup menarget `[data-state='selected']` lewat stylesheet lokal khusus kiosk.

Keuntungan arsitektural paling terasa ketika tim audit aksesibilitas menemukan bahwa tombol `End` sebelumnya melewatkan slot terakhir pada kondisi tertentu atau screen reader membutuhkan label `aria-label` tertentu. Insinyur platform cukup memperbaiki satu berkas primitif headless, menaikkan versi SemVer minor/patch setelah gate `validateDesignSystemPackageJson` dan suite pengujian keyboard hijau, lalu ketiga aplikasi tersebut menerima perbaikan perilaku secara serentak tanpa satu pun benturan visual atau pembengkakan ukuran bundle.

---

## Latihan

Seluruh latihan di bawah dilengkapi starter dan solusi referensi terverifikasi di subfolder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Kerjakan secara berurutan dan jalankan `pnpm test` di masing-masing folder latihan untuk mengonfirmasi hasil.

1. **[Dasar] `useToggleState` Controlled vs Uncontrolled** — Implementasikan hook `useToggleState` pada berkas `src/controllable.ts` yang menerima `open`, `defaultOpen`, dan `onOpenChange`. Pastikan komponen tetap aman pada mode uncontrolled (mengelola state internal sendiri sambil tetap memanggil `onOpenChange`) maupun mode controlled (mengikuti nilai `open` dari induk). Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
   - *Kriteria selesai:* Tes `test/controllable.test.ts` lulus dengan memverifikasi perubahan state internal dari `false` ke `true` pada mode uncontrolled sekaligus memanggil spy `onOpenChange(true)`.

2. **[Menengah] Primitif Polimorfik `Slot` (`asChild`)** — Implementasikan komponen `AsChildSlot` pada `src/as-child-slot.tsx` yang memvalidasi satu elemen React valid dan menggabungkan `className` serta atribut ARIA langsung ke elemen anak tanpa menambah elemen pembungkus DOM ekstra. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
   - *Kriteria selesai:* Tes `test/as-child-slot.test.tsx` lulus dengan menemukan elemen `link` bernama aksesibel `'Buka Antrean'` yang memiliki gabungan class persis `'base-btn link-style'` tanpa wrapper DOM tambahan.

3. **[Menengah] Navigasi Keyboard Roving Tabindex** — Tulis fungsi murni `computeNextRovingIndex` pada `src/roving-nav.ts` untuk menghitung indeks fokus berikutnya berdasarkan tombol `'ArrowLeft'`, `'ArrowRight'`, `'Home'`, dan `'End'`, termasuk penanganan kasus `total <= 0` mengembalikan `-1`. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
   - *Kriteria selesai:* Tes `test/roving-nav.test.ts` lulus dengan navigasi berputar mulus di kedua ujung daftar (`2 -> 0` untuk `ArrowRight` dan `0 -> 2` untuk `ArrowLeft` pada `total = 3`) serta lompatan tepat untuk `Home` (`0`) dan `End` (`2`).

4. **[Tantangan] Gate Konfigurasi Publishing Design System ESM** — Implementasikan fungsi pemeriksa `hasValidEsmExports` pada `src/publish-gate.ts` yang memastikan konfigurasi `package.json` memakai `"type": "module"`, `"sideEffects": false`, serta field `exports['.']` memiliki properti string `types` dan `import`. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).
   - *Kriteria selesai:* Tes `test/publish-gate.test.ts` lulus dengan mengembalikan `true` untuk konfigurasi ESM lengkap dan `false` untuk paket CommonJS atau konfigurasi tanpa `"sideEffects": false` dan `exports` valid.

---

## Ringkasan

- Arsitektur **Headless UI** memisahkan logika interaksi, state, dan aksesibilitas keyboard yang stabil dari styling visual yang sering berubah, sehingga satu primitif `@antrerapi/ui` aman dipakai lintas konsol, widget, dan kiosk.
- Hook `useControllableState` menyatukan mode **controlled** dan **uncontrolled** dengan satu sumber kebenaran per render dan tetap meneruskan callback `onChange` pada kedua mode.
- Pola polimorfik **`Slot` (`asChild`)** menggantikan prop `as` klasik yang rentan konflik tipe generic; pastikan selalu memvalidasi elemen tunggal, menggabungkan `className`, serta merangkai event handler seperti `onClick` tanpa menimpa handler milik anak.
- Atribut **`data-state`** menyediakan kontrak status visual deklaratif yang netral framework, sementara pola **roving tabindex** menjaga tepat satu tab stop di dalam grup kontrol dengan navigasi `ArrowLeft`, `ArrowRight`, `Home`, dan `End`.
- Paket design system siap produksi wajib memakai `"type": "module"`, `"sideEffects": false` (atau whitelist file CSS), `exports` dengan kondisi **`"types"` di urutan paling atas** sebelum `"import"`, serta mendeklarasikan `react` dan `react-dom` di `peerDependencies`.
- Saat memigrasikan UI kit legacy penuh prop boolean dan `forwardRef`, lakukan secara bertahap lewat subpath berdampingan dan adapter perilaku sebelum memutus kompatibilitas lama.

---

## Referensi resmi

- [Radix UI — Composition (`asChild`)](https://www.radix-ui.com/primitives/docs/guides/composition)
- [Node.js Docs — Package `exports`](https://nodejs.org/api/packages.html#exports)
- [W3C WAI-ARIA APG — Radio Group Pattern (Roving Tabindex)](https://www.w3.org/WAI/ARIA/apg/patterns/radio/)
- [React Docs — `cloneElement`](https://react.dev/reference/react/cloneElement)
- [TypeScript Handbook — Module Resolution `bundler`](https://www.typescriptlang.org/tsconfig/#moduleResolution)
- [MDN Web Docs — Using `data-*` attributes](https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/Use_data_attributes)

---

## Checkpoint capstone

- [x] Pola komponen UI aksesibel, strict TypeScript, dan kesiapan publishing design system terverifikasi pada [Capstone AntreRapi Milestone M1–M5](../../capstone-saas-booking-console/README.md).
- [ ] Audit `package.json` paket `@antrerapi/ui` di lingkungan kerja Anda memakai `validateDesignSystemPackageJson` (pastikan `"type": "module"`, `"sideEffects": false`, urutan `"types"` sebelum `"import"`, dan `peerDependencies` React >= 19).
- [ ] Rancang dan uji penambahan helper `composeRefs` pada `SlotPicker` agar fokus keyboard roving tabindex tetap berpindah saat mode `asChild` diaktifkan.

---

← [Modul 29 · Migrasi Codebase React Legacy ke Vite 8 & React 19](../29-migrasi-codebase-react-legacy-ke-vite-dan-react-19/README.md) · [Capstone · SaaS Booking Console (AntreRapi)](../../capstone-saas-booking-console/README.md) →
