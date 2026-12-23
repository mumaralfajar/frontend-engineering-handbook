# Modul 06 · Forms & validasi kompleks

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±5 jam · **Prasyarat:** [Modul 05 · Routing & navigasi](../05-routing-dan-navigasi/README.md), Node.js `>= 26`, dan pnpm `>= 10`

Form di konsol operasional seperti **AntreRapi Console** (`PT Antre Rapi Nusantara`, domain tenant fiktif `*.antrerapi.test`) jauh melampaui dua kotak input login sederhana. Resepsionis di meja depan mengisi wizard booking bertahap, menambah atau menghapus layanan tambahan secara dinamis, menghitung uang muka (DP) dalam bilangan bulat rupiah (`BR-02`), memilih zona waktu outlet (`BR-03`), sekaligus menjaga agar klik ganda pada jaringan lambat tidak memicu booking rangkap (`BR-04`). Di sisi aksesibilitas, setiap kegagalan validasi wajib mengarahkan pembaca layar dan fokus keyboard secara deterministik ke ringkasan kesalahan atau input invalid pertama agar operasional tetap cepat dan inklusif.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membedakan pendekatan [controlled vs uncontrolled component](../../../05-lampiran/glosarium.md#controlled-vs-uncontrolled) (`FormData` + ref) serta memilih antara **React 19 [Form Actions](../../../05-lampiran/glosarium.md#form-actions)** dan **React Hook Form 7 + [Zod](../../../05-lampiran/glosarium.md#zod) 4** berdasarkan kompleksitas interaksi dan aturan bisnis.
2. Membangun **accessible error summary** yang memenuhi standar [WCAG](../../../05-lampiran/glosarium.md#wcag) AA dan [ARIA](../../../05-lampiran/glosarium.md#aria) (`role="alert"`, `tabIndex={-1}`, `aria-invalid`, `aria-describedby`) serta memindahkan fokus keyboard secara terprogram saat validasi gagal.
3. Mengimplementasikan **React 19 Form Actions** memakai `useActionState` dan `useFormStatus` (di dalam komponen tombol anak) lengkap dengan [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) per pengiriman dan alur pemulihan `409 Conflict` berformat [Problem Details (RFC 9457)](../../../05-lampiran/glosarium.md#problem-details).
4. Merancang **multi-step wizard** dengan validasi parsial per langkah (`trigger()`), **dynamic field arrays** (`useFieldArray`), dan validasi lintas field (`.superRefine()`) yang menjaga integritas nominal integer rupiah (`BR-02`) dan rentang jam layanan.
5. Menguji seluruh alur interaksi form — status pending, pemulihan konflik slot, penambahan/penghapusan baris dinamis, navigasi langkah wizard, dan perpindahan fokus — menggunakan Vitest 5 dan Testing Library berbasis peran aksesibilitas.
6. Membaca dan memigrasi pola form legacy berbasis Class Component, `forwardRef`, `prop-types`, Formik, Redux Form, atau konfigurasi Create React App / Webpack ke arsitektur React 19 + TypeScript 7 modern.

---

## Konsep

### Masalah yang diselesaikan

Validasi form di aplikasi SaaS operasional melampaui pemeriksaan string kosong. Saat tenant seperti `salon-melati.antrerapi.test` memproses puluhan reservasi per jam, empat masalah klasik langsung muncul bila arsitektur form dirancang seadanya:

- **Performa render:** Menyimpan setiap ketikan form berbelasan field ke `useState` di komponen induk memaksa React me-render ulang seluruh subtree form di tiap tombol, memicu input lag pada tablet meja kasir.
- **State wizard & aturan lintas field:** Membongkar DOM Langkah 1 saat pindah ke Langkah 2 menghapus nilai input uncontrolled ketika pengguna menekan Kembali. Tanpa satu skema kebenaran tunggal, UI mudah meloloskan kombinasi mustahil seperti DP melebihi total tagihan atau jam selesai mendahului jam mulai.
- **Aksesibilitas & fokus keyboard:** Error yang tersembunyi di luar viewport tanpa pengumuman pembaca layar membuat aplikasi gagal memenuhi standar [WCAG](../../../05-lampiran/glosarium.md#wcag) AA.
- **Konkurensi jaringan:** Klik ganda saat jaringan toko tersendat dapat mengirim mutasi identik dua kali. Tanpa penguncian pending, [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key), dan pemulihan `409 Conflict` berformat [Problem Details (RFC 9457)](../../../05-lampiran/glosarium.md#problem-details), sistem rawan menciptakan booking ganda (`BR-04`).

Diagram alir berikut merangkum kriteria keputusan arsitektur form di modul ini:

```mermaid
flowchart TD
    A["Input pengguna di form"] --> B{"Kompleksitas dan jumlah field"}
    B -->|"Aksi ringkas 1-3 field atau mutasi server"| C["React 19 Form Actions (useActionState + useFormStatus)"]
    B -->|"Wizard bertahap, field array, atau lintas field"| D["React Hook Form 7 + Zod 4 (zodResolver)"]
    C --> E["Idempotency-Key dan ProblemDetails RFC 9457"]
    D --> F["trigger per langkah dan superRefine lintas field"]
    E --> G["Accessible error summary dan manajemen fokus"]
    F --> G
```

Pembedaan ini krusial: Form Actions memangkas boilerplate pada mutasi ringkas, sedangkan React Hook Form 7 + Zod 4 unggul untuk skema bersarang, array dinamis, dan validasi parsial per langkah.

### Mental model: Controlled vs Uncontrolled & `FormData`

Setiap elemen `<input>`, `<select>`, dan `<textarea>` memiliki state internal di dalam DOM browser. Pilihan controlled vs uncontrolled menentukan siapa sumber kebenaran atas nilai tersebut selama pengguna mengetik.

Pada **controlled component**, React memegang sumber kebenaran melalui `value` dan `onChange`. Setiap ketikan memicu pembaruan state dan re-render, cocok ketika UI perlu bereaksi sinkron di setiap karakter. Pada **uncontrolled component**, DOM memegang nilai terkini dan React membacanya saat submit lewat `new FormData(event.currentTarget)` atau ref, sehingga hemat memori dan selaras dengan fitur autofill browser.

AntreRapi Console memadukan keduanya secara pragmatis. Di `QuickCheckinForm`, `bookingCode` bersifat uncontrolled (`defaultValue="AR-2026-041"`) karena hanya dibaca saat submit, sedangkan `slotTime` bersifat controlled dengan `useState('10:00')` agar klik tombol slot alternatif di banner konflik `409` langsung memperbarui `<select>`. Di `BookingWizardForm`, seluruh field bersifat uncontrolled berbasis ref melalui React Hook Form, sementara hanya `serviceId` dan `addons` yang diamati lewat `watch()` untuk menghitung subtotal langsung.

```tsx
// Pola ringan tanpa dependency eksternal untuk form aksi sederhana
function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const bookingCode = String(data.get('bookingCode') ?? '').trim();
  const notes = String(data.get('notes') ?? '').trim();
  // Validasi lalu kirim payload...
}
```

Aturan praktisnya sederhana: biarkan DOM bekerja secara uncontrolled selama tidak ada kebutuhan sinkronisasi UI per ketikan. Naikkan hanya field yang memang menggerakkan elemen UI lain ke mekanisme controlled atau langganan terisolasi (`watch`).

### Manajemen fokus & aksesibilitas form (`WCAG` AA)

Form yang secara visual tampak rapi tetap gagal di lapangan bila tidak dapat dioperasikan sepenuhnya memakai keyboard dan pembaca layar. Validasi bawaan HTML5 memang menyediakan popup native browser, tetapi tampilannya tidak seragam lintas sistem operasi, sulit diuji secara deterministik, dan sering kali kurang ramah bagi pengguna teknologi bantu. Oleh karena itu, modul ini memasang atribut `noValidate` pada elemen `<form>` dan membangun mekanisme validasi serta pengumuman kesalahan yang terkendali penuh oleh aplikasi.

Ada tiga pilar aksesibilitas yang saling melengkapi ketika validasi gagal:

1. **Tautan semantik di tingkat field.** Setiap elemen `<label>` terhubung ke kontrolnya melalui `htmlFor` dan `id`. Saat field memiliki error, pasang `aria-invalid={Boolean(error)}` agar pembaca layar mengumumkan bahwa nilainya tidak valid. Hubungkan juga kontrol dengan teks pesan errornya memakai `aria-describedby` yang mengarah ke `id` elemen pesan error tersebut, sehingga pengguna langsung mendengar alasan kegagalan saat fokus masuk ke input.
2. **Error summary sebagai titik jangkar (`role="alert"`, `tabIndex={-1}`).** Pada form panjang atau wizard, meletakkan pesan merah kecil di dekat input tidak cukup karena pengguna mungkin berada di bagian bawah halaman saat menekan tombol simpan. Sebuah kontainer ringkasan kesalahan dengan `role="alert"` membuat pembaca layar segera membacakan daftar kesalahan tanpa mengganggu urutan fokus alami. Menambahkan `tabIndex={-1}` membuat kontainer tersebut dapat menerima fokus lewat kode (`errorSummaryRef.current?.focus()`), meskipun tidak ikut berhenti saat pengguna menekan tombol Tab secara normal.
3. **Navigasi lompat langsung ke field invalid.** Di dalam error summary, tampilkan setiap pesan kesalahan sebagai tombol (`type="button"`) yang memanggil `setFocus(fieldName)` (atau `ref.current?.focus()` untuk form manual). Dengan cara ini, resepsionis tidak perlu menggulir mencari field yang bermasalah — satu ketukan Enter langsung mendaratkan kursor ke input target.

Perhatikan satu detail halus dalam siklus hidup React terkait pemindahan fokus: kita tidak bisa langsung memanggil `errorSummaryRef.current?.focus()` di dalam fungsi handler submit tepat setelah `setErrors(...)` atau gagal validasi, karena elemen error summary tersebut baru di-mount pada siklus render berikutnya. Solusi yang bersih adalah menyimpan penanda seperti `focusSummaryNonce` (`useState(0)`) yang dinaikkan setiap kali validasi gagal — termasuk bila pengguna gagal untuk kedua kalinya secara berturut-turut dengan jumlah error yang sama — lalu memanggil `.focus()` di dalam `useEffect` setelah React selesai meng-commit DOM.

```tsx
useEffect(() => {
  if (focusSummaryNonce > 0 && errorList.length > 0) {
    errorSummaryRef.current?.focus();
  }
}, [focusSummaryNonce, errorList.length]);
```

Untuk hasil yang sukses, gunakan `role="status"` (live region sopan / `polite`) alih-alih `role="alert"` (`assertive`). Perbedaan ini menjaga agar keberhasilan penyimpanan tidak memotong pembacaan layar secara agresif seperti halnya pesan kegagalan atau bentrokan jadwal.

### React 19 Form Actions (`useActionState` & `useFormStatus`)

Sebelum React 19, setiap mutasi form sederhana memaksa pengembang menulis pola berulang: satu `useState` untuk status loading, satu `useState` untuk pesan error, satu `useState` untuk hasil sukses, blok `try/catch/finally` manual, dan `event.preventDefault()`. React 19 menyederhanakan alur tersebut dengan dukungan asli fungsi sinkron maupun asinkron pada prop `action` milik elemen `<form>`. Di proyek SPA berbasis Vite 8 ini kita memanfaatkan Client Form Actions; bila nantinya Anda menggunakan meta-framework seperti Next.js App Router, pola hook yang sama berpasangan dengan [Server Actions](../../../05-lampiran/glosarium.md#server-actions).

Dua hook utama menjadi tulang punggung pola ini:

- **`useActionState(actionFn, initialState)`** (diimpor dari `'react'`). Hook ini menerima fungsi asinkron `(prevState, formData) => nextState` serta state awal, lalu mengembalikan tuple `[state, formAction, isPending]`. Saat pengguna menekan tombol submit, React membungkus pemanggilan `actionFn` di dalam transition, membentuk objek `FormData` secara otomatis dari seluruh input bernama (`name`) di dalam `<form>`, dan memperbarui `state` begitu Promise selesai. Karena `actionFn` berjalan sebagai transition, UI tetap responsif selama permintaan jaringan berlangsung.
- **`useFormStatus()`** (diimpor dari `'react-dom'`). Hook ini membaca status form induk terdekat dalam bentuk objek `{ pending, data, method, action }`. Secara internal, React memelihara konteks status form hanya untuk **subtree di dalam** `<form>`. Itulah sebabnya `useFormStatus()` wajib dipanggil di dalam komponen anak — misalnya `SubmitCheckinButton` — yang di-render sebagai turunan `<form>`, bukan di komponen yang me-render elemen `<form>` itu sendiri.

Kelebihan desain ini terlihat nyata ketika digabungkan dengan **`Idempotency-Key`** (`BR-04`) dan pemulihan **`409 Conflict` RFC 9457**. Mari kita telusuri urutan eksekusinya saat dua resepsionis berebut slot pukul `10:00`:

```mermaid
sequenceDiagram
    participant U as Resepsionis
    participant F as QuickCheckinForm
    participant B as SubmitCheckinButton
    participant A as Endpoint Check-in

    U->>F: Klik Konfirmasi check-in (slot 10:00)
    F->>B: pending = true (tombol dinonaktifkan)
    F->>A: POST check-in + Idempotency-Key K1
    A-->>F: 409 Conflict ProblemDetails + slot alternatif 10:30
    F->>F: Rotasi Idempotency-Key menjadi K2
    F->>U: Tampilkan banner alert + tombol Pakai slot 10:30
    U->>F: Klik Pakai slot 10:30 lalu Konfirmasi check-in
    F->>A: POST check-in + Idempotency-Key K2
    A-->>F: 200 OK Check-in berhasil
    F->>F: Rotasi Idempotency-Key menjadi K3
    F->>U: Tampilkan banner status sukses
```

Alur rotasi `Idempotency-Key` perlu dipahami dengan cermat. Selama request pertama masih `pending`, kunci `K1` tidak boleh berubah dan tombol submit dinonaktifkan sehingga tidak ada dua permintaan dengan muatan berbeda melesat bersamaan. Begitu server mengembalikan respons final — baik sukses maupun konflik `409` yang menuntut pengguna memilih slot baru — kita langsung memanggil `setIdempotencyKey(crypto.randomUUID())` agar pengiriman percobaan berikutnya benar-benar diidentifikasi sebagai niat mutasi baru (`K2`). Jika sebaliknya yang terjadi adalah kegagalan validasi lokal sebelum request jaringan berangkat (misalnya `bookingCode` kurang dari 3 karakter), kita tidak merotasi kunci karena request sebelumnya belum pernah menyentuh server.

Perhatikan pula struktur payload `ProblemDetails` sesuai RFC 9457: selain properti standar `type`, `title`, `status`, dan `detail`, kita bisa menyertakan properti ekstensi domain seperti `alternativeSlots`. Dengan begitu, error konflik bukan lagi jalan buntu berupa string teks mentah, melainkan pemicu pemulihan satu klik bagi operasional outlet.

### React Hook Form 7 + Zod 4 (Arsitektur, isolasi render, dan tipe ketat)

Untuk form operasional berskala menengah hingga besar seperti wizard reservasi, kombinasi **React Hook Form 7** (`useForm`, `useFieldArray`) dan **Zod 4** (`zodResolver` dari `@hookform/resolvers/zod`) menawarkan keseimbangan terbaik antara ergonomics TypeScript 7 strict, kinerja render, dan ketegasan validasi.

Secara internal, React Hook Form menyimpan referensi elemen input yang didaftarkan melalui `register('namaField')` di dalam sebuah objek mutable ref internal. Perubahan ketikan pengguna tidak otomatis memicu `setState` pada komponen form. Hanya komponen atau bagian yang secara eksplisit membaca `formState.errors` atau memanggil `watch()` yang akan di-render ulang. Pada `BookingWizardForm`, hal ini menjaga interaksi ketikan pada `customerName` dan `customerPhone` tetap mulus tanpa me-render ulang seluruh katalog layanan tambahan di Langkah 1.

Di sisi validasi, **Zod 4** membawa perubahan penting dibandingkan Zod 3 yang sering membingungkan tim yang baru melakukan upgrade:

- **Satu properti `{ error: '...' }`.** Pada Zod 3, Anda harus membedakan `required_error`, `invalid_type_error`, dan `message` di berbagai tempat. Zod 4 menyatukan seluruh kustomisasi pesan error menjadi satu properti `{ error: '...' }` yang ringkas dan konsisten.
- **Keselarasan tipe input dan output untuk angka.** Hindari menggunakan `z.coerce.number()` jika Anda tidak ingin tipe input skema melebar menjadi `unknown` di bawah `zodResolver` dengan TypeScript 7 `strict`. Lebih aman mendaftarkan input HTML bertipe `number` memakai `{ valueAsNumber: true }` pada `register('dpRupiah', { valueAsNumber: true })` lalu memvalidasinya dengan `z.number().int().min(0)`. Jika pengguna mengosongkan input angka, browser menghasilkan `NaN`, yang secara otomatis ditolak oleh `z.number()` dengan pesan error terstruktur Anda.
- **Aturan bisnis lintas field lewat `.superRefine()`.** Aturan seperti "uang muka tidak boleh melebihi total tagihan (`serviceId` + seluruh `addons`)" (`BR-02`) dan "jam selesai harus lebih besar daripada jam mulai" tidak dapat dinyatakan di satu field secara terisolasi. Metode `.superRefine((data, ctx) => { ... })` di tingkat objek utama memungkinkan kita menghitung nilai turunan lalu memanggil `ctx.addIssue({ code: 'custom', path: ['dpRupiah'], message: '...' })` agar pesan kesalahan langsung menempel ke field spesifik di `errors.dpRupiah` — bukan melayang sebagai error global tanpa target fokus.

Menariknya, seluruh angka uang di AntreRapi Console disimpan sebagai bilangan bulat (integer) rupiah, misalnya `120000` untuk `Rp 120.000`, dan tidak pernah menggunakan angka desimal atau string berformat sebagai nilai internal. Saat ditampilkan kepada pengguna, angka bulat tersebut melewati `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`. Dengan `.int()` di skema Zod 4, input desimal seperti `50000.5` langsung ditolak di batas masuk form sebelum pernah menyentuh perhitungan subtotal.

### Multi-step wizard & dynamic field arrays (`useFieldArray`)

Wizard booking bertahap memiliki satu jebakan konseptual penting: bagaimana memvalidasi hanya field yang relevan pada Langkah 1 tanpa memicu pesan error merah untuk field Langkah 2 yang belum sempat dilihat pengguna?

Jawabannya terletak pada dua teknik yang bekerja berdampingan di React Hook Form:

1. **Satu instance `useForm` dengan DOM langkah dipertahankan.** Alih-alih me-render `<Step1 />` atau `<Step2 />` secara kondisional (`step === 1 ? ... : ...`), bungkus masing-masing langkah dengan `<div hidden={step !== 1}>` dan `<div hidden={step !== 2}>` (dengan `shouldUnregister: false`). Node `<input>` uncontrolled tetap hidup di DOM sehingga nilai input dan baris layanan tambahan tetap utuh saat pengguna menekan Kembali.
2. **Validasi parsial memakai `trigger(fieldNames)`.** Saat pengguna mengklik tombol "Lanjut ke data pelanggan", kita memanggil `await trigger(['serviceId', 'addons', 'dpRupiah'])`. React Hook Form hanya menjalankan resolusi error untuk ketiga jalur tersebut. Jika validasi lulus, state `step` naik menjadi `2`. Jika gagal, kita tetap berada di Langkah 1 dan menaikkan `focusSummaryNonce` agar fokus berpindah ke error summary.

Untuk daftar layanan tambahan dinamis, `useFieldArray({ control, name: 'addons' })` menyediakan `fields`, `append`, dan `remove`. Penggunaan `key={field.id}` sangat krusial karena React Hook Form membuat `field.id` stabil per item, sehingga menghapus baris di tengah tidak mengacaukan nilai DOM atau pemetaan error `errors.addons[index]`. Karena seluruh data tersimpan rapi dalam satu objek `BookingWizardValues`, pola ini juga mudah dikembangkan jika kelak Anda membutuhkan draf `sessionStorage`.

### Legacy Bridge Note

Tim frontend yang memelihara repositori React berumur panjang (kelahiran era 2016–2023) hampir pasti masih menemukan pola form generasi lama yang perlu dipahami sebelum dimigrasi bertahap ke React 19 + TypeScript 7 + Vite 8:

| Pola Legacy | Ciri Khas Kode Lama | Padanan Modern (React 19 + RHF 7 + Zod 4) |
|---|---|---|
| **Class Component + `createRef` + `componentDidMount`** | State form disimpan di `this.state`, nilai input dibaca satu per satu dari `this.inputRef.current.value`, dan nilai default di-fetch di `componentDidMount`. | Function Component dengan `<form action={formAction}>` + `useActionState`, atau `useForm` dengan `defaultValues` yang di-pass sebagai props. |
| **`forwardRef` pada input kustom** | Komponen wrapper input harus dibungkus `React.forwardRef((props, ref) => ...)` agar `register()` atau pemindahan fokus berfungsi. | Di React 19, `ref` adalah prop biasa pada function component sehingga `forwardRef` tidak lagi dibutuhkan untuk komponen baru. |
| **`prop-types` untuk validasi runtime** | Validasi tipe props form dan opsi dropdown diperiksa memakai `PropTypes.shape(...)` hanya saat mode development. | TypeScript 7 `strict` mengunci kontrak statis saat kompilasi, sementara Zod 4 memvalidasi data dinamis dari input pengguna maupun respons jaringan saat runtime. |
| **Formik (`<Formik>`, `withFormik`) + Yup** | Seluruh field dikontrol per ketikan dan skema Yup terpisah dari tipe TypeScript sehingga rawan tidak sinkron. | Migrasi bertahap ke `useForm` + `zodResolver` dengan satu sumber kebenaran tipe lewat `z.infer<typeof schema>`. |
| **Redux Form / `connect` store global** | Setiap ketikan men-dispatch action Redux ke store global sehingga aplikasi terasa berat di layar daftar besar. | Turunkan state form ke lokal (`useForm` atau `useActionState`). Biarkan store global hanya memegang state lintas halaman yang memang dibagi. |
| **Setup Create React App / Webpack lama** | Build lambat, polyfill berlebihan, serta konfigurasi plugin manual untuk TypeScript dan test runner terpisah. | Vite 8 dengan `@vitejs/plugin-react` dan Vitest 5 yang berbagi satu file konfigurasi (`vite.config.ts`) berlingkungan `happy-dom`. |

Satu prinsip migrasi yang aman di production adalah **strangler fig per form**: jangan membongkar seluruh form aplikasi dalam satu pull request raksasa. Mulailah dari satu form kecil seperti check-in cepat dengan React 19 Form Actions, lalu pindahkan wizard kompleks satu per satu ke React Hook Form 7 + Zod 4 sambil memastikan kontrak pengujian perilaku tetap lulus.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m06-forms-validation`) menampilkan dua komponen utama konsol **AntreRapi** (`salon-melati.antrerapi.test`): `QuickCheckinForm` berbasis React 19 Form Actions dan `BookingWizardForm` berbasis React Hook Form 7 + Zod 4. Seluruh kode disusun memakai TypeScript 7 strict (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, dan `erasableSyntaxOnly`) di atas Vite 8 dan diuji dengan Vitest 5 berlingkungan `happy-dom`.

### Langkah 1 · Skema Zod 4 dan utilitas bisnis AntreRapi

Langkah pertama adalah memisahkan seluruh aturan bisnis, katalog layanan, pemformatan Rupiah, dan masking PII dari komponen UI ke dalam modul skema murni. Pemisahan ini memudahkan pengujian unit, memungkinkan skema yang sama dibagikan ulang di backend atau layer validasi API nanti, serta menjaga komponen React tetap fokus pada interaksi dan aksesibilitas.

Perhatikan bagaimana `bookingWizardSchema` menggunakan sintaks `{ error: '...' }` khas Zod 4, mewajibkan integer rupiah untuk `priceRupiah` dan `dpRupiah` (`BR-02`), memvalidasi enum zona waktu IANA Indonesia (`BR-03`), lalu menerapkan dua aturan lintas field di dalam `.superRefine()`.

```ts
// File: src/schemas/booking-schema.ts
import { z } from 'zod';

export type OutletTimeZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

export interface ServiceOption {
  id: string;
  label: string;
  basePriceRupiah: number;
}

export const SERVICE_CATALOG: readonly ServiceOption[] = [
  { id: 'svc-potong-cuci', label: 'Potong & Cuci Premium', basePriceRupiah: 120000 },
  { id: 'svc-creambath', label: 'Creambath Aromaterapi', basePriceRupiah: 185000 },
  { id: 'svc-konsultasi', label: 'Konsultasi Perawatan Kulit', basePriceRupiah: 250000 },
];

export function getServiceBasePrice(serviceId: string): number {
  const found = SERVICE_CATALOG.find((item) => item.id === serviceId);
  return found ? found.basePriceRupiah : 0;
}

export function calculateTotalRupiah(
  serviceId: string,
  addons: ReadonlyArray<{ priceRupiah: number }>,
): number {
  const base = getServiceBasePrice(serviceId);
  const addonSum = addons.reduce(
    (sum, item) => sum + (Number.isFinite(item.priceRupiah) ? item.priceRupiah : 0),
    0,
  );
  return base + addonSum;
}

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function maskPhoneNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 8) {
    return rawPhone;
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

const addonItemSchema = z.object({
  name: z
    .string({ error: 'Nama layanan tambahan wajib diisi.' })
    .trim()
    .min(2, { error: 'Nama layanan tambahan minimal 2 karakter.' }),
  priceRupiah: z
    .number({ error: 'Harga layanan tambahan harus berupa angka rupiah.' })
    .int({ error: 'Harga rupiah harus bilangan bulat tanpa desimal.' })
    .min(10000, { error: 'Harga layanan tambahan minimal Rp10.000.' }),
});

export const bookingWizardSchema = z
  .object({
    serviceId: z.string({ error: 'Pilih layanan utama.' }).min(1, {
      error: 'Layanan utama wajib dipilih.',
    }),
    addons: z.array(addonItemSchema),
    dpRupiah: z
      .number({ error: 'Nominal uang muka (DP) harus berupa angka.' })
      .int({ error: 'Uang muka (DP) harus bilangan bulat rupiah.' })
      .min(0, { error: 'Uang muka (DP) tidak boleh negatif.' }),
    customerName: z
      .string({ error: 'Nama pelanggan wajib diisi.' })
      .trim()
      .min(2, { error: 'Nama pelanggan minimal 2 karakter.' }),
    customerPhone: z
      .string({ error: 'Nomor telepon wajib diisi.' })
      .trim()
      .regex(/^08\d{8,11}$/, {
        error: 'Nomor telepon harus diawali 08 dan berisi 10–13 digit.',
      }),
    outletTimeZone: z.enum(['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'], {
      error: 'Zona waktu outlet tidak valid.',
    }),
    startMinute: z
      .number({ error: 'Jam mulai wajib berupa angka menit.' })
      .int({ error: 'Jam mulai harus bilangan bulat.' })
      .min(540, { error: 'Outlet buka mulai 09:00 (540 menit).' })
      .max(1200, { error: 'Jam mulai maksimal 20:00 (1200 menit).' }),
    endMinute: z
      .number({ error: 'Jam selesai wajib berupa angka menit.' })
      .int({ error: 'Jam selesai harus bilangan bulat.' })
      .min(570, { error: 'Jam selesai minimal 09:30 (570 menit).' })
      .max(1260, { error: 'Outlet tutup pukul 21:00 (1260 menit).' }),
  })
  .superRefine((data, ctx) => {
    const totalRupiah = calculateTotalRupiah(data.serviceId, data.addons);
    if (data.dpRupiah > totalRupiah) {
      ctx.addIssue({
        code: 'custom',
        path: ['dpRupiah'],
        message: `Uang muka (${formatRupiah(data.dpRupiah)}) melebihi total tagihan (${formatRupiah(totalRupiah)}).`,
      });
    }
    if (data.endMinute <= data.startMinute) {
      ctx.addIssue({
        code: 'custom',
        path: ['endMinute'],
        message: 'Jam selesai harus lebih besar dari jam mulai.',
      });
    }
  });

export type BookingWizardValues = z.infer<typeof bookingWizardSchema>;
```

Perhatikan penggunaan `Number.isFinite(item.priceRupiah)` di `calculateTotalRupiah`. Ketika pengguna sementara menghapus angka harga pada baris layanan tambahan, React Hook Form dengan `valueAsNumber: true` mengirim `NaN`. Tanpa penjagaan `Number.isFinite`, subtotal tampilan langsung berubah menjadi `RpNaN` alih-alih tetap menampilkan angka rupiah yang dapat dibaca.

### Langkah 2 · React 19 Form Actions untuk check-in cepat

Selanjutnya kita membangun `QuickCheckinForm`. Komponen ini sengaja menerima prop opsional `onSubmitCheckin` bertipe `SubmitCheckinFn` agar pengujian dapat menyuntikkan simulasi respons lambat dan bentrokan `409 Conflict` tanpa mengubah implementasi komponen. Saat dijalankan di browser tanpa prop tersebut, `defaultSubmitCheckin` mensimulasikan konflik pada slot `10:00` memakai URI fiktif `https://antrerapi.test/errors/slot-conflict`.

Amati penempatan `SubmitCheckinButton` sebagai komponen anak yang memanggil `useFormStatus()` di dalam `<form action={formAction}>`.

```tsx
// File: src/components/quick-checkin-form.tsx
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  alternativeSlots?: readonly string[];
}

export interface CheckinActionState {
  status: 'idle' | 'success' | 'conflict' | 'error';
  message: string;
  idempotencyKey?: string;
  problem?: ProblemDetails;
}

export interface CheckinPayload {
  bookingCode: string;
  slotTime: string;
  idempotencyKey: string;
}

export type SubmitCheckinFn = (payload: CheckinPayload) => Promise<
  | { ok: true; bookingCode: string; slotTime: string }
  | { ok: false; problem: ProblemDetails }
>;

export async function defaultSubmitCheckin(payload: CheckinPayload): Promise<
  | { ok: true; bookingCode: string; slotTime: string }
  | { ok: false; problem: ProblemDetails }
> {
  if (payload.slotTime === '10:00') {
    return {
      ok: false,
      problem: {
        type: 'https://antrerapi.test/errors/slot-conflict',
        title: 'Slot sudah terisi',
        status: 409,
        detail: `Slot ${payload.slotTime} untuk ${payload.bookingCode} baru saja diklaim resepsionis lain.`,
        alternativeSlots: ['10:30', '11:00'],
      },
    };
  }
  return { ok: true, bookingCode: payload.bookingCode, slotTime: payload.slotTime };
}

function SubmitCheckinButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Memproses check-in...' : 'Konfirmasi check-in'}
    </button>
  );
}

interface QuickCheckinFormProps {
  onSubmitCheckin?: SubmitCheckinFn;
}

const INITIAL_STATE: CheckinActionState = {
  status: 'idle',
  message: '',
};

export function QuickCheckinForm({
  onSubmitCheckin = defaultSubmitCheckin,
}: QuickCheckinFormProps) {
  const [slotTime, setSlotTime] = useState('10:00');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const [state, formAction] = useActionState<CheckinActionState, FormData>(
    async (_prevState, formData) => {
      const bookingCode = String(formData.get('bookingCode') ?? '').trim();
      const chosenSlot = String(formData.get('slotTime') ?? '').trim();
      const requestKey = String(formData.get('idempotencyKey') ?? '');

      if (bookingCode.length < 3) {
        return {
          status: 'error',
          message: 'Kode booking minimal 3 karakter.',
          idempotencyKey: requestKey,
        };
      }

      const result = await onSubmitCheckin({
        bookingCode,
        slotTime: chosenSlot,
        idempotencyKey: requestKey,
      });

      if (!result.ok) {
        setIdempotencyKey(crypto.randomUUID());
        return {
          status: 'conflict',
          message: result.problem.detail,
          idempotencyKey: requestKey,
          problem: result.problem,
        };
      }

      setIdempotencyKey(crypto.randomUUID());
      return {
        status: 'success',
        message: `Check-in ${result.bookingCode} berhasil pada slot ${result.slotTime}.`,
        idempotencyKey: requestKey,
      };
    },
    INITIAL_STATE,
  );

  return (
    <section className="panel" aria-labelledby="quick-checkin-title">
      <h2 id="quick-checkin-title">Check-in cepat (React 19 Form Actions)</h2>
      <p>
        Menggunakan <code>useActionState</code>, <code>useFormStatus</code>, dan{' '}
        <code>Idempotency-Key</code> per pengiriman (<code>BR-04</code>).
      </p>

      <form action={formAction} className="field-grid" noValidate>
        <input type="hidden" name="idempotencyKey" value={idempotencyKey} />

        <div className="field-row">
          <label htmlFor="checkin-booking-code">Kode booking</label>
          <input
            id="checkin-booking-code"
            name="bookingCode"
            defaultValue="AR-2026-041"
            required
          />
        </div>

        <div className="field-row">
          <label htmlFor="checkin-slot-time">Slot kedatangan (WIB)</label>
          <select
            id="checkin-slot-time"
            name="slotTime"
            value={slotTime}
            onChange={(event) => setSlotTime(event.target.value)}
          >
            <option value="10:00">10:00 (simulasi bentrok 409)</option>
            <option value="10:30">10:30 (tersedia)</option>
            <option value="11:00">11:00 (tersedia)</option>
          </select>
        </div>

        <div className="field-inline">
          <SubmitCheckinButton />
          <small>
            Kunci idempotensi aktif: <code>{idempotencyKey.slice(0, 8)}</code>
          </small>
        </div>
      </form>

      {state.status === 'conflict' && state.problem ? (
        <div className="conflict-banner" role="alert" style={{ marginTop: '1rem' }}>
          <strong>
            {state.problem.status} {state.problem.title}
          </strong>
          <p>{state.problem.detail}</p>
          {state.problem.alternativeSlots && state.problem.alternativeSlots.length > 0 ? (
            <div className="field-inline">
              <span>Pilih slot alternatif:</span>
              {state.problem.alternativeSlots.map((alt) => (
                <button
                  key={alt}
                  type="button"
                  className="secondary"
                  onClick={() => setSlotTime(alt)}
                >
                  Pakai slot {alt}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {state.status === 'error' ? (
        <div className="error-summary" role="alert" style={{ marginTop: '1rem' }}>
          {state.message}
        </div>
      ) : null}

      {state.status === 'success' ? (
        <div className="success-banner" role="status" style={{ marginTop: '1rem' }}>
          {state.message} (key: <code>{state.idempotencyKey?.slice(0, 8)}</code>)
        </div>
      ) : null}
    </section>
  );
}
```

### Langkah 3 · Wizard multi-step, dynamic field array, dan error summary

Pada `BookingWizardForm`, seluruh logika wizard dua langkah dirangkum dalam satu `useForm<BookingWizardValues>` dengan `zodResolver(bookingWizardSchema)`. Helper `collectErrors` meratakan struktur error bersarang — termasuk item di dalam `errors.addons` — menjadi array `ErrorEntry` datar agar mudah ditampilkan di dalam error summary dan diarahkan ke `setFocus`.

```tsx
// File: src/components/booking-wizard-form.tsx
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import {
  SERVICE_CATALOG,
  bookingWizardSchema,
  calculateTotalRupiah,
  formatRupiah,
  maskPhoneNumber,
  type BookingWizardValues,
} from '../schemas/booking-schema.ts';

interface ErrorEntry {
  fieldId: string;
  name: string;
  message: string;
}

function collectErrors(
  errors: ReturnType<typeof useForm<BookingWizardValues>>['formState']['errors'],
): ErrorEntry[] {
  const entries: ErrorEntry[] = [];
  if (errors.serviceId?.message) {
    entries.push({ fieldId: 'wizard-service', name: 'serviceId', message: errors.serviceId.message });
  }
  if (Array.isArray(errors.addons)) {
    errors.addons.forEach((addonErr, index) => {
      if (addonErr?.name?.message) {
        entries.push({
          fieldId: `addon-name-${index}`,
          name: `addons.${index}.name`,
          message: `Layanan tambahan #${index + 1}: ${addonErr.name.message}`,
        });
      }
      if (addonErr?.priceRupiah?.message) {
        entries.push({
          fieldId: `addon-price-${index}`,
          name: `addons.${index}.priceRupiah`,
          message: `Harga tambahan #${index + 1}: ${addonErr.priceRupiah.message}`,
        });
      }
    });
  }
  if (errors.dpRupiah?.message) {
    entries.push({ fieldId: 'wizard-dp', name: 'dpRupiah', message: errors.dpRupiah.message });
  }
  if (errors.customerName?.message) {
    entries.push({
      fieldId: 'wizard-customer-name',
      name: 'customerName',
      message: errors.customerName.message,
    });
  }
  if (errors.customerPhone?.message) {
    entries.push({
      fieldId: 'wizard-customer-phone',
      name: 'customerPhone',
      message: errors.customerPhone.message,
    });
  }
  if (errors.startMinute?.message) {
    entries.push({
      fieldId: 'wizard-start-minute',
      name: 'startMinute',
      message: errors.startMinute.message,
    });
  }
  if (errors.endMinute?.message) {
    entries.push({
      fieldId: 'wizard-end-minute',
      name: 'endMinute',
      message: errors.endMinute.message,
    });
  }
  return entries;
}

export function BookingWizardForm() {
  const [step, setStep] = useState<1 | 2>(1);
  const [submittedRecord, setSubmittedRecord] = useState<{
    values: BookingWizardValues;
    totalRupiah: number;
    idempotencyKey: string;
  } | null>(null);
  const [focusSummaryNonce, setFocusSummaryNonce] = useState(0);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const {
    register,
    control,
    handleSubmit,
    trigger,
    watch,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<BookingWizardValues>({
    resolver: zodResolver(bookingWizardSchema),
    mode: 'onSubmit',
    defaultValues: {
      serviceId: 'svc-potong-cuci',
      addons: [{ name: 'Tonic Kulit Kepala', priceRupiah: 35000 }],
      dpRupiah: 50000,
      customerName: '',
      customerPhone: '',
      outletTimeZone: 'Asia/Jakarta',
      startMinute: 600,
      endMinute: 660,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'addons',
  });

  const watchedServiceId = watch('serviceId');
  const watchedAddons = watch('addons');
  const totalRupiah = calculateTotalRupiah(watchedServiceId, watchedAddons);
  const errorList = collectErrors(errors);

  useEffect(() => {
    if (focusSummaryNonce > 0 && errorList.length > 0) {
      errorSummaryRef.current?.focus();
    }
  }, [focusSummaryNonce, errorList.length]);

  async function handleNextStep() {
    const step1Valid = await trigger(['serviceId', 'addons', 'dpRupiah']);
    if (step1Valid) {
      setStep(2);
      return;
    }
    setFocusSummaryNonce((n) => n + 1);
  }

  const onValidSubmit = handleSubmit(
    (values) => {
      const total = calculateTotalRupiah(values.serviceId, values.addons);
      setSubmittedRecord({
        values,
        totalRupiah: total,
        idempotencyKey: crypto.randomUUID(),
      });
    },
    () => {
      setFocusSummaryNonce((n) => n + 1);
    },
  );

  return (
    <section className="panel" aria-labelledby="booking-wizard-title">
      <h2 id="booking-wizard-title">
        Wizard booking bertahap (React Hook Form + Zod 4) — Langkah {step} dari 2
      </h2>

      {errorList.length > 0 ? (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          className="error-summary"
          aria-labelledby="wizard-error-summary-heading"
        >
          <strong id="wizard-error-summary-heading">
            Periksa {errorList.length} kesalahan input berikut:
          </strong>
          <ul>
            {errorList.map((err) => (
              <li key={err.fieldId}>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setFocus(err.name as keyof BookingWizardValues)}
                >
                  {err.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form onSubmit={onValidSubmit} className="field-grid" noValidate>
        <div className="field-grid" hidden={step !== 1}>
            <div className="field-row">
              <label htmlFor="wizard-service">Layanan utama</label>
              <select
                id="wizard-service"
                aria-invalid={Boolean(errors.serviceId)}
                {...register('serviceId')}
              >
                {SERVICE_CATALOG.map((svc) => (
                  <option key={svc.id} value={svc.id}>
                    {svc.label} ({formatRupiah(svc.basePriceRupiah)})
                  </option>
                ))}
              </select>
              {errors.serviceId?.message ? (
                <span className="field-error">{errors.serviceId.message}</span>
              ) : null}
            </div>

            <fieldset className="field-grid">
              <legend>Layanan tambahan dinamis</legend>
              {fields.map((field, index) => {
                const nameErr = errors.addons?.[index]?.name?.message;
                const priceErr = errors.addons?.[index]?.priceRupiah?.message;
                return (
                  <div key={field.id} className="addon-row">
                    <div className="field-row">
                      <label htmlFor={`addon-name-${index}`}>Nama tambahan #{index + 1}</label>
                      <input
                        id={`addon-name-${index}`}
                        aria-invalid={Boolean(nameErr)}
                        {...register(`addons.${index}.name`)}
                      />
                      {nameErr ? <span className="field-error">{nameErr}</span> : null}
                    </div>

                    <div className="field-row">
                      <label htmlFor={`addon-price-${index}`}>Harga (Rp)</label>
                      <input
                        id={`addon-price-${index}`}
                        type="number"
                        aria-invalid={Boolean(priceErr)}
                        {...register(`addons.${index}.priceRupiah`, { valueAsNumber: true })}
                      />
                      {priceErr ? <span className="field-error">{priceErr}</span> : null}
                    </div>

                    <button
                      type="button"
                      className="secondary"
                      onClick={() => remove(index)}
                      aria-label={`Hapus layanan tambahan #${index + 1}`}
                    >
                      Hapus
                    </button>
                  </div>
                );
              })}

              <div>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => append({ name: '', priceRupiah: 25000 })}
                >
                  + Tambah layanan tambahan
                </button>
              </div>
            </fieldset>

            <div className="field-row">
              <label htmlFor="wizard-dp">
                Uang muka / DP (Total saat ini: {formatRupiah(totalRupiah)})
              </label>
              <input
                id="wizard-dp"
                type="number"
                aria-invalid={Boolean(errors.dpRupiah)}
                aria-describedby={errors.dpRupiah ? 'wizard-dp-error' : undefined}
                {...register('dpRupiah', { valueAsNumber: true })}
              />
              {errors.dpRupiah?.message ? (
                <span id="wizard-dp-error" className="field-error">
                  {errors.dpRupiah.message}
                </span>
              ) : null}
            </div>

            <div>
              <button type="button" onClick={() => void handleNextStep()}>
                Lanjut ke data pelanggan
              </button>
            </div>
        </div>
        <div className="field-grid" hidden={step !== 2}>
            <div className="field-row">
              <label htmlFor="wizard-customer-name">Nama pelanggan</label>
              <input
                id="wizard-customer-name"
                aria-invalid={Boolean(errors.customerName)}
                aria-describedby={errors.customerName ? 'wizard-customer-name-err' : undefined}
                {...register('customerName')}
              />
              {errors.customerName?.message ? (
                <span id="wizard-customer-name-err" className="field-error">
                  {errors.customerName.message}
                </span>
              ) : null}
            </div>

            <div className="field-row">
              <label htmlFor="wizard-customer-phone">Nomor telepon pelanggan</label>
              <input
                id="wizard-customer-phone"
                aria-invalid={Boolean(errors.customerPhone)}
                aria-describedby={errors.customerPhone ? 'wizard-customer-phone-err' : undefined}
                placeholder="081234567890"
                {...register('customerPhone')}
              />
              {errors.customerPhone?.message ? (
                <span id="wizard-customer-phone-err" className="field-error">
                  {errors.customerPhone.message}
                </span>
              ) : null}
            </div>

            <div className="field-row">
              <label htmlFor="wizard-timezone">Zona waktu outlet</label>
              <select id="wizard-timezone" {...register('outletTimeZone')}>
                <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
                <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
                <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
              </select>
            </div>

            <div className="field-inline">
              <div className="field-row">
                <label htmlFor="wizard-start-minute">Menit mulai (contoh 600 = 10:00)</label>
                <input
                  id="wizard-start-minute"
                  type="number"
                  aria-invalid={Boolean(errors.startMinute)}
                  {...register('startMinute', { valueAsNumber: true })}
                />
                {errors.startMinute?.message ? (
                  <span className="field-error">{errors.startMinute.message}</span>
                ) : null}
              </div>

              <div className="field-row">
                <label htmlFor="wizard-end-minute">Menit selesai (contoh 660 = 11:00)</label>
                <input
                  id="wizard-end-minute"
                  type="number"
                  aria-invalid={Boolean(errors.endMinute)}
                  {...register('endMinute', { valueAsNumber: true })}
                />
                {errors.endMinute?.message ? (
                  <span className="field-error">{errors.endMinute.message}</span>
                ) : null}
              </div>
            </div>

            <div className="field-inline">
              <button type="button" className="secondary" onClick={() => setStep(1)}>
                Kembali ke layanan
              </button>
              <button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Menyimpan...' : 'Simpan booking'}
              </button>
            </div>
        </div>
      </form>

      {submittedRecord ? (
        <div className="success-banner" role="status" style={{ marginTop: '1rem' }}>
          <strong>Booking tersimpan</strong> — {submittedRecord.values.customerName} (
          {maskPhoneNumber(submittedRecord.values.customerPhone)}) · Total{' '}
          {formatRupiah(submittedRecord.totalRupiah)} · DP{' '}
          {formatRupiah(submittedRecord.values.dpRupiah)} ·{' '}
          {submittedRecord.values.outletTimeZone} · key:{' '}
          <code>{submittedRecord.idempotencyKey.slice(0, 8)}</code>
        </div>
      ) : null}
    </section>
  );
}
```

Perhatikan satu detail pada baris `<div className="field-grid" hidden={step !== 1}>`. Di CSS bawaan browser, aturan `display: grid` dari class `.field-grid` dapat menimpa atribut `hidden` bila stylesheet tidak mendefinisikan `[hidden] { display: none; }`. Di produksi, pastikan reset CSS Anda mempertahankan `[hidden] { display: none !important; }` agar langkah yang tidak aktif benar-benar tersembunyi secara visual sekaligus terlewat oleh navigasi keyboard.

### Langkah 4 · Merangkai komponen di shell aplikasi

Kedua komponen form dipasang berdampingan di `src/app.tsx` dengan informasi konteks tenant `salon-melati.antrerapi.test` dan zona waktu aktif `Asia/Jakarta` (WIB).

```tsx
// File: src/app.tsx
import { BookingWizardForm } from './components/booking-wizard-form.tsx';
import { QuickCheckinForm } from './components/quick-checkin-form.tsx';

export function App() {
  return (
    <main className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 06 Forms & Validasi Kompleks</h1>
        <p>Tenant aktif: salon-melati.antrerapi.test (WIB · Asia/Jakarta)</p>
      </header>
      <QuickCheckinForm />
      <BookingWizardForm />
    </main>
  );
}
```

Di `src/styles.css`, state kesalahan tidak mengandalkan class warna tambahan yang mudah lupa disinkronkan: selektor CSS `input[aria-invalid='true']` dan `select[aria-invalid='true']` mengikat langsung tampilan visual merah ke atribut aksesibilitas. Pola ini memastikan kontrak ARIA dan umpan balik visual selalu konsisten.

### Langkah 5 · Pengujian integrasi berbasis perilaku pengguna

Test di `test/forms-validation.test.tsx` menguji modul ini layaknya resepsionis sungguhan: mencari kontrol lewat label dan ARIA role, mengetik melalui `userEvent`, menahan Promise jaringan untuk memeriksa status `disabled` saat `pending`, memastikan dua pengiriman `QuickCheckinForm` memakai `Idempotency-Key` berbeda, serta memverifikasi `document.activeElement` benar-benar berpindah ke banner error summary.

```tsx
// File: test/forms-validation.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { BookingWizardForm } from '../src/components/booking-wizard-form.tsx';
import {
  QuickCheckinForm,
  type CheckinPayload,
  type ProblemDetails,
} from '../src/components/quick-checkin-form.tsx';

afterEach(() => {
  cleanup();
});

describe('Modul 06 · Forms & validasi kompleks', () => {
  it('menonaktifkan submit saat pending Form Action dan memulihkan 409 Conflict RFC 9457', async () => {
    const user = userEvent.setup();
    const receivedKeys: string[] = [];
    let releaseFirstRequest: (() => void) | undefined;

    const mockSubmit = (payload: CheckinPayload) => {
      receivedKeys.push(payload.idempotencyKey);
      if (payload.slotTime === '10:00') {
        return new Promise<
          { ok: true; bookingCode: string; slotTime: string } | { ok: false; problem: ProblemDetails }
        >((resolve) => {
          releaseFirstRequest = () =>
            resolve({
              ok: false,
              problem: {
                type: 'https://antrerapi.test/errors/slot-conflict',
                title: 'Slot sudah terisi',
                status: 409,
                detail: 'Slot 10:00 sudah dipakai.',
                alternativeSlots: ['10:30'],
              },
            });
        });
      }
      return Promise.resolve({
        ok: true as const,
        bookingCode: payload.bookingCode,
        slotTime: payload.slotTime,
      });
    };

    render(<QuickCheckinForm onSubmitCheckin={mockSubmit} />);

    const submitBtn = screen.getByRole('button', { name: 'Konfirmasi check-in' });
    await user.click(submitBtn);

    const pendingBtn = await screen.findByRole('button', { name: 'Memproses check-in...' });
    expect((pendingBtn as HTMLButtonElement).disabled).toBe(true);

    releaseFirstRequest?.();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('409 Slot sudah terisi');

    await user.click(screen.getByRole('button', { name: 'Pakai slot 10:30' }));
    await user.click(screen.getByRole('button', { name: 'Konfirmasi check-in' }));

    const success = await screen.findByRole('status');
    expect(success.textContent).toContain('Check-in AR-2026-041 berhasil pada slot 10:30');
    expect(receivedKeys).toHaveLength(2);
    expect(receivedKeys[0]).not.toBe(receivedKeys[1]);
  });

  it('menolak DP melebihi total tagihan dan memindahkan fokus ke error summary', async () => {
    const user = userEvent.setup();
    render(<BookingWizardForm />);

    const dpInput = screen.getByLabelText(/Uang muka \/ DP/i);
    await user.clear(dpInput);
    await user.type(dpInput, '500000');

    await user.click(screen.getByRole('button', { name: 'Lanjut ke data pelanggan' }));

    const summary = await screen.findByRole('alert');
    expect(summary.textContent).toContain('melebihi total tagihan');
    await waitFor(() => {
      expect(document.activeElement).toBe(summary);
    });
  });

  it('mendukung tambah/hapus field array dan menyelesaikan wizard multi-step', async () => {
    const user = userEvent.setup();
    render(<BookingWizardForm />);

    await user.click(screen.getByRole('button', { name: '+ Tambah layanan tambahan' }));
    const secondAddonName = screen.getByLabelText('Nama tambahan #2');
    await user.type(secondAddonName, 'Vitamin Rambut');

    await user.click(screen.getByRole('button', { name: 'Hapus layanan tambahan #2' }));
    expect(screen.queryByLabelText('Nama tambahan #2')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Lanjut ke data pelanggan' }));

    expect(await screen.findByLabelText('Nama pelanggan')).toBeTruthy();

    await user.type(screen.getByLabelText('Nama pelanggan'), 'Siti Rahma');
    await user.type(screen.getByLabelText('Nomor telepon pelanggan'), '081234568901');
    await user.click(screen.getByRole('button', { name: 'Simpan booking' }));

    const statusBanner = await screen.findByRole('status');
    expect(statusBanner.textContent).toContain('Siti Rahma (0812-****-8901)');
    expect(statusBanner.textContent).toContain('155.000');
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut dari root repositori untuk memasang dependency, menjalankan pengujian unit `kode/`, dan memverifikasi seluruh tujuh pemeriksaan otomatis modul termasuk `solusi/latihan-1` sampai `solusi/latihan-4`:

```powershell
cd 01-react/bagian-1-fondasi-framework/06-forms-dan-validasi-kompleks/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run build
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 06 React · Forms & Validasi Kompleks ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production Vite 8 + React Hook Form 7 + Zod 4 terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 06 React).
```

Pada langkah `pnpm test` di dalam `kode/`, seluruh 3 test pada `test/forms-validation.test.tsx` lulus tanpa error TypeScript maupun Vite.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Validasi form di browser hanya berfungsi demi umpan balik cepat dan aksesibilitas, bukan sebagai batas keamanan. Backend wajib memvalidasi ulang skema yang sama (termasuk aturan nominal integer rupiah `BR-02` dan batas waktu outlet `BR-03`), memverifikasi keunikan `Idempotency-Key` pada store atomik (`BR-04`), dan mengembalikan error terstruktur RFC 9457 (`application/problem+json`) ketika terjadi konflik slot `409`.

- **Pilih alat sesuai skala form:** Gunakan React 19 Form Actions (`useActionState` + `useFormStatus`) untuk mutasi ringkas 1–3 field (check-in, reschedule, batalkan antrean), dan gunakan React Hook Form 7 + Zod 4 untuk form wizard multi-step, `useFieldArray`, atau aturan lintas field kompleks.
- **Standarkan uang sebagai integer Rupiah:** Simpan seluruh harga layanan, tambahan, dan DP sebagai integer tanpa desimal (misalnya `155000`), validasi dengan `.int()` di Zod 4, lalu format khusus pada layer presentasi memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.
- **Simpan zona waktu IANA secara eksplisit:** Jangan pernah menebak zona waktu perangkat resepsionis. Sertakan field `outletTimeZone` (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) agar booking pada outlet Makassar atau Jayapura tidak bergeser satu hingga dua jam di konsol admin Jakarta.
- **Lindungi data pribadi (PII) pada UI konfirmasi dan log:** Nomor WhatsApp atau telepon pelanggan sebaiknya disamarkan memakai helper seperti `maskPhoneNumber()` (`0812-****-8901`) pada banner status atau log telemetri. Jangan pernah mengirimkan isi mentah `FormData` yang berisi PII ke tool pelacakan error.
- **Pindahkan fokus secara terprogram pada setiap kegagalan validasi:** Pasang `noValidate` pada `<form>`, hubungkan kontrol dengan `aria-invalid` dan `aria-describedby`, render error summary `role="alert"` (`tabIndex={-1}`), dan pastikan setiap entri di dalam summary menyediakan tombol lompat lewat `setFocus`.
- **Disiplinkan siklus `Idempotency-Key`:** Nonaktifkan tombol submit selama `pending === true` (via `useFormStatus`) agar klik ganda tidak memicu request paralel. Rotasi UUID hanya setelah server mengembalikan respons final (sukses atau error seperti `409 Conflict`).
- **Aktifkan aturan TypeScript 7 strict penuh:** Di `tsconfig.json`, aktifkan `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, dan `verbatimModuleSyntax` agar kesalahan akses array `errors.addons?.[index]` maupun ketidakcocokan properti opsional tertangkap sejak kompilasi.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Memanggil `useFormStatus()` di komponen yang sama dengan `<form action={formAction}>` akan selalu mengembalikan `pending: false`. Hook tersebut membaca konteks `<form>` induk terdekat sehingga wajib dipanggil di dalam **komponen anak** yang di-render di dalam elemen `<form>`.

### 1. Memanggil `useFormStatus()` di komponen induk `<form>`

```tsx
// Contoh salah — useFormStatus berada di luar anak <form>
function CheckinFormSalah({ actionFn }: { actionFn: (data: FormData) => Promise<void> }) {
  const { pending } = useFormStatus(); // Selalu false!
  return (
    <form action={actionFn}>
      <button type="submit" disabled={pending}>Konfirmasi check-in</button>
    </form>
  );
}
```

**Akibatnya:** Tombol submit tidak pernah masuk ke state nonaktif ketika permintaan jaringan berlangsung. Resepsionis yang tidak sabar pada koneksi lambat dapat menekan tombol berkali-kali dan memicu antrean ganda (`BR-04`).

```tsx
// Contoh benar — pindahkan useFormStatus ke komponen tombol anak
function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Memproses check-in...' : 'Konfirmasi check-in'}
    </button>
  );
}

function CheckinFormBenar({ actionFn }: { actionFn: (data: FormData) => Promise<void> }) {
  return (
    <form action={actionFn}>
      <SubmitButton />
    </form>
  );
}
```

### 2. Membongkar DOM step wizard dengan render kondisional

```tsx
// Contoh salah — unmount input langkah 1 saat pindah ke langkah 2
{step === 1 ? (
  <input {...register('serviceId')} />
) : (
  <input {...register('customerName')} />
)}
```

**Akibatnya:** Nilai input uncontrolled pada Langkah 1 hilang atau di-reset ke `defaultValues` saat pengguna menekan Kembali, serta baris layanan tambahan yang sudah diketik menjadi kosong secara tiba-tiba.

```tsx
// Contoh benar — pertahankan DOM kedua langkah menggunakan atribut hidden
<div hidden={step !== 1}>
  <input {...register('serviceId')} />
</div>
<div hidden={step !== 2}>
  <input {...register('customerName')} />
</div>
```

### 3. Memakai `index` array sebagai React `key` pada `useFieldArray`

```tsx
// Contoh salah — memakai index sebagai key
{fields.map((field, index) => (
  <div key={index}>
    <input {...register(`addons.${index}.name`)} />
    <button type="button" onClick={() => remove(index)}>Hapus</button>
  </div>
))}
```

**Akibatnya:** Ketika pengguna menghapus baris pertama dari tiga layanan tambahan, React mendaur ulang node DOM berdasarkan posisi indeks sehingga nilai ketikan dan pesan error bergeser ke baris yang salah.

```tsx
// Contoh benar — gunakan field.id stabil dari useFieldArray
{fields.map((field, index) => (
  <div key={field.id}>
    <input {...register(`addons.${index}.name`)} />
    <button type="button" onClick={() => remove(index)}>Hapus</button>
  </div>
))}
```

### 4. Memakai opsi error Zod 3 dan lupa `valueAsNumber` pada input angka

```ts
// Contoh salah — sintaks Zod 3 dan harga float
const schemaSalah = z.object({
  dpRupiah: z.number({ required_error: 'DP wajib diisi' }),
});
// Di JSX: <input type="number" {...register('dpRupiah')} /> -> mengirim string!
```

**Akibatnya:** Tipe Zod 4 menolak opsi `required_error`, input angka HTML mengirim string `'50000'` sehingga selalu gagal validasi `z.number()`, dan tanpa `.int()` nilai desimal seperti `50000.25` berisiko menimbulkan selisih pembulatan pada laporan kas (`BR-02`).

```ts
// Contoh benar — sintaks error Zod 4 dan integer rupiah
const schemaBenar = z.object({
  dpRupiah: z
    .number({ error: 'Nominal uang muka (DP) harus berupa angka.' })
    .int({ error: 'Uang muka (DP) harus bilangan bulat rupiah.' })
    .min(0, { error: 'Uang muka (DP) tidak boleh negatif.' }),
});
// Di JSX: <input type="number" {...register('dpRupiah', { valueAsNumber: true })} />
```

---

## Di dunia nyata

Pada konsol operasional SaaS booking multi-tenant seperti **AntreRapi Console**, jam sibuk akhir pekan adalah ujian nyata bagi arsitektur form. Satu outlet besar seperti `salon-melati.antrerapi.test` bisa memiliki tiga resepsionis yang mengakses jadwal yang sama secara bersamaan — dua di tablet meja depan lewat Wi-Fi dan satu di ponsel lewat jaringan seluler 4G yang sesekali tersendat.

Di situasi seperti itu, dua insiden sering muncul apabila form dibangun ala kadarnya. Pertama, resepsionis menekan tombol check-in saat koneksi melemah, layar tidak segera berubah, lalu tombol ditekan ulang dua kali hingga memicu tagihan ganda. Dengan React 19 `useActionState`, tombol anak berbasis `useFormStatus` yang langsung mengunci antarmuka, dan `Idempotency-Key` yang dipertahankan selama `pending`, risiko duplikasi ini turun drastis di sisi UI sebelum backend memvalidasi kunci tersebut. Kedua, dua resepsionis melihat slot pukul `10:00` masih kosong lalu sama-sama menekan simpan. Alih-alih menampilkan pesan generik "Terjadi kesalahan server", respons `409 Conflict` berformat RFC 9457 (`ProblemDetails`) dengan daftar `alternativeSlots` memungkinkan resepsionis segera menawarkan pukul `10:30` kepada pelanggan dalam satu klik.

Sementara itu, pada tenant yang memiliki beberapa cabang lintas Indonesia — misalnya kantor pusat di Jakarta (`Asia/Jakarta`), outlet di Bali (`Asia/Makassar`), dan cabang di Papua (`Asia/Jayapura`) — penggunaan skema Zod 4 tunggal untuk wizard reservasi memastikan nominal DP selalu integer rupiah (`BR-02`), zona waktu tidak pernah salah tebak (`BR-03`), serta perubahan aturan minimal harga layanan tambahan cukup diperbarui di satu tempat. Pola inilah yang menjadi fondasi kuat sebelum aplikasi terhubung ke API HTTP dan state server di Bagian II.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`, masing-masing merupakan proyek Vite 8 + Vitest 5 mandiri lengkap dengan `package.json`, `pnpm-lock.yaml`, `README.md`, dan suite test. Kerjakan secara berurutan untuk membangun intuisi dari form native paling ringan hingga wizard multi-step:

1. **[Dasar]** Bangun `CustomerContactForm` tanpa library form eksternal memakai `FormData` dan `useRef` di `solusi/latihan-1/`. Validasi nama minimal 2 karakter dan nomor WhatsApp Indonesia (`/^08\d{8,11}$/`), tampilkan ringkasan `role="alert"`, hubungkan `aria-invalid` serta `aria-describedby`, dan pindahkan fokus ke input invalid pertama.
   - *Kriteria selesai:* Saat tombol `Simpan kontak` diklik dalam kondisi kosong, elemen `role="alert"` menampilkan `Nama pelanggan minimal 2 karakter`, `document.activeElement` berada pada input `Nama pelanggan`, dan submit valid (`Dina`, `081234567890`) menampilkan `role="status"` berisi `Kontak Dina tersimpan.` serta lulus `pnpm test` di `solusi/latihan-1/`.
2. **[Menengah]** Implementasikan `RescheduleActionForm` di `solusi/latihan-2/` memakai React 19 `useActionState` dan `useFormStatus` di komponen tombol anak (`SubmitRescheduleButton`). Kirim `Idempotency-Key` UUID per pengiriman, rotasi UUID setelah respons selesai, dan tangani respons `409 Conflict` dengan tombol slot alternatif.
   - *Kriteria selesai:* Tombol submit dinonaktifkan saat `pending`, respons konflik slot `13:00` memunculkan `role="alert"` dengan tombol `Pilih 14:00`, pengiriman ulang ke slot `14:00` menampilkan `role="status"` berisi `Jadwal dipindahkan ke 14:00.`, dua pemanggilan `submitter` menerima dua `idempotencyKey` berbeda, dan `pnpm test` lulus di `solusi/latihan-2/`.
3. **[Menengah]** Bangun `ServiceAddonsForm` di `solusi/latihan-3/` memakai React Hook Form 7 `useFieldArray` dan Zod 4 `.superRefine()`. Sediakan tombol tambah/hapus baris layanan tambahan, tampilkan subtotal terformat `Intl.NumberFormat('id-ID', ...)` secara langsung, dan tolak DP yang melebihi total tagihan dalam integer rupiah.
   - *Kriteria selesai:* Menambahkan item `Masker Wajah` (Rp20.000) di atas harga dasar Rp100.000 dan item awal Rp45.000 menghasilkan subtotal `165.000`, memasukkan DP `300000` memicu pesan `role="alert"`, mengubah DP menjadi `75000` meloloskan submit dengan `role="status"` berisi `165.000`, dan `pnpm test` lulus di `solusi/latihan-3/`.
4. **[Tantangan]** Buat `MultiStepBooking` di `solusi/latihan-4/` sebagai wizard dua langkah dengan `shouldUnregister: false` dan `hidden={step !== ...}`. Validasi parsial Langkah 1 memakai `trigger(['serviceName', 'stylistName'])` sebelum membuka Langkah 2, dan pastikan input Langkah 1 tetap utuh setelah navigasi bolak-balik.
   - *Kriteria selesai:* Klik `Lanjut` saat `Layanan` kosong menampilkan `role="alert"` dan tidak membuka Langkah 2; setelah mengisi `Hair Spa`, berpindah ke Langkah 2 lalu menekan `Kembali` mempertahankan nilai input `Hair Spa`; menyelesaikan Langkah 2 dengan `Bima` menampilkan `role="status"` tepat `Bima — Hair Spa (Rani)` dan lulus `pnpm test` di `solusi/latihan-4/`.

---

## Ringkasan

- Gunakan pola **uncontrolled berbasis `FormData` atau ref** sebagai default yang ringan; naikkan hanya field yang memang perlu memicu perubahan UI instan (seperti tombol slot alternatif atau pratinjau subtotal) ke controlled atau `watch()`.
- Gunakan **React 19 Form Actions** (`useActionState` dari `'react'` dan `useFormStatus` dari `'react-dom'`) untuk form mutasi ringkas, dengan selalu memanggil `useFormStatus()` di dalam komponen tombol anak.
- Gunakan **React Hook Form 7 + Zod 4** (`zodResolver`, sintaks `{ error: '...' }`, `{ valueAsNumber: true }`, `.int()`, dan `.superRefine()`) untuk wizard multi-step, array dinamis (`useFieldArray` dengan `key={field.id}`), dan validasi lintas field tanpa re-render berlebihan.
- Pertahankan DOM seluruh langkah wizard memakai `<div hidden={step !== ...}>` serta validasi tiap tahap dengan `trigger([...])` agar nilai input uncontrolled tidak hilang saat pengguna menekan Kembali.
- Terapkan standar aksesibilitas penuh: `noValidate`, `aria-invalid`, `aria-describedby`, error summary `role="alert"` (`tabIndex={-1}`), tombol lompat via `setFocus`, serta `role="status"` untuk konfirmasi sukses.
- Lindungi setiap mutasi operasional dengan `Idempotency-Key` UUID yang dipertahankan saat `pending` lalu dirotasi setelah respons final, serta ubah respons `409 Conflict` RFC 9457 (`ProblemDetails`) menjadi UI pemulihan satu klik dengan slot alternatif.
- Pastikan seluruh angka rupiah dikelola sebagai integer (`BR-02`), zona waktu outlet memakai identifier IANA eksplisit (`BR-03`), nomor telepon disamarkan pada banner konfirmasi, dan backend tetap menjadi validator akhir.

---

## Referensi resmi

- [React 19 `useActionState` Reference](https://react.dev/reference/react/useActionState)
- [React DOM `useFormStatus` Reference](https://react.dev/reference/react-dom/hooks/useFormStatus)
- [React Hook Form Documentation](https://react-hook-form.com/docs)
- [Zod 4 Error Customization](https://zod.dev/error-customization)
- [RFC 9457 · Problem Details for HTTP APIs](https://datatracker.ietf.org/doc/html/rfc9457)
- [MDN · `FormData` Web API](https://developer.mozilla.org/en-US/docs/Web/API/FormData)
- [MDN · `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)
- [Vitest Documentation](https://vitest.dev/guide/)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [x] Skema Zod 4 dan wizard multi-step referensi (`kode/`) memvalidasi harga integer rupiah (`BR-02`), zona waktu outlet (`BR-03`), dan DP lintas field.
- [ ] Integrasikan `Idempotency-Key` per pengiriman serta banner pemulihan `409 Conflict` RFC 9457 dengan slot alternatif (`BR-04`) ke mutasi booking pada repositori capstone Anda.
- [ ] Pastikan error summary aksesibel (`role="alert"`, `tabIndex={-1}`) dan tombol lompat `setFocus` terpasang pada seluruh form reservasi serta lulus pengujian Vitest di capstone.

---

← [05 · Routing & navigasi](../05-routing-dan-navigasi/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [07 · Asynchronous UI & concurrent patterns](../07-asynchronous-ui-dan-concurrent-patterns/README.md) →
