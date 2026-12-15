# Modul 06 · Forms & validasi kompleks

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±5 jam · **Prasyarat:** [Modul 05 · Routing & navigasi](../05-routing-dan-navigasi/README.md)

Form di konsol operasional seperti **AntreRapi** (`PT Antre Rapi Nusantara`) bukan sekadar dua kotak input login. Resepsionis mengisi wizard booking bertahap, menambah atau menghapus layanan tambahan secara dinamis, menghitung uang muka (DP) dalam bilangan bulat rupiah (`BR-02`), memilih zona waktu outlet (`BR-03`), sekaligus menjaga agar klik ganda tidak memicu booking rangkap (`BR-04`). Di sisi aksesibilitas, kegagalan validasi wajib mengarahkan pembaca layar dan fokus keyboard ke ringkasan kesalahan atau input invalid pertama.

Modul ini membedah spektrum manajemen form di React 19: kapan memakai controlled input vs uncontrolled input + `FormData`, bagaimana **React 19 Form Actions** (`useActionState` dan `useFormStatus`) menyederhanakan status pengiriman dan penanganan error `409 Conflict` RFC 9457, serta bagaimana **React Hook Form 7** + **Zod 4** menangani multi-step wizard, `useFieldArray`, dan validasi cross-field.

---

## Prasyarat

- Memahami rendering, `useState`, `useRef`, dan lifecycle effect di [Modul 01](../01-anatomi-project-dan-mental-model-rendering/README.md)–[Modul 03](../03-reactivity-lifecycle-dan-side-effect/README.md).
- Memahami validasi skema di TypeScript dan kontrak `Problem Details` RFC 9457 dari `00-fondasi`.
- Terpasang **Node.js >= 26** dan **pnpm >= 10**.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Memilih pola **controlled**, **uncontrolled** (`FormData` + ref), atau gabungan **React Hook Form** sesuai frekuensi interaksi dan kompleksitas validasi.
2. Membangun **accessible error summary** (`role="alert"`, `tabIndex={-1}`, `aria-invalid`, `aria-describedby`) dan memindahkan fokus keyboard secara deterministik saat submit gagal.
3. Mengimplementasikan **React 19 Form Actions** menggunakan `useActionState` dan `useFormStatus` (di komponen tombol anak) beserta `Idempotency-Key` dan pemulihan `409 Conflict`.
4. Merancang **multi-step wizard** dan **dynamic field arrays** (`useFieldArray`) memakai React Hook Form 7 + Zod 4 (`{ error: '...' }` dan `.superRefine()`).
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

### 1. Controlled vs Uncontrolled & Focus Management

Pada mode **controlled**, setiap perubahan nilai input melewati state React (`value` + `onChange`). Pola ini cocok saat UI perlu bereaksi instan di setiap ketikan—misalnya menghitung total tagihan langsung atau mengaktifkan tombol khusus. Sebaliknya, pada mode **uncontrolled**, DOM menyimpan nilai input sendiri dan React hanya membaca nilainya saat form di-submit lewat `new FormData(event.currentTarget)` atau ref.

Masalah klasik form panjang di SPA adalah pengguna menekan tombol submit di bagian bawah halaman, lalu validasi gagal secara diam-diam tanpa memberi tahu pembaca layar atau memindahkan fokus. Standar aksesibilitas mensyaratkan tiga hal:

1. Hubungkan pesan error ke input memakai `aria-invalid={Boolean(error)}` dan `aria-describedby`.
2. Sediakan **error summary** dengan `role="alert"` dan `tabIndex={-1}` agar dapat menerima fokus terprogram lewat `errorSummaryRef.current?.focus()`.
3. Sediakan daftar tombol atau tautan di dalam error summary yang memanggil `setFocus(fieldName)` (atau `ref.current?.focus()`) untuk langsung melompat ke input yang perlu diperbaiki.

### 2. React 19 Form Actions (`useActionState` dan `useFormStatus`)

React 19 memperkenalkan dukungan asli `action={formAction}` pada elemen `<form>`. Dua hook pasangannya menyelesaikan boilerplate loading dan error state yang selama ini ditulis manual:

- **`useActionState(actionFn, initialState)`** (diimpor dari `'react'`) membungkus fungsi asinkron yang menerima `(prevState, formData)` dan mengembalikan tuple `[state, formAction, isPending]`. React otomatis melacak siklus eksekusi asinkron tanpa perlu `useState` terpisah untuk `isLoading` dan `error`.
- **`useFormStatus()`** (diimpor dari `'react-dom'`) membaca `{ pending, data, method, action }` dari `<form>` induk terdekat. **Aturan penting:** `useFormStatus()` wajib dipanggil di dalam **komponen anak** yang di-render di dalam `<form>`, bukan di komponen yang me-render `<form>` itu sendiri. Jika dipanggil di level induk, nilai `pending` akan selalu `false`.

Untuk memenuhi aturan `BR-04` (anti double-submit dan conflict handling), form aksi check-in membangkitkan `Idempotency-Key` UUID per pengiriman, menonaktifkan tombol saat `pending === true`, lalu merotasi UUID setelah respons selesai agar pengiriman ulang berikutnya setelah perbaikan slot memakai kunci baru. Bila server membalas `409 Conflict` (`ProblemDetails`), UI me-render banner pemulihan beserta tombol slot alternatif.

### 3. React Hook Form 7 + Zod 4 (Multi-step Wizard, Field Arrays & Cross-field)

Untuk form kompleks seperti pembuatan booking multi-step, kombinasi **React Hook Form 7** (`useForm` + `useFieldArray`) dan **Zod 4** menjaga re-render tetap minimal sekaligus memastikan tipe TypeScript tetap sinkron lewat `zodResolver`.

Beberapa hal teknis penting di stack React 19 + Zod 4 + TypeScript 7:

- **Sintaks error Zod 4:** Zod 4 menyederhanakan kustomisasi pesan error menjadi satu properti `{ error: '...' }` alih-alih `required_error` atau `invalid_type_error`.
- **Keselarasan tipe angka:** Gunakan `{ valueAsNumber: true }` pada `register('dpRupiah', { valueAsNumber: true })` dengan skema `z.number().int()` agar tipe input dan output Zod identik tanpa konversi implisit yang memicu ketidaksesuaian tipe di `strict` TypeScript.
- **Validasi cross-field dengan `.superRefine()`:** Validasi yang melibatkan lebih dari satu field—misalnya `dpRupiah <= basePrice + sum(addons)` (`BR-02`) dan `endMinute > startMinute`—ditulis di tingkat objek memakai `.superRefine((data, ctx) => { ... })` dengan `ctx.addIssue({ code: 'custom', path: ['dpRupiah'], message: '...' })` agar error menempel tepat ke field sasaran.
- **Multi-step dengan `trigger()`:** Simpan state multi-step dalam satu instance `useForm` (`shouldUnregister: false` adalah default di RHF 7, atau simpan seluruh field saat berpindah step) dan panggil `await trigger(['serviceId', 'addons', 'dpRupiah'])` sebelum menaikkan step ke Langkah 2.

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

### Skema Zod 4 & aturan bisnis AntreRapi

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

### React 19 Form Actions untuk check-in cepat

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

### Wizard multi-step & error summary aksesibel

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

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`, masing-masing sebagai proyek Vite + Vitest mandiri:

1. **Latihan 1 — Form kontak aksesibel & pemindahan fokus:** Validasi nama dan nomor telepon memakai `FormData`, tampilkan ringkasan `role="alert"`, lalu pindahkan fokus ke input invalid pertama (`solusi/latihan-1/`).
2. **Latihan 2 — React 19 `useActionState` & `useFormStatus`:** Implementasikan form reschedule booking yang mengirim `Idempotency-Key`, menonaktifkan tombol submit anak saat `pending`, dan memulihkan error `409 Conflict` (`solusi/latihan-2/`).
3. **Latihan 3 — `useFieldArray` & validasi cross-field DP:** Bangun daftar layanan tambahan dinamis memakai `useFieldArray` + Zod 4 `.superRefine()` untuk menjamin `dpRupiah <= totalRupiah` dalam integer rupiah (`solusi/latihan-3/`).
4. **Latihan 4 — Multi-step wizard dengan `trigger()`:** Validasi Langkah 1 memakai `trigger(['serviceName', 'stylistName'])` sebelum pindah ke Langkah 2 dan pertahankan seluruh nilai input saat pengguna menekan Kembali (`solusi/latihan-4/`).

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

- **Unmounting field multi-step tanpa menjaga state DOM/register:** Membongkar `<input>` langkah sebelumnya dengan `{step === 1 ? ... : ...}` membuat input uncontrolled reset saat user menekan Kembali; gunakan `hidden={step !== 1}` atau pertahankan nilai lewat state RHF.
- **Memakai opsi Zod 3 (`required_error` / `invalid_type_error`):** Di Zod 4, opsi tersebut digantikan oleh `{ error: '...' }`.
- **Menghitung DP dengan angka desimal floating-point:** Selalu simpan nominal rupiah dalam integer dan validasi `dpRupiah <= totalRupiah` lewat `.superRefine()`.

---

## Di dunia nyata

Di konsol SaaS multi-tenant, layanan admin reservasi dan pembayaran sering menghadapi klik ganda pada jaringan seluler lambat serta bentrokan dua resepsionis yang memesan slot yang sama secara bersamaan. Kombinasi React 19 `useActionState` + `useFormStatus`, `Idempotency-Key`, banner pemulihan `409 Conflict` RFC 9457, dan validasi Zod 4 menjadi fondasi sebelum terhubung ke endpoint backend pada bagian berikutnya.

---

## Ringkasan

- Gunakan **React 19 Form Actions** (`useActionState` + `useFormStatus` di komponen tombol anak) untuk form mutasi ringkas yang membutuhkan status pending dan pemulihan error server.
- Gunakan **React Hook Form 7 + Zod 4** (`{ error: '...' }`, `.superRefine()`, `useFieldArray`, `trigger()`) untuk wizard multi-step, field array dinamis, dan aturan validasi cross-field tanpa re-render berlebihan.
- Pastikan kegagalan validasi selalu memindahkan fokus keyboard ke **accessible error summary** (`role="alert"`, `tabIndex={-1}`) atau field invalid pertama.
- Lindungi setiap mutasi booking dengan `Idempotency-Key` UUID per submit dan tampilkan banner pemulihan terstruktur untuk error `409 Conflict` RFC 9457.

---

## Checkpoint capstone

- [x] Skema Zod 4 dan wizard multi-step AntreRapi (`BookingWizardForm`) memvalidasi harga integer rupiah (`BR-02`), zona waktu outlet (`BR-03`), dan DP cross-field.
- [x] `QuickCheckinForm` menggunakan `useActionState` + `useFormStatus` + `Idempotency-Key` per pengiriman serta pemulihan slot alternatif untuk `409 Conflict` (`BR-04`).
- [x] Error summary aksesibel memindahkan fokus saat validasi gagal dan lulus seluruh pengujian Vitest (`kode/uji.ps1`).

---

← [05 · Routing & navigasi](../05-routing-dan-navigasi/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [07 · Asynchronous UI & concurrent patterns](../07-asynchronous-ui-dan-concurrent-patterns/README.md) →
