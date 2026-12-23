# P05 · Forms, Validasi & State Management

> **Bagian:** 04 · Perbandingan · **Level:** Lanjut · **Estimasi:** ±4 jam
>
> **Prasyarat:** Memahami pengelolaan form dan state pada minimal dua track framework.

Modul ini membandingkan arsitektur form kompleks, validasi client–server, dan state management di React 19.3, Next.js 16.5 (App Router), serta Angular 22 (Signals, Zoneless). Fokusnya adalah trade-off nyata di balik tiap pendekatan agar desain state tetap aman terhadap SSR, konsisten, dan tahan kondisi jaringan produksi.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. **Membandingkan** pendekatan form dan validasi di React 19 (React Hook Form + Zod + [Form Actions](../../05-lampiran/glosarium.md#form-actions)), Next.js 16 ([Server Actions](../../05-lampiran/glosarium.md#server-actions) + validasi server), dan Angular 22 (Typed Reactive Forms / Signal Forms + [ControlValueAccessor](../../05-lampiran/glosarium.md#control-value-accessor)).
2. **Mengevaluasi** pembagian kategori state—local UI, URL `searchParams`, server cache, shared client store, dan [FSM](../../05-lampiran/glosarium.md#fsm)—untuk mencegah duplikasi sumber kebenaran.
3. **Menjelaskan** risiko kebocoran state lintas-request pada runtime SSR (Next.js dan Angular hybrid) beserta strategi isolasinya.
4. **Memilih** pola anti-double-submit, [idempotency key](../../05-lampiran/glosarium.md#idempotency-key), dan pemetaan error [Problem Details (RFC 9457)](../../05-lampiran/glosarium.md#problem-details) sesuai stack.
5. **Merancang** alur mutasi multi-tahap dengan [discriminated union](../../05-lampiran/glosarium.md#discriminated-union) dan [exhaustiveness checking](../../05-lampiran/glosarium.md#exhaustiveness-checking) untuk aturan finansial maupun persetujuan berjenjang.

## Konsep

### Masalah yang diselesaikan

Defect berbiaya tinggi pada aplikasi bisnis umumnya muncul dari tiga masalah: validasi input tidak konsisten antara browser dan server, duplikasi state yang saling bertentangan, serta mutasi ganda akibat klik berulang pada koneksi lambat. Ketika tombol bayar ditekan dua kali di jaringan seluler fluktuatif atau filter tabel disimpan sekaligus di URL dan store global, bug yang timbul sulit direproduksi karena bergantung pada urutan event.

Pilihan runtime memperbesar dampak tersebut. Pada React 19 + Vite 8 (SPA), memori terisolasi di satu tab browser sehingga singleton store tampak aman sampai muncul masalah saat logout atau ganti akun di perangkat bersama. Pada Next.js 16.5 (App Router), satu proses Node.js melayani banyak request paralel; meletakkan state pengguna di module scope dapat membocorkan data pengguna A ke HTML pengguna B. Sementara di Angular 22 ([Zoneless](../../05-lampiran/glosarium.md#zoneless) dan [Signal](../../05-lampiran/glosarium.md#signal) dengan `OnPush` default), mutasi objek tanpa menjaga [immutability](../../05-lampiran/glosarium.md#immutability) dapat membuat tampilan gagal diperbarui.

Karena itu, kita perlu menetapkan jenis state dan batas kepercayaan validasi sebelum memilih library seperti [Zod](../../05-lampiran/glosarium.md#zod), [Zustand](../../05-lampiran/glosarium.md#zustand), [TanStack Query](../../05-lampiran/glosarium.md#tanstack-query), atau [NgRx SignalStore](../../05-lampiran/glosarium.md#ngrx-signalstore).

### Taksonomi state: jangan satu store untuk semua hal

Memasukkan semua data dinamis ke satu store global menciptakan beban sinkronisasi: kapan data harus di-fetch ulang, mengapa filter hilang saat halaman di-refresh, dan mengapa perubahan satu input memicu re-render komponen tak terkait. Pisahkan state berdasarkan pemilik dan masa hidupnya:

```mermaid
flowchart LR
    S["Kebutuhan State"] --> L["Local UI (modal, tab aktif)"]
    S --> U["URL SearchParams (filter, sort, halaman)"]
    S --> R["Server Cache (daftar & detail API)"]
    S --> C["Client Store (draft wizard, preferensi)"]
    S --> F["FSM / Union (checkout, maker-checker)"]
```

- **Local UI state** hanya relevan bagi satu komponen atau subtree kecil, misalnya status buka/tutup modal. Menyimpannya di store global memperlebar re-render dan menyulitkan cleanup saat unmount.
- **URL state (`searchParams`)** menyimpan kondisi navigasi yang layak di-bookmark dan dibagikan lewat tautan, seperti kata kunci, rentang tanggal, pengurutan, dan halaman. Batasan keamanan: jangan pernah menaruh data pribadi sensitif (NIK, NPWP, nomor rekening) di URL karena tercatat di riwayat browser, header `Referer`, dan log proxy.
- **Server cache** adalah salinan sementara data backend. Masalah utamanya adalah staleness, deduplikasi request, dan invalidation setelah mutasi. Gunakan TanStack Query di React, cache server + revalidasi tag di Next.js, atau `httpResource()` dan cache RxJS terkelola di Angular.
- **Shared client store** terbatas pada state murni milik sesi browser yang dipakai lintas fitur berjauhan, seperti collapse sidebar atau draft wizard sebelum di-submit.
- **Formal workflow state ([FSM](../../05-lampiran/glosarium.md#fsm))** mengunci aturan transisi proses bisnis ketat (checkout, persetujuan Maker–Checker) agar status ilegal tidak mungkin terjadi.

### Arsitektur form & validasi lintas tiga ekosistem

Batas [controlled vs uncontrolled component](../../05-lampiran/glosarium.md#controlled-vs-uncontrolled) di aplikasi modern semakin fleksibel: efisiensi uncontrolled input sering dipadukan dengan skema validasi terstruktur dan feedback server terketik.

- **React 19.3 + Vite 8** tidak memaksakan satu solusi form. Standar produksi memadukan React Hook Form (uncontrolled berbasis ref dengan subscription granular) dan Zod untuk validasi runtime sekaligus inferensi tipe. [Form Actions](../../05-lampiran/glosarium.md#form-actions) (`<form action>`, `useActionState`, `useFormStatus`) menyederhanakan mutasi ringan, sedangkan form kompleks dengan array dinamis dan validasi lintas field tetap lebih nyaman di React Hook Form.
- **Next.js 16.5 (App Router)** menggabungkan interaksi client dengan [Server Actions](../../05-lampiran/glosarium.md#server-actions) (`"use server"`) atau Route Handler BFF. Server Actions memberi progressive enhancement dan integrasi langsung ke revalidasi cache (`updateTag` / `revalidatePath`). Karena setiap `"use server"` diekspos sebagai endpoint HTTP POST publik, validasi client hanyalah UX; mutasi wajib memanggil [Data Access Layer (DAL)](../../05-lampiran/glosarium.md#data-access-layer) yang memverifikasi ulang sesi, otorisasi, dan skema input.
- **Angular 22 (Signals, Zoneless)** menyediakan Typed Reactive Forms (`FormGroup`, `FormControl`, `FormArray` non-nullable) dan arah Signal Forms langsung dari framework. Status `PENDING` otomatis tersedia untuk [async validator](../../05-lampiran/glosarium.md#async-validator), lengkap dengan pembatalan otomatis saat input berubah. Input kustom seperti nominal rupiah memakai kontrak [ControlValueAccessor](../../05-lampiran/glosarium.md#control-value-accessor), sedangkan React memakai `Controller` atau wrapper `value`/`onChange`.

| Dimensi | React 19.3 + Vite 8 | Next.js 16.5 (App Router) | Angular 22 (Signals / Zoneless) |
|---|---|---|---|
| **Form utama** | React Hook Form atau `<form action>` + `useActionState`. | Client form + [Server Actions](../../05-lampiran/glosarium.md#server-actions) atau Route Handler. | Typed Reactive Forms / Signal Forms bawaan. |
| **Skema & tipe** | [Zod](../../05-lampiran/glosarium.md#zod) resolver (`z.infer`). | Skema Zod bersama di client dan server. | `Validators` + custom `ValidatorFn` (atau adapter Zod). |
| **Async validation** | Debounce / TanStack Query / `setError`. | Validasi di Server Action / DAL atau API. | `AsyncValidatorFn` terintegrasi status `PENDING`. |
| **Input kustom** | `Controller` (RHF) atau wrapper terkontrol. | Sama seperti React di `"use client"`. | [ControlValueAccessor](../../05-lampiran/glosarium.md#control-value-accessor). |
| **Client store** | [Zustand](../../05-lampiran/glosarium.md#zustand) 5 (`useShallow`) / `useReducer`. | Context-scoped Zustand per tree + URL. | [NgRx SignalStore](../../05-lampiran/glosarium.md#ngrx-signalstore) / `signal()` service. |
| **Server cache** | [TanStack Query](../../05-lampiran/glosarium.md#tanstack-query) v5 + query key factory. | Cache server / DAL + tag revalidasi. | `httpResource()` / `HttpClient` + RxJS. |
| **Anti-double-submit** | `isPending` + `idempotencyKey`. | `useFormStatus` / `useActionState` + key. | RxJS `exhaustMap` ([flattening operators](../../05-lampiran/glosarium.md#rxjs-flattening-operators)) + key. |
| **Optimistic update** | [useOptimistic](../../05-lampiran/glosarium.md#use-optimistic) / `onMutate` rollback. | `useOptimistic` + Server Actions. | Signal sementara + rollback saat error. |
| **FSM formal** | Discriminated union + `useReducer` / XState. | Discriminated union di action & DAL. | Service FSM berbasis `signal()`. |
| **Risiko SSR** | Rendah (SPA), wajib reset saat logout. | Tinggi jika memakai singleton module-level. | Sedang bila `@angular/ssr` aktif tanpa scoping DI. |

### Trade-off: fleksibilitas vs konvensi bawaan

React unggul dalam fleksibilitas modular: form sederhana cukup memakai `useActionState`, sementara transaksi berat memakai React Hook Form. Trade-off utamanya adalah biaya tata kelola—tanpa standar tim dan lint rule, satu repository mudah dipenuhi beberapa gaya form sekaligus.

Next.js memangkas boilerplate endpoint REST untuk CRUD dan mutasi internal melalui Server Actions. Namun batas `"use client"` dan `"use server"` menuntut disiplin serialisasi (tidak semua objek kelas dapat melintasi batas RSC) serta normalisasi error agar detail internal server tidak bocor ke browser.

Angular menonjol pada konsistensi lintas proyek enterprise: struktur form, validator, dan `ControlValueAccessor` seragam sejak awal sehingga onboarding tim perbankan lebih terprediksi. Kekurangannya, untuk form sederhana, abstraksi RxJS dan struktur kelas kadang terasa lebih berat dibanding Form Actions React, meski Signal Forms dan `signalStore` sudah jauh menyederhanakannya.

### Perbandingan ilustratif: alur validasi & submit transaksi

Berikut perbandingan ringkas pola validasi nominal rupiah integer (`amountIdr`) pada ketiga stack. Kode bersifat ilustratif agar fokus tertuju pada alur kepercayaan.

```typescript
// Pseudo-code, tidak untuk dijalankan
// 1. React 19 + Vite 8: Zod schema + Form Action dengan idempotencyKey
const transferSchema = z.object({
  targetAccountId: z.string().min(6),
  amountIdr: z.number().int().positive().max(50_000_000),
});

async function handleSubmit(prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = transferSchema.safeParse({
    targetAccountId: String(formData.get('targetAccountId') ?? ''),
    amountIdr: Number(formData.get('amountIdr')),
  });
  if (!parsed.success) return { status: 'invalid', fieldErrors: parsed.error.flatten().fieldErrors };
  const res = await api.post('/transfers', parsed.data, {
    headers: { 'Idempotency-Key': String(formData.get('idempotencyKey')) },
  });
  return res.ok ? { status: 'success', referenceId: res.data.id } : { status: 'error', detail: res.detail };
}
```

```typescript
// Pseudo-code, tidak untuk dijalankan
// 2. Next.js 16 (App Router): Server Action memvalidasi ulang sesi dan harga di DAL
'use server';

export async function checkoutOrderAction(
  prev: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  const session = await requireAuthenticatedSession();
  const parsed = checkoutSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: 'invalid', fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const result = await orderDal.createOrder(session.userId, parsed.data);
  if (!result.ok) return { status: 'error', problem: result.problem };
  updateTag(`orders:${session.userId}`);
  return { status: 'success', orderId: result.orderId };
}
```

```typescript
// Pseudo-code, tidak untuk dijalankan
// 3. Angular 22 (Signals / Zoneless): Typed Reactive Form + exhaustMap
readonly form = this.fb.nonNullable.group({
  targetAccountId: ['', [Validators.required, Validators.minLength(6)]],
  amountIdr: [0, [Validators.required, Validators.min(1), integerOnlyValidator]],
});

private readonly submit$ = new Subject<string>();
readonly status = signal<SubmitState>({ kind: 'idle' });

constructor() {
  this.submit$.pipe(
    exhaustMap((idempotencyKey) => {
      this.status.set({ kind: 'submitting' });
      return this.transferApi.create(this.form.getRawValue(), idempotencyKey).pipe(
        catchError((err: ProblemDetails) => {
          this.status.set({ kind: 'error', detail: err.detail });
          return EMPTY;
        }),
      );
    }),
    takeUntilDestroyed(),
  ).subscribe((res) => this.status.set({ kind: 'success', referenceId: res.id }));
}
```

Ketiganya berbagi prinsip yang sama: input browser tidak pernah dipercaya sebagai kebenaran bisnis. Validasi akhir selalu dieksekusi di API/BFF (React dan Angular) atau Server Action/DAL (Next.js).

### State machine formal (FSM) vs boolean flags

Tiga boolean terpisah (`isLoading`, `isSuccess`, `isError`) menciptakan 8 kombinasi status padahal hanya 4 yang valid. Kombinasi seperti `isLoading: true` dan `isError: true` adalah impossible state yang memicu banner error dan indikator sukses muncul bersamaan.

Dengan [discriminated union](../../05-lampiran/glosarium.md#discriminated-union) dan pengecekan `never` ([exhaustiveness checking](../../05-lampiran/glosarium.md#exhaustiveness-checking)), compiler menolak build apabila ada cabang status yang belum ditangani UI.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Submitting: Submit valid + idempotencyKey
    Submitting --> Succeeded: HTTP 201 OK
    Submitting --> Failed: Error bisnis atau timeout (RFC 9457)
    Failed --> Submitting: Retry dengan key sesuai sifat error
    Succeeded --> [*]
```

Untuk alur seperti Maker–Checker–Verifier, FSM juga menyimpan guard aturan bisnis—misalnya memastikan `checkerId !== makerId`—di dalam fungsi transisi murni sehingga mudah diuji unit tanpa me-render DOM. Sementara nilai turunan seperti `canSubmit` merupakan [derived state](../../05-lampiran/glosarium.md#derived-state) yang harus dihitung langsung saat render atau lewat `computed()`, bukan disinkronkan via [effect](../../05-lampiran/glosarium.md#effect).

### Optimistic update dan kapan menghindarinya

[Optimistic update](../../05-lampiran/glosarium.md#optimistic-update) memperbarui tampilan sebelum server membalas agar interaksi terasa instan. React 19 menyediakan [useOptimistic](../../05-lampiran/glosarium.md#use-optimistic) yang otomatis kembali ke nilai sumber ketika transisi selesai, sementara TanStack Query memakai pasangan `onMutate` dan `onError` untuk menyimpan snapshot cache lalu melakukan rollback bila mutasi ditolak. Di Next.js 16, `useOptimistic` dipasangkan langsung dengan Server Actions agar UI segera berubah sebelum revalidasi tag server tiba. Di Angular 22, pola setara dijalankan dengan menyimpan nilai sebelumnya sebelum memperbarui Signal di [NgRx SignalStore](../../05-lampiran/glosarium.md#ngrx-signalstore), lalu memulihkannya di operator `catchError`.

Meski menarik untuk UX, optimistic update tidak cocok untuk semua aksi. Pada tombol bookmark, toggle status baca, atau penambahan catatan internal berisiko rendah, kegagalan rollback mudah dimaafkan. Sebaliknya, pada transfer dana, persetujuan Maker–Checker, reservasi slot dengan kuota ketat, atau konfirmasi pembayaran QRIS, menampilkan status "Berhasil" sebelum server mengonfirmasi justru menyesatkan pengguna dan menimbulkan sengketa operasional. Untuk mutasi bernilai tinggi seperti itu, gunakan status eksplisit `submitting` (pessimistic update) dengan umpan balik progres yang jujur.

### Nominal uang, Problem Details, dan idempotency

Pada nilai rupiah (`IDR`), pemakaian floating-point seperti `parseFloat` menimbulkan galat pembulatan dan celah `NaN`. Sepakati kontrak integer non-negatif (`amountIdr`) di frontend dan backend, lalu format memakai `Intl.NumberFormat('id-ID')` hanya di layer presentasi. Untuk input kustom yang menampilkan pemisah ribuan (`1.500.000`) sembari menyimpan angka murni (`1500000`), Angular menyediakan interface [ControlValueAccessor](../../05-lampiran/glosarium.md#control-value-accessor) (`writeValue`, `registerOnChange`, `registerOnTouched`, `setDisabledState`) sehingga komponen input rupiah tetap terintegrasi penuh dengan status validitas `FormControl`. Di React dan Next.js, pemisahan serupa dicapai melalui `Controller` pada React Hook Form atau komponen terkontrol yang mengurai digit murni saat event `onChange` tanpa memutasi nilai mentah yang dikirim ke skema Zod.

Untuk error server field-level, format [Problem Details (RFC 9457)](../../05-lampiran/glosarium.md#problem-details) (`application/problem+json`) menyatukan struktur `type`, `title`, `status`, `detail`, dan peta `errors` lintas framework. Mapper tipis menerjemahkannya langsung ke `setError()` (RHF), `fieldErrors` (Server Action), atau `control.setErrors()` (Angular Forms) sehingga pesan error selalu terhubung ke input lewat `aria-describedby`.

Strategi anti-double-submit membutuhkan dua lapis yang saling melengkapi:
- **Lapisan UI:** Nonaktifkan tombol submit selama `isPending` atau gunakan `exhaustMap` di RxJS agar klik berulang dan penekanan tombol `Enter` berturut-turut diabaikan selama request berjalan.
- **Lapisan protokol:** Sertakan [idempotency key](../../05-lampiran/glosarium.md#idempotency-key) UUID (`crypto.randomUUID()`) yang diikat ke satu niat transaksi spesifik. Jika request mengalami timeout jaringan atau terputus sebelum respons diterima, retry untuk niat yang sama wajib mengirim ulang key yang persis sama agar server mengembalikan hasil transaksi awal tanpa eksekusi ganda. Key baru hanya boleh dibangkitkan ketika pengguna memulai transaksi baru atau sengaja mengubah nilai nominal/tujuan setelah penolakan validasi.

### Isolasi state pada SSR vs SPA

Di SPA browser, satu memori hanya melayani satu tab pengguna. Di server SSR (Next.js atau `@angular/ssr`), satu proses Node.js hidup lama dan menangani banyak request secara konkuren.

Store global di module scope seperti `export const useCartStore = create(...)` akan menjadi state bersama di server: ketika request pengguna A jeda di `await`, request pengguna B dapat menimpanya dan menghasilkan kebocoran data lintas pengguna. Mitigasinya:
- **Next.js 16:** Buat store Zustand lewat factory function di dalam React Context per tree menggunakan `useRef` agar tiap request SSR terisolasi.
- **Angular 22 (`@angular/ssr`):** Hindari `providedIn: 'root'` untuk state per-pengguna bila SSR aktif; batasi scope service di level route atau component (`providers`).
- **React 19 + Vite 8:** Tidak ada kebocoran server lintas-request, tetapi seluruh store dan cache tetap wajib di-reset saat logout atau pergantian tenant di perangkat bersama.

## Konvensi & best practice production

1. **Satu skema domain sebagai kontrak.** Satukan batas panjang, regex NPWP, dan aturan nominal di kontrak bersama (OpenAPI atau paket skema Zod) agar client dan server tidak berbeda aturan.
2. **Pisahkan raw value dari tampilan.** Simpan integer IDR, nomor E.164, dan timestamp UTC ISO-8601 di model form; konversi format rupiah maupun zona waktu (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`) hanya saat di-render.
3. **Validasi URL `searchParams` dengan parser ketat.** Perlakukan query string sebagai `unknown`, terapkan nilai default aman (termasuk batas `pageSize`), dan larang penyimpanan PII di URL.
4. **Lindungi form panjang dengan unsaved changes guard.** Pakai `isDirty` / `form.dirty` untuk memperingatkan pengguna sebelum meninggalkan form yang belum tersimpan, tanpa menaruh NIK, kata sandi, atau token ke `localStorage`.
5. **Penuhi aksesibilitas validasi (WCAG 2.2 AA).** Hubungkan setiap input ke `<label>`, pasang `aria-invalid="true"` dan `aria-describedby` pada field gagal, lalu pindahkan fokus ke error pertama atau ringkasan `role="alert"`.
6. **Bersihkan state saat pergantian identitas.** Jalankan satu fungsi cleanup pada logout, error `401`, atau ganti tenant untuk menghapus cache query dan draft form sesuai prinsip UU PDP.

> [!IMPORTANT]
> **Di production:** Untuk nominal uang (`BR-02`), batas limit, dan otorisasi persetujuan (`BR-01`), validasi browser hanyalah kenyamanan UX; validasi integer non-negatif, kalkulasi ulang total harga, serta verifikasi idempotency wajib ditegakkan ulang di server atau BFF sebelum menulis ke database.

## Kesalahan umum (anti-pattern)

### 1. Menaruh server cache dan filter URL di store global

```typescript
// Pseudo-code, tidak untuk dijalankan (salah)
export const useAppStore = create((set) => ({
  orders: [],
  filterStatus: 'ALL',
  fetchOrders: async () => set({ orders: await fetch('/api/orders').then((r) => r.json()) }),
}));
```

Akibatnya: filter hilang saat refresh, tautan tidak bisa dibagikan, dan respons API lambat berisiko menimpa hasil terbaru ([race condition](../../05-lampiran/glosarium.md#race-condition)).

Pendekatan benar: simpan filter dan halaman di URL `searchParams`, lalu kelola data API lewat TanStack Query, Server Component/DAL, atau `httpResource()` / `switchMap`.

### 2. Singleton store di module scope pada runtime SSR

```typescript
// Pseudo-code, tidak untuk dijalankan (salah di Next.js App Router)
export const useCheckoutStore = create<CheckoutState>((set) => ({
  shippingAddress: '',
  setShippingAddress: (addr) => set({ shippingAddress: addr }),
}));
```

Akibatnya: satu instance store Node.js dipakai bersama lintas request sehingga data keranjang atau alamat pengguna A dapat bocor ke HTML pengguna B.

Pendekatan benar: gunakan factory function yang di-scope di dalam React Context per tree dengan `useRef`, dan ambil data sensitif langsung dari DAL server per-request.

### 3. Tiga boolean terpisah untuk status mutasi

```typescript
// Pseudo-code, tidak untuk dijalankan (salah)
const [isLoading, setIsLoading] = useState(false);
const [isSuccess, setIsSuccess] = useState(false);
const [isError, setIsError] = useState(false);
```

Akibatnya: lupa me-reset salah satu flag saat retry menciptakan impossible state (indikator sukses dan error tampil bersamaan).

Pendekatan benar: gunakan discriminated union (`'idle' | 'submitting' | 'success' | 'error'`) yang ditegakkan oleh TypeScript dengan exhaustiveness checking `never`.

### 4. Memvalidasi aturan finansial hanya di client dengan floating-point

```typescript
// Pseudo-code, tidak untuk dijalankan (salah)
const total = Number.parseFloat(priceInput) * Number.parseFloat(qtyInput);
await submitPayment({ total, discountPct: 50 });
```

Akibatnya: payload dapat dimanipulasi via DevTools/cURL untuk memotong harga, sementara floating-point menimbulkan galat pembulatan rupiah.

Pendekatan benar: kirim intent minimal (`itemId`, `qty`, `couponCode`, `amountIdr` integer positif, `idempotencyKey`), lalu biarkan server menghitung ulang harga dan diskon dari database.

> [!WARNING]
> **Jebakan:** Mengandalkan `disabled={isLoading}` pada tombol submit saja tidak mencegah double-submit. Bila request pertama timeout padahal sudah diproses server, klik ulang pengguna tetap menciptakan transaksi ganda tanpa verifikasi `idempotencyKey` di server.

## Di dunia nyata

- **AntreRapi Console (`PT Antre Rapi Nusantara`, `*.antrerapi.test`) — React 19.3 + Vite 8 + TypeScript 7.0 strict:** Aplikasi operasional staf cabang memprioritaskan kecepatan interaksi tanpa kebutuhan SEO. Filter jadwal disimpan di URL agar mudah dibagikan, form reservasi multi-langkah memakai React Hook Form + Zod, data antrean dikelola TanStack Query ber-key `tenantSlug` agar cache tidak tertukar antar-cabang, dan draft wizard di Zustand 5 di-reset saat logout.
- **NusaMarket (`PT Nusa Niaga Digital`, `*.nusamarket.test`) — Next.js 16.5 (App Router) + React 19.3 + TypeScript 7.0 strict:** E-commerce consumer mengandalkan URL `searchParams` yang dibaca Server Component untuk filter katalog SEO-friendly. Checkout menggabungkan form client interaktif dengan Server Action yang memvalidasi ulang stok, ongkir, promo, dan harga dari database di DAL. Keranjang client memakai Context-scoped Zustand agar aman SSR, sementara konfirmasi QRIS dilindungi `idempotencyKey`.
- **FinCore Portal (`Bank Nusantara Digital`, `*.fincore.test`) — Angular 22 (Standalone, Signals, Zoneless, `OnPush` default) + TypeScript 6.0 strict:** Portal perbankan berregulasi ketat memakai `ControlValueAccessor` untuk menjaga input rupiah tetap integer murni (`BR-02`), `AsyncValidatorFn` untuk verifikasi rekening dan NPWP, operator RxJS `exhaustMap` plus `idempotencyKey` untuk anti-double-submit, serta service FSM berbasis Signal (`ApprovalWorkflowService`) guna mengunci aturan Maker–Checker–Verifier (`BR-01`).

Di tim engineering Indonesia, tiga faktor praktis turut membentuk keputusan ini: migrasi bertahap dari codebase lama (Formik, Redux lama, atau Angular `NgModule`/`Zone.js`), jaringan mobile fluktuatif yang memicu double-tap dan timeout sehingga menuntut idempotency, serta kepatuhan UU PDP dan audit keuangan terkait masking NIK/NPWP, pencatatan `auditReason`, dan pembersihan storage saat logout. Memahami alasan di balik perbedaan pola tiap framework membantu tim Anda menjaga konsistensi saat berkolaborasi lintas produk maupun saat berpindah antar-track tanpa terjebak pada kebiasaan lama yang tidak sesuai runtime target.

## Latihan

1. **[Dasar] Audit klasifikasi state halaman manajemen pesanan**
   Petakan `searchKeyword`, `activePage`, `selectedOrderIds`, `ordersList`, `isDeleteModalOpen`, `sidebarCollapsed`, `refundStatus`, dan `promoDraftCode` ke kategori state ideal beserta padanan implementasinya di React 19, Next.js 16, dan Angular 22.
   - *Kriteria selesai:* Kedelapan item memiliki alasan teknis berbasis shareability, masa hidup, atau invalidation, tanpa server cache maupun filter navigasi disimpan di store global.

2. **[Menengah] Kontrak input IDR dan pemetaan error RFC 9457**
   Rancang skema validasi form pencairan dana (`bankCode`, `accountNumber`, `amountIdr`, `npwp`, `notes`) beserta contoh respons JSON `application/problem+json` untuk limit terlampaui dan rekening tidak ditemukan. Jelaskan pemetaannya ke React Hook Form, Server Action Next.js, dan Angular Typed Reactive Forms.
   - *Kriteria selesai:* `amountIdr` terjamin integer positif, contoh JSON mematuhi struktur RFC 9457 (`type`, `title`, `status`, `detail`, `errors`), dan ketiga alur mencantumkan integrasi aksesibilitas (`aria-invalid` / `aria-describedby` / fokus).

3. **[Menengah] Refaktor boolean flags ke FSM + idempotency**
   Ubah state lama (`isSubmitting`, `isPaid`, `isFailed`, `isExpired`) menjadi discriminated union TypeScript dengan fungsi `transition(state, event)` murni, cabang `never`, dan aturan pengelolaan `idempotencyKey`.
   - *Kriteria selesai:* Seluruh boolean status terhapus, transisi ilegal ditolak tanpa mutasi objek asal, retry timeout memakai ulang key yang sama, dan transaksi baru membuat key baru.

4. **[Tantangan] ADR isolasi state SSR untuk migrasi SPA ke Next.js 16**
   Tulis [ADR](../../05-lampiran/glosarium.md#adr) maksimal dua halaman untuk migrasi dashboard penjual dari React SPA (Vite + Zustand global) ke Next.js 16 App Router. Bandingkan opsi arsitektur dan tetapkan rencana pengujian otomatis sebelum rilis.
   - *Kriteria selesai:* ADR memuat Konteks, Opsi & Trade-off, Keputusan, Konsekuensi, serta minimal tiga skenario uji (termasuk simulasi dua request SSR paralel berbeda pengguna dan logout di perangkat bersama).

## Ringkasan

- Pisahkan local UI state, URL `searchParams` (tanpa PII), server cache, shared client store, dan FSM sesuai pemilik serta masa hidupnya.
- React 19 menawarkan fleksibilitas modular (RHF + Zod + Form Actions + Zustand + TanStack Query), Next.js 16 menekankan batas Server Actions/DAL, dan Angular 22 mengandalkan konvensi bawaan (Typed Reactive/Signal Forms, `ControlValueAccessor`, `exhaustMap`, NgRx SignalStore).
- Validasi browser hanya untuk UX; nominal rupiah integer (`BR-02`), total harga, limit, dan otorisasi wajib ditegakkan ulang di server atau BFF.
- Pencegahan double-submit memerlukan penguncian UI (`isPending` atau `exhaustMap`) dan `idempotencyKey` yang diverifikasi server.
- Discriminated union dengan exhaustiveness checking (`never`) menghilangkan impossible state dibanding boolean flags terpisah.
- Pada SSR, store singleton di module scope berisiko membocorkan data antar-request; selalu gunakan scope per-tree Context atau DI.
- Format Problem Details (RFC 9457), aksesibilitas WCAG 2.2 AA, dan pembersihan cache/storage saat logout (UU PDP) adalah standar kesiapan production lintas framework.

## Referensi resmi

- [React Docs: Sharing State Between Components](https://react.dev/learn/sharing-state-between-components)
- [React Docs: `useActionState`](https://react.dev/reference/react/useActionState)
- [Next.js Docs: Updating Data with Server Actions](https://nextjs.org/docs/app/getting-started/updating-data)
- [Angular Docs: Reactive Forms](https://angular.dev/guide/forms/reactive-forms)
- [NgRx Docs: SignalStore](https://ngrx.io/guide/signals)
- [MDN Web Docs: Client-side form validation](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Form_validation)
- [OWASP: Input Validation Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html)
- [Peraturan BPK: UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

---

**Navigasi:** [← P04 · Routing, Data Fetching & Caching](../P04-routing-data-fetching-dan-caching/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P06 · Security, SSR & Hydration Model →](../P06-security-ssr-dan-hydration/README.md)
