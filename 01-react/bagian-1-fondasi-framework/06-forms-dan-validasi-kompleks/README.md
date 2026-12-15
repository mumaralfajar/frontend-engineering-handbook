# Modul 06 · Forms & validasi kompleks

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±5 jam · **Prasyarat:** [Modul 05 · Routing & navigasi](../05-routing-dan-navigasi/README.md), Node.js `>= 26`, dan pnpm `>= 10`

Form di konsol operasional seperti **AntreRapi** (`PT Antre Rapi Nusantara`) bukan sekadar dua kotak input login. Resepsionis mengisi wizard booking bertahap, menambah atau menghapus layanan tambahan secara dinamis, menghitung uang muka (DP) dalam bilangan bulat rupiah (`BR-02`), memilih zona waktu outlet (`BR-03`), sekaligus menjaga agar klik ganda tidak memicu booking rangkap (`BR-04`). Di sisi aksesibilitas, kegagalan validasi wajib mengarahkan pembaca layar dan fokus keyboard ke ringkasan kesalahan atau input invalid pertama.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Memilih pola [controlled vs uncontrolled component](../../../05-lampiran/glosarium.md#controlled-vs-uncontrolled) (`FormData` + ref), atau gabungan **React Hook Form** sesuai frekuensi interaksi dan kompleksitas validasi.
2. Membangun **accessible error summary** (`role="alert"`, `tabIndex={-1}`, [ARIA](../../../05-lampiran/glosarium.md#aria) `aria-invalid`, `aria-describedby`) dan memindahkan fokus keyboard secara deterministik saat submit gagal.
3. Mengimplementasikan **React 19 [Form Actions](../../../05-lampiran/glosarium.md#form-actions)** menggunakan `useActionState` dan `useFormStatus` (di komponen tombol anak) beserta [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) dan pemulihan `409 Conflict` berformat [Problem Details (RFC 9457)](../../../05-lampiran/glosarium.md#problem-details).
4. Merancang **multi-step wizard** dan **dynamic field arrays** (`useFieldArray`) memakai React Hook Form 7 + [Zod](../../../05-lampiran/glosarium.md#zod) 4 (`{ error: '...' }` dan `.superRefine()`).
5. Membaca dan memigrasi kode form legacy berbasis **Formik**, **Redux Form**, atau **uncontrolled ref manual** ke pola React 19 modern.

---

## Konsep

```mermaid
flowchart TD
    A["Input Pengguna di Form"] --> B{"Skala & Kebutuhan?"}
    B -->|"Form aksi ringkas / mutasi"| C["React 19 Form Actions (useActionState + useFormStatus)"]
    B -->|"Wizard bertahap / field array / cross-field"| D["React Hook Form 7 + Zod 4"]
    C --> E["Idempotency-Key & ProblemDetails RFC 9457"]
    D --> F["trigger() per langkah + superRefine()"]
    E --> G["Accessible Error Summary & Focus Management"]
    F --> G
```

### Masalah yang diselesaikan

Validasi form di aplikasi SaaS operasional tidak cukup hanya mengecek string kosong. Tanpa strategi yang tepat, form panjang memicu re-render di setiap ketikan, kehilangan input ketika user kembali ke langkah sebelumnya pada wizard, tidak memberi tahu pembaca layar bagian mana yang salah, dan berisiko mengirim transaksi booking ganda (`BR-04`) saat resepsionis menekan tombol dua kali di jaringan lambat.

### 1. Controlled vs Uncontrolled & Focus Management

Pada mode **controlled**, setiap perubahan nilai input melewati state React (`value` + `onChange`). Pola ini cocok saat UI perlu bereaksi instan di setiap ketikan—misalnya menghitung total tagihan langsung atau mengaktifkan tombol khusus. Sebaliknya, pada mode **uncontrolled**, DOM menyimpan nilai input sendiri dan React hanya membaca nilainya saat form di-submit lewat `new FormData(event.currentTarget)` atau ref.

Standar aksesibilitas saat validasi gagal mensyaratkan tiga langkah nyata:

1. Hubungkan pesan error ke input memakai `aria-invalid={Boolean(error)}` dan `aria-describedby`.
2. Sediakan **error summary** dengan `role="alert"` dan `tabIndex={-1}` agar dapat menerima fokus terprogram lewat `errorSummaryRef.current?.focus()`.
3. Sediakan daftar tombol di dalam error summary yang memanggil `setFocus(fieldName)` (atau `ref.current?.focus()`) untuk langsung melompat ke input yang perlu diperbaiki.

### 2. React 19 Form Actions (`useActionState` dan `useFormStatus`)

React 19 memperkenalkan dukungan asli `action={formAction}` pada elemen `<form>`. Dua hook pasangannya menyelesaikan boilerplate loading dan error state:

- **`useActionState(actionFn, initialState)`** (diimpor dari `'react'`) membungkus fungsi asinkron `(prevState, formData)` dan mengembalikan `[state, formAction, isPending]`.
- **`useFormStatus()`** (diimpor dari `'react-dom'`) membaca `{ pending, data, method, action }` dari `<form>` induk terdekat. Hook ini wajib dipanggil di dalam **komponen anak** yang di-render di dalam `<form>`, bukan di komponen yang me-render `<form>` itu sendiri.

Untuk memenuhi `BR-04` (anti double-submit dan conflict handling), form aksi check-in membangkitkan `Idempotency-Key` UUID per pengiriman, menonaktifkan tombol saat `pending === true`, lalu merotasi UUID setelah respons selesai. Bila server membalas `409 Conflict` (`ProblemDetails`), UI me-render banner pemulihan beserta tombol slot alternatif.

### 3. React Hook Form 7 + Zod 4 (Multi-step Wizard, Field Arrays & Cross-field)

Kombinasi **React Hook Form 7** (`useForm` + `useFieldArray`) dan **Zod 4** menjaga re-render tetap minimal sekaligus memastikan tipe TypeScript sinkron lewat `zodResolver`:

- **Sintaks error Zod 4:** Zod 4 memakai satu properti `{ error: '...' }` alih-alih `required_error` atau `invalid_type_error`.
- **Keselarasan tipe angka:** Gunakan `{ valueAsNumber: true }` pada `register('dpRupiah', { valueAsNumber: true })` dengan skema `z.number().int()` agar tipe input dan output Zod identik di TypeScript `strict`.
- **Validasi cross-field dengan `.superRefine()`:** Validasi lintas field—misalnya `dpRupiah <= basePrice + sum(addons)` (`BR-02`) dan `endMinute > startMinute`—ditulis di tingkat objek dengan `ctx.addIssue({ code: 'custom', path: ['dpRupiah'], message: '...' })`.
- **Multi-step dengan `trigger()`:** Simpan seluruh field dalam satu `useForm`, pertahankan DOM tiap langkah dengan `hidden={step !== 1}`, dan panggil `await trigger(['serviceId', 'addons', 'dpRupiah'])` sebelum naik ke Langkah 2.

### Legacy Bridge Note

Tim yang merawat aplikasi React generasi 2018–2023 sering menjumpai tiga pola form lama berikut:

| Pola Legacy | Ciri Khas Kode Lama | Padanan Modern (React 19 + RHF 7 + Zod 4) |
|---|---|---|
| **Formik (`<Formik>`, `withFormik`)** | Controlled per keystroke di seluruh form, `Yup` terpisah, re-render berat saat field array membesar. | Migrasi bertahap ke `useForm` + `zodResolver` (uncontrolled berbasis ref, re-render terisolasi per field). |
| **Redux Form** | Setiap ketikan men-dispatch Redux action ke store global sehingga aplikasi terasa lambat. | Pindahkan state form ke lokal (`useForm` / `useActionState`), biarkan state server/auth saja yang tinggal di global store. |
| **Uncontrolled ref manual (`createRef` + `isSubmitting`)** | Banyak `useState` untuk `isLoading`, `errors`, dan pembacaan `ref.current.value` satu per satu. | Pakai React 19 `<form action={formAction}>` dengan `useActionState` + `useFormStatus` untuk mutasi ringkas, atau `FormData`. |

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m06-forms-validation`) menampilkan dua komponen utama AntreRapi: `QuickCheckinForm` berbasis React 19 Form Actions dan `BookingWizardForm` berbasis React Hook Form 7 + Zod 4.

### Langkah 1 · Skema Zod 4 & aturan bisnis AntreRapi

```ts
// File: src/schemas/booking-schema.ts
// ...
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
```

### Langkah 2 · React 19 Form Actions untuk check-in cepat

```tsx
// File: src/components/quick-checkin-form.tsx
// ...
function SubmitCheckinButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Memproses check-in...' : 'Konfirmasi check-in'}
    </button>
  );
}
// ...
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
```

### Langkah 3 · Wizard multi-step & error summary aksesibel

```tsx
// File: src/components/booking-wizard-form.tsx
// ...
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
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-1-fondasi-framework/06-forms-dan-validasi-kompleks/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah mengandalkan validasi form client sebagai satu-satunya penjaga integritas data atau nominal uang (`BR-02`). Client wajib memvalidasi demi UX cepat dan aksesibilitas, sementara backend wajib memvalidasi ulang skema yang sama, memverifikasi `Idempotency-Key` (`BR-04`), dan mengembalikan error terstruktur RFC 9457 (`ProblemDetails`) bila ada konflik slot `409`.

- **Pisahkan mutasi ringkas vs wizard kompleks:** Gunakan React 19 Form Actions (`useActionState` + `useFormStatus`) untuk form aksi 1–3 field, dan React Hook Form 7 + Zod 4 untuk wizard multi-step atau `useFieldArray`.
- **Pindahkan fokus secara terprogram:** Saat validasi gagal, pindahkan fokus ke error summary `role="alert"` (`tabIndex={-1}`) dan sediakan tombol ke setiap field invalid melalui `setFocus(fieldName)`.
- **Rotasi `Idempotency-Key` setelah respons final:** Pertahankan UUID yang sama jika user mengklik ulang saat masih `pending` (atau nonaktifkan tombol), dan buat UUID baru hanya setelah respons server diterima.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Memanggil `useFormStatus()` di komponen yang sama dengan `<form action={formAction}>` akan selalu mengembalikan `pending: false`. Hook tersebut wajib dipanggil di **komponen anak** yang di-render di dalam `<form>`.

### 1. Memanggil `useFormStatus()` di komponen induk `<form>`

```tsx
// Pseudo-code, tidak untuk dijalankan
function SalahForm() {
  const { pending } = useFormStatus(); // Selalu false karena berada di luar anak <form>
  return <form action={submitAction}><button disabled={pending}>Kirim</button></form>;
}
```

**Akibatnya:** Tombol tidak pernah nonaktif saat mutasi berjalan, membuka celah double-submit. **Perbaikannya:** Pindahkan `useFormStatus()` ke komponen tombol anak seperti `SubmitCheckinButton` di dalam `<form>`.

### 2. Membongkar DOM step wizard tanpa menjaga nilai input

```tsx
// Pseudo-code, tidak untuk dijalankan
{step === 1 ? <input {...register('serviceName')} /> : <input {...register('customerName')} />}
```

**Akibatnya:** Saat user menekan Kembali ke langkah 1, `<input>` uncontrolled di-mount ulang dengan nilai kosong. **Perbaikannya:** Pertahankan elemen langkah memakai `<div hidden={step !== 1}>` atau gunakan controlled `Controller`.

### 3. Memakai opsi error Zod 3 dan angka floating-point untuk rupiah

**Akibatnya:** Opsi `required_error` ditolak tipe Zod 4, dan angka desimal berisiko menimbulkan galat pembulatan DP (`BR-02`). **Perbaikannya:** Gunakan `{ error: '...' }` di Zod 4, `{ valueAsNumber: true }` pada `register`, dan `.int()` untuk seluruh nominal rupiah.

---

## Di dunia nyata

Di konsol SaaS multi-tenant, layanan admin reservasi dan pembayaran sering menghadapi klik ganda pada jaringan seluler lambat serta bentrokan dua resepsionis yang memesan slot yang sama secara bersamaan. Kombinasi React 19 `useActionState` + `useFormStatus`, `Idempotency-Key`, banner pemulihan `409 Conflict` RFC 9457, dan validasi Zod 4 menjadi fondasi sebelum terhubung ke endpoint backend pada Bagian II.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`, masing-masing sebagai proyek Vite + Vitest mandiri:

1. **[Dasar]** Bangun form kontak aksesibel tanpa library eksternal memakai `FormData`, tampilkan ringkasan `role="alert"`, dan pindahkan fokus ke input invalid pertama (`solusi/latihan-1/`).
   - *Kriteria selesai:* Submit kosong memindahkan `document.activeElement` ke input nama; submit valid menampilkan status tersimpan dan lulus `pnpm test`.
2. **[Menengah]** Implementasikan form reschedule booking dengan React 19 `useActionState` + `useFormStatus` di komponen tombol anak, pengiriman `Idempotency-Key`, dan pemulihan `409 Conflict` (`solusi/latihan-2/`).
   - *Kriteria selesai:* Tombol nonaktif saat `pending`, banner `409` menawarkan slot alternatif `14:00`, dan dua percobaan mengirim UUID berbeda.
3. **[Menengah]** Bangun daftar layanan tambahan dinamis memakai `useFieldArray` + Zod 4 `.superRefine()` untuk menjamin `dpRupiah <= totalRupiah` dalam integer rupiah (`solusi/latihan-3/`).
   - *Kriteria selesai:* Menambah/menghapus baris memperbarui subtotal `id-ID` dan DP melebihi total ditolak dengan error aksesibel.
4. **[Tantangan]** Buat wizard multi-step dengan `trigger(['serviceName', 'stylistName'])` sebelum pindah ke Langkah 2 dan pertahankan seluruh nilai input saat pengguna menekan Kembali (`solusi/latihan-4/`).
   - *Kriteria selesai:* Langkah 2 gagal dibuka jika Langkah 1 invalid, dan nilai `Hair Spa` tetap utuh setelah Kembali lalu Lanjut.

---

## Ringkasan

- Gunakan **React 19 Form Actions** (`useActionState` + `useFormStatus` di komponen tombol anak) untuk form mutasi ringkas yang membutuhkan status pending dan pemulihan error server.
- Gunakan **React Hook Form 7 + Zod 4** (`{ error: '...' }`, `.superRefine()`, `useFieldArray`, `trigger()`) untuk wizard multi-step, field array dinamis, dan aturan validasi cross-field tanpa re-render berlebihan.
- Pastikan kegagalan validasi selalu memindahkan fokus keyboard ke **accessible error summary** (`role="alert"`, `tabIndex={-1}`) atau field invalid pertama.
- Lindungi setiap mutasi booking dengan `Idempotency-Key` UUID per submit dan tampilkan banner pemulihan terstruktur untuk error `409 Conflict` RFC 9457.

---

## Referensi resmi

- [React 19 `useActionState`](https://react.dev/reference/react/useActionState)
- [React DOM `useFormStatus`](https://react.dev/reference/react-dom/hooks/useFormStatus)
- [React Hook Form Documentation](https://react-hook-form.com/docs)
- [Zod 4 Error Customization](https://zod.dev/error-customization)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Skema Zod 4 dan wizard multi-step AntreRapi memvalidasi harga integer rupiah (`BR-02`), zona waktu outlet (`BR-03`), dan DP cross-field.
- [ ] Mutasi booking mengirim `Idempotency-Key` per pengiriman serta memulihkan error `409 Conflict` RFC 9457 dengan slot alternatif (`BR-04`).
- [ ] Error summary aksesibel memindahkan fokus saat validasi gagal pada pengiriman form.

---

← [05 · Routing & navigasi](../05-routing-dan-navigasi/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [07 · Asynchronous UI & concurrent patterns](../07-asynchronous-ui-dan-concurrent-patterns/README.md) →
