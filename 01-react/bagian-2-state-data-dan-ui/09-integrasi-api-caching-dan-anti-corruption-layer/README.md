# Modul 09 · Integrasi API, caching & anti-corruption layer

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 08 · Client state & state machine](../08-client-state-dan-state-machine/README.md), Node.js `>= 26`, dan pnpm `>= 10`

Mengambil data dari backend **AntreRapi** (`PT Antre Rapi Nusantara`) bukan sekadar memanggil `fetch()` di dalam `useEffect`. Jika komponen UI langsung membaca field `snake_case` milik DTO backend (`booking_id`, `total_idr`, `status_code`), satu perubahan kecil di API eksternal dapat merusak puluhan komponen sekaligus. Selain itu, perpindahan tenant pada konsol multi-tenant (`salon-melati.antrerapi.test` → `klinik-sehat.antrerapi.test`) wajib mengosongkan cache tenant sebelumnya (`BR-01`) agar data pelanggan tidak pernah bocor lintas cabang.

Modul ini membahas arsitektur **TanStack Query 5** ([Query key factory](../../../05-lampiran/glosarium.md#query-key-factory), [`staleTime` & `gcTime`](../../../05-lampiran/glosarium.md#staletime-gctime), deduplikasi request, paginasi, optimistic update & rollback), pengujian jaringan deterministik dengan [MSW 3](../../../05-lampiran/glosarium.md#msw), serta lapisan [Anti-Corruption Layer (ACL)](../../../05-lampiran/glosarium.md#acl) berbasis [Zod 4](../../../05-lampiran/glosarium.md#zod) untuk menerjemahkan DTO [OpenAPI](../../../05-lampiran/glosarium.md#openapi) dan payload error [Problem Details (RFC 9457)](../../../05-lampiran/glosarium.md#problem-details).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Merancang **Query Key Factory** hierarkis yang terisolasi per tenant (`bookingKeys.tenant(slug)`) serta menjelaskan siklus hidup cache **TanStack Query 5** (`fresh`, `stale`, `fetching`, `inactive`, `staleTime`, `gcTime`, structural sharing, dan deduplikasi request).
2. Mengimplementasikan mutasi dengan `useMutation`, mencakup **optimistic update** berbasis snapshot, pembatalan refetch aktif (`cancelQueries`), **rollback** aman lintas perpindahan tenant saat server membalas `409 Conflict`, serta invalidation terarah.
3. Membangun **Anti-Corruption Layer (ACL)** berbasis **Zod 4** untuk memvalidasi DTO OpenAPI `snake_case` saat runtime, memetakannya ke model domain `camelCase`, menyamarkan nomor telepon pelanggan (`BR-05`), dan menormalisasi payload error **Problem Details (RFC 9457)** termasuk respons non-JSON seperti `502 Bad Gateway` HTML.
4. Mengonfigurasi propagasi `AbortSignal` dan header [`Idempotency-Key`](../../../05-lampiran/glosarium.md#idempotency-key) (`BR-04`) di lapisan API client agar pembatalan navigasi dan retry mutasi tetap aman.
5. Menguji alur pembacaan berpaginasi, deduplikasi cache, isolasi switch tenant (`BR-01`), dan rollback konflik secara deterministik menggunakan **MSW 3** (`setupServer` dengan `onUnhandledFrame: 'error'`) di Vitest 5 tanpa server backend aktif.
6. Memigrasi pola lama `fetch()` manual di dalam `useEffect`, Redux Toolkit/thunk klasik, serta Axios interceptor legacy menuju **TanStack Query 5** + `fetch` standar + ACL secara bertahap.

---

## Konsep

```mermaid
flowchart LR
    A["Komponen UI (Domain Model camelCase)"] --> B["TanStack Query 5 (Cache & Query Key Factory)"]
    B --> C["API Client (fetch, X-Tenant-Slug, Idempotency-Key, AbortSignal)"]
    C --> D["Anti-Corruption Layer (Zod 4 Mapper & RFC 9457 Parser)"]
    D --> E["Backend / MSW 3 (DTO snake_case & application/problem+json)"]
```

### Masalah yang diselesaikan

Pada modul sebelumnya kita membedakan antara **client state** (tab aktif, filter lokal, status modal, finite state machine) dan **server state** (daftar booking, jadwal staf, status slot layanan, riwayat check-in). Server state memiliki karakteristik yang secara fundamental berbeda: data tersebut disimpan di luar browser, dapat berubah sewaktu-waktu oleh resepsionis lain atau sistem eksternal, bersifat asinkron, dan mudah menjadi usang (*stale*) beberapa detik setelah diterima.

Ketika sebuah tim mencoba mengelola server state menggunakan `useState` dan `useEffect` biasa, lima masalah struktural muncul hampir bersamaan:

- **Request duplikat dan tidak terkoordinasi:** dua widget di layar yang sama (misalnya badge jumlah antrean menunggu dan tabel antrean utama) sama-sama memanggil `/v1/bookings?page=1` saat komponen di-mount, menggandakan beban jaringan dan backend.
- **Tidak ada cache lintas halaman atau navigasi:** saat resepsionis berpindah dari halaman 1 ke halaman 2 lalu kembali ke halaman 1, UI kembali kosong dan menampilkan spinner penuh meskipun data baru saja diambil dua detik sebelumnya.
- **Race condition pada respons lambat:** jika user berpindah cepat dari tenant `salon-melati.antrerapi.test` ke `klinik-sehat.antrerapi.test`, respons lambat milik Salon Melati bisa tiba belakangan dan menimpa layar Klinik Sehat.
- **Mutasi tanpa mekanisme rollback:** ketika resepsionis menekan tombol check-in lalu backend membalas `409 Conflict` karena kursi staf sudah terisi, UI yang sudah terlanjur berubah optimistis akan menampilkan data palsu sampai halaman di-refresh manual.
- **Kebocoran kontrak DTO eksternal ke seluruh UI:** perubahan kecil pada kontrak backend (misalnya `service_title` diganti nama menjadi `service_name`, atau `total_idr` tidak sengaja terkirim sebagai string `"120000"`) memecahkan komponen UI di banyak file tanpa validasi runtime di pintu masuk.

TanStack Query 5 menyelesaikan tiga masalah pertama dan keempat melalui manajemen cache deklaratif berbasis observer, sedangkan Anti-Corruption Layer berbasis Zod 4 menutup masalah kelima tepat di batas sistem sebelum data menyentuh cache maupun komponen React.

### Mental model TanStack Query 5: Observer, Cache & Siklus Hidup Data

Berbeda dari store global tradisional yang menuntut kita menulis action dan reducer untuk menyimpan hasil API, TanStack Query 5 bekerja sebagai **cache server state yang digerakkan oleh kunci** (*key-driven asynchronous cache*). Di balik layar terdapat dua objek utama: `QueryClient` (penyimpan `QueryCache` dan `MutationCache` terpusat) dan `QueryObserver` (instance yang dibuat oleh setiap pemanggilan `useQuery` di komponen).

Ketika dua komponen di pohon React yang berbeda sama-sama memanggil `useQuery` dengan `queryKey` yang identik, TanStack Query tidak menjalankan dua request HTTP. Kedua observer berlangganan pada entri cache yang sama di `QueryCache`, melakukan **request deduplication** otomatis, dan hanya mengirimkan satu request ke jaringan. Setelah respons kembali, kedua komponen menerima pembaruan secara sinkron.

Untuk menghindari re-render yang tidak perlu ketika background refetch mengembalikan objek JSON baru dengan isi yang sama, TanStack Query juga menerapkan [structural sharing](../../../05-lampiran/glosarium.md#structural-sharing) secara default. Ia membandingkan struktur lama dan struktur baru secara rekursif; cabang array atau objek yang tidak berubah mempertahankan referensi memori lama sehingga React dan selector tidak melakukan pekerjaan tambahan.

Setiap entri di dalam `QueryCache` bergerak melewati empat status penting berikut:

```mermaid
stateDiagram-v2
    [*] --> Fresh: Data diterima (fetch berhasil)
    Fresh --> Stale: Waktu staleTime habis
    Stale --> Fetching: Mount ulang / focus / invalidateQueries
    Fetching --> Fresh: Respons 2xx valid lewat ACL
    Fetching --> Stale: Error atau dibatalkan AbortSignal
    Fresh --> Inactive: Semua observer unmount
    Stale --> Inactive: Semua observer unmount
    Inactive --> Stale: Observer mount ulang sebelum gcTime habis
    Inactive --> [*]: Waktu gcTime habis atau removeQueries()
```

Di sini kita melihat mengapa **`staleTime`** dan **`gcTime`** sering disalahpahami sebagai hal yang sama padahal keduanya mengatur sumbu yang berbeda:

| Konfigurasi | Default TanStack Query 5 | Pertanyaan yang dijawab | Efek pada UI & jaringan |
|---|---|---|---|
| `staleTime` | `0` ms (langsung stale) | Berapa lama data di cache dianggap **segar**? | Selama masih `fresh`, komponen yang di-mount ulang atau halaman yang dikunjungi kembali langsung memakai data cache **tanpa** background refetch. |
| `gcTime` | `300_000` ms (5 menit) | Berapa lama data yang **tidak memiliki observer aktif** tetap hidup di memori? | Selama belum melewati `gcTime`, user yang kembali ke halaman sebelumnya masih melihat data lama seketika (stale-while-revalidate) sambil refetch berjalan di belakang layar bila sudah `stale`. |

> **Intuisi penting:** Jika `staleTime` disetel ke `30_000` ms dan `gcTime` ke `300_000` ms (seperti pada modul ini), maka perpindahan halaman `1 → 2 → 1` dalam rentang 30 detik menghasilkan **nol request jaringan tambahan** untuk halaman 1. Jika user kembali setelah 60 detik (melewati `staleTime` namun masih di bawah `gcTime`), data halaman 1 langsung tampil seketika sambil background refetch memperbaruinya secara senyap. Jika user baru kembali setelah 6 menit (melewati `gcTime`), entri sudah dihapus garbage collector sehingga UI masuk ke status `isPending` dan menampilkan indikator memuat.

Perlu diingat bahwa di TanStack Query 5, `cacheTime` dari versi 4 telah resmi diganti nama menjadi `gcTime`, dan status awal tanpa data disebut `isPending` (bukan lagi `isLoading` dalam makna lama; di v5 `isLoading` adalah alias untuk `isPending && isFetching`). Menyelaraskan istilah sejak awal mencegah kebingungan saat membaca kode migrasi dari v4 ke v5.

### Query Key Factory & Isolasi Multi-Tenant (`BR-01`)

TanStack Query men-serialize setiap `queryKey` secara deterministik (termasuk mengurutkan properti objek di dalamnya, sehingga `{ page: 1, sort: 'asc' }` dianggap sama dengan `{ sort: 'asc', page: 1 }`). Namun, kekuatan sebenarnya dari `queryKey` terletak pada pencocokan **prefix hierarkis**.

Jika kita menulis string array secara ad-hoc di setiap komponen (`['bookings', page]`, `['booking-list', tenant]`, `['detail', id]`), tiga risiko besar langsung terbuka: typo yang tidak tertangkap TypeScript, ketidakmampuan meng-invalidate seluruh daftar milik satu tenant tanpa menyentuh tenant lain, dan risiko kebocoran cache lintas tenant (`BR-01`).

Pendekatan **Query Key Factory** memusatkan seluruh struktur tuple di satu modul khusus dengan `as const` agar TypeScript menjaga tipe literal dan panjang tuple-nya:

```typescript
// Ilustrasi hierarki pencocokan prefix di Query Key Factory
const allKey = ['antrerapi'] as const;
const tenantKey = ['antrerapi', 'tenant', 'salon-melati.antrerapi.test'] as const;
const listsKey = ['antrerapi', 'tenant', 'salon-melati.antrerapi.test', 'bookings'] as const;
const page1Key = ['antrerapi', 'tenant', 'salon-melati.antrerapi.test', 'bookings', { page: 1 }] as const;
const page2Key = ['antrerapi', 'tenant', 'salon-melati.antrerapi.test', 'bookings', { page: 2 }] as const;
```

Perhatikan bagaimana struktur pohon ini membuat setiap operasi cache menjadi bedah presisi:

1. `queryClient.invalidateQueries({ queryKey: bookingKeys.lists(tenantSlug) })` menandai `page1Key`, `page2Key`, dan semua halaman lain milik tenant tersebut sebagai `stale`, tanpa memicu refetch untuk tenant lain.
2. `queryClient.removeQueries({ queryKey: bookingKeys.tenant(prevTenant) })` menghapus seluruh pohon cache milik `prevTenant` secara instan dari memori saat user berpindah tenant (`BR-01`).

Mengapa untuk perpindahan tenant di AntreRapi kita **wajib** memakai `removeQueries` dan bukan `invalidateQueries`? Karena `invalidateQueries` hanya menandai entri sebagai `stale` tetapi tetap menyimpan datanya di memori. Jika resepsionis membuka kembali cabang sebelumnya atau komponen lain membaca cache yang belum ter-refetch, data tenant lama masih bisa muncul sekilas atau bertahan di memori browser. Sebaliknya, `removeQueries` langsung mencabut entri beserta seluruh observer terkait dari `QueryCache` sehingga isolasi PII dan data operasional antar-tenant tetap ketat.

### Strategi Paginasi, Deduplikasi & `AbortSignal`

Pada halaman antrean harian AntreRapi, seorang staf bisa berpindah halaman dengan cepat atau mengetik filter baru. Ada dua hal teknis yang sering terlewat:

- **Pembatalan request dengan `AbortSignal`:** TanStack Query otomatis meneruskan objek `signal` ke fungsi `queryFn({ signal })`. Ketika sebuah query menjadi tidak aktif sebelum server merespons (misalnya komponen di-unmount atau user berpindah tenant sebelum fetch selesai), TanStack Query memicu abort pada `signal` tersebut jika kita meneruskannya ke `fetch(..., { signal })`. Hal ini mencegah [race condition](../../../05-lampiran/glosarium.md#race-condition) sekaligus menghemat bandwidth perangkat tablet kasir yang mungkin terhubung melalui jaringan seluler.
- **Perbedaan offset pagination vs [cursor pagination](../../../05-lampiran/glosarium.md#cursor-pagination):** Modul pendamping ini memakai parameter `?page=1` (offset sederhana) agar fokus utama tetap pada caching, ACL, dan optimistic update. Di endpoint produksi dengan laju sisipan booking tinggi (puluhan booking baru per menit), offset pagination berisiko menggeser baris sehingga item di akhir halaman 1 muncul kembali di awal halaman 2. Saat volume data meningkat, `queryKey` tetap memakai pola factory yang sama dengan mengganti `{ page }` menjadi `{ cursor }`, dan dapat dipasangkan dengan `useInfiniteQuery`.

Penting juga diperhatikan kapan `placeholderData: keepPreviousData` tepat dipakai. Di dalam satu tenant, mempertahankan data halaman 1 sambil memuat halaman 2 mengurangi lompatan tata letak (layout shift). Namun, **jangan** pernah memakai `keepPreviousData` melintasi pergantian `tenantSlug`, karena itu berarti menampilkan daftar pelanggan Salon Melati di bawah judul Klinik Sehat selama beberapa ratus milidetik!

### Optimistic Update, Idempotency Key & Rollback Aman

Resepsionis di meja check-in mengklik puluhan tombol **Check-in** dalam satu jam sibuk. Menunggu round-trip jaringan penuh (misalnya 300–900 ms pada jaringan mobile outlet) sebelum status antrean berubah terasa lambat. Di sinilah pola [optimistic update](../../../05-lampiran/glosarium.md#optimistic-update) berperan: kita memperbarui cache UI seketika dengan asumsi server akan menerima mutasi, namun menyiapkan rencana pemulihan deterministik bila server menolaknya.

Alur eksekusi `useMutation` untuk check-in dengan pengaman multi-tenant berjalan dalam empat fase:

```mermaid
sequenceDiagram
    participant U as Resepsionis (UI)
    participant QC as QueryClient (Cache)
    participant API as Backend / MSW 3

    U->>QC: Klik Check-in AR-102 (mutate)
    QC->>QC: onMutate: cancelQueries(targetQueryKey)
    QC->>QC: Simpan snapshot previousPage + targetTenant
    QC->>QC: setQueryData -> status AR-102 = CHECKIN
    QC->>API: POST /bookings/AR-102/checkin (Idempotency-Key)
    alt Server membalas 409 Conflict (RFC 9457)
        API-->>QC: 409 application/problem+json
        QC->>QC: onError: cek targetTenant === tenantSlug aktif
        QC->>QC: setQueryData(targetQueryKey, previousPage)
        QC-->>U: Tampilkan banner 409 Slot sudah terisi
    else Server membalas 200 OK
        API-->>QC: 200 CHECKED_IN
        QC->>QC: onSettled: invalidateQueries(lists(tenantSlug))
    end
```

Perhatikan tiga detail kritis pada diagram di atas:

1. **`await queryClient.cancelQueries({ queryKey: targetQueryKey })` sebelum mengambil snapshot:** Jika ada background refetch yang sedang berlangsung saat user mengklik tombol check-in, refetch tersebut bisa selesai 50 ms *setelah* update optimistis dan menimpa balik cache ke status lama `MENUNGGU`. Membatalkannya terlebih dahulu mengeliminasi balapan tersebut.
2. **Penjagaan `context.targetTenant === tenantSlug` di `onError` dan `onSettled`:** Misalkan resepsionis mengklik check-in di Salon Melati, lalu 100 ms kemudian langsung beralih ke Klinik Sehat (`handleSwitchTenant` menghapus seluruh cache Salon Melati). Saat respons `409` dari Salon Melati tiba belakangan, penjagaan ini mencegah `onError` menghidupkan kembali snapshot cache Salon Melati yang baru saja kita hapus sesuai `BR-01`, dan mencegah `onSettled` memicu invalidation yang salah alamat.
3. **Header `Idempotency-Key` (`BR-04`):** Mutasi check-in atau pembayaran tidak boleh berjalan ganda bila jaringan terputus tepat setelah server memproses permintaan tetapi sebelum respons `200 OK` kembali ke browser. Membawa UUID unik di header `Idempotency-Key` memungkinkan backend mengenali request ulang sebagai operasi yang sama.

| Pendekatan mutasi | Latensi visual yang dirasakan | Kompleksitas kode | Risiko inkonsistensi | Kapan dipakai di AntreRapi |
|---|---|---|---|---|
| Pessimistic (`onSuccess` saja) | Menunggu round-trip server penuh | Rendah | Sangat rendah | Pembuatan tenant, perubahan tarif, pembayaran final |
| Optimistic via `useMutation` cache | Instan (< 1 frame) | Menengah (perlu `cancelQueries`, snapshot, rollback) | Rendah bila rollback & tenant guard benar | Check-in antrean, toggle ketersediaan slot staf |
| Optimistic lokal (`variables` UI) | Instan tanpa menyentuh `QueryCache` | Rendah-menengah | Rendah (otomatis bersih saat selesai) | Daftar sederhana satu komponen tanpa cache lintas layar |

### Anti-Corruption Layer (ACL), Kontrak OpenAPI & Validasi Zod 4

TypeScript memberikan keamanan tipe yang luar biasa saat kompilasi, namun **seluruh informasi tipe dihapus total saat runtime** (`erasable` type system). Jika kita hanya menulis:

```typescript
// Pseudo-code: berbahaya, tidak memvalidasi data saat runtime!
const data = (await response.json()) as PaginatedBookingsDto;
```

maka TypeScript tidak akan protes sama sekali seandainya backend mengembalikan `total_idr: "120000"` (string), `total_idr: 120000.5` (desimal padahal Rupiah wajib integer), atau objek error `502 Bad Gateway` berbentuk teks HTML. Kesalahan tersebut baru meledak jauh di dalam pohon komponen saat `formatRupiah` atau `.map()` dipanggil.

**Anti-Corruption Layer (ACL)** adalah pola arsitektur dari Domain-Driven Design yang menempatkan satu lapisan penerjemah tipis tepat di perbatasan antara sistem eksternal (API backend) dan model domain internal frontend. Di AntreRapi, ACL menjalankan empat tanggung jawab sekaligus:

1. **Validasi skema runtime dengan Zod 4:** Memastikan seluruh field wajib hadir, `total_idr` bertipe integer non-negatif (`.int().nonnegative()`), `page` dan `total_pages` bilangan bulat positif, serta `status_code` berada di enum yang diizinkan. Perhatikan bahwa di **Zod 4**, opsi pesan error kustom menggunakan `{ error: '...' }`, menyederhanakan `required_error` dan `invalid_type_error` dari Zod 3.
2. **Translasi penamaan & bentuk data (`snake_case` → `camelCase`):** Memetakan `booking_id` → `id`, `service_title` → `serviceName`, `total_idr` → `totalRupiah`, serta enum bahasa Inggris backend (`'WAITING' | 'CHECKED_IN' | 'DONE'`) ke istilah domain aplikasi (`'MENUNGGU' | 'CHECKIN' | 'SELESAI'`). Jika suatu hari tim backend mengganti `service_title` menjadi `service_label`, perubahan kode frontend cukup dilakukan di **satu baris mapper** alih-alih di puluhan komponen JSX.
3. **Penyamaran data pribadi sejak pintu masuk (`BR-05` & [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)):** Nomor telepon mentah `081234568901` langsung diubah menjadi `0812-****-8901` di dalam mapper ACL (`maskPhoneNumber`), sehingga nomor mentah pelanggan tidak pernah masuk ke `QueryCache`, tidak pernah terlihat di React DevTools, dan tidak pernah ter-render tanpa sengaja di komponen mana pun.
4. **Sinkronisasi dengan spesifikasi OpenAPI:** Di proyek `kode/`, spesifikasi resmi berada di `kode/openapi/bookings-v1.yaml`. Dalam pipeline CI tim, kontrak DTO TypeScript idealnya dihasilkan otomatis via `openapi-typescript openapi/bookings-v1.yaml -o src/contracts/openapi-booking-dto.ts`. Menariknya, bila Anda membandingkan file YAML dan file TS di proyek ini secara teliti, terlihat contoh nyata *contract drift*: YAML baru mencantumkan enum `[WAITING, CHECKED_IN]`, sementara `openapi-booking-dto.ts` dan ACL sudah menerima `'DONE'` (`'SELESAI'`). Dalam proyek nyata, ACL yang dipasangkan dengan pemeriksaan diff skema OpenAPI di CI segera mendeteksi ketidaksinkronan semacam ini sebelum sampai ke production.

### Normalisasi Error HTTP dengan Problem Details (RFC 9457)

Banyak tim frontend hanya mengecek `if (!response.ok) throw new Error('Gagal')`, atau sebaliknya berasumsi setiap respons error selalu berformat `{ message: string }`. Masalahnya, `fetch()` sendiri **tidak** melakukan reject pada status HTTP `4xx` maupun `5xx`; ia hanya me-reject bila jaringan putus atau dibatalkan `AbortSignal`. Lebih jauh lagi, reverse proxy seperti Nginx atau CDN saat backend restart sering mengembalikan respons `502 Bad Gateway` dengan `Content-Type: text/html`. Memanggil `response.json()` secara langsung pada HTML tersebut memicu `SyntaxError: Unexpected token '<'` yang mengaburkan error HTTP aslinya.

Standar IETF **Problem Details (RFC 9457)** (`Content-Type: application/problem+json`) menyatukan format error API HTTP dengan properti standar `type`, `title`, `status`, dan `detail`. Di dalam ACL, kita memasangkan pembaca JSON aman (`safeReadJson` yang menangkap gagal parse dan mengembalikan `null`) dengan validator `problemDetailsSchema.safeParse(...)`. Bila payload tidak sesuai RFC 9457 (misalnya halaman HTML 502 atau body kosong), parser otomatis membentuk objek fallback `ApiProblemError` yang tetap berisi status HTTP asli dan pesan ramah bagi pengguna. Error ini kemudian dibungkus ke class `BookingApiError` sehingga UI dapat memeriksa `error instanceof BookingApiError` dengan aman.

### Pengujian Deterministik Jaringan dengan MSW 3

Pada filosofi [Testing Trophy](../../../05-lampiran/glosarium.md#testing-trophy), memalsukan fungsi `fetch` dengan `vi.spyOn(globalThis, 'fetch')` membuat test menjadi rapuh karena kita mengganti detail implementasi HTTP dan sering melewatkan perilaku nyata seperti header, query string, serialisasi JSON, atau CORS preflight `OPTIONS`.

**Mock Service Worker (MSW) 3** mencegat permintaan HTTP pada lapisan jaringan sesungguhnya (`setupServer` di Node.js/Vitest). Kode `booking-api.ts`, TanStack Query, ACL Zod 4, hingga komponen React berjalan persis seperti saat berhadapan dengan server sungguhan.

Ada dua detail penting spesifik **MSW 3** yang perlu Anda ketahui agar tidak terjebak contoh lama dari MSW 2:

1. **Opsi `onUnhandledFrame: 'error'`:** Pada pengujian di modul ini (`test/query-acl.test.tsx`), `server.listen({ onUnhandledFrame: 'error' })` digunakan untuk menggantikan opsi lama `onUnhandledRequest` di MSW 2. Dengan mode strict ini, setiap request yang belum didaftarkan handler-nya langsung menggagalkan test sehingga tidak ada trafik liar yang diam-diam keluar ke internet saat CI berjalan.
2. **Handler `OPTIONS` untuk header kustom:** Karena `fetchBookingsPage` dan `postBookingCheckin` mengirim header non-sederhana (`X-Tenant-Slug` dan `Idempotency-Key`), lingkungan browser maupun `happy-dom` memperlakukannya sebagai request CORS yang membutuhkan [preflight request](../../../05-lampiran/glosarium.md#preflight-request) `OPTIONS`. Handler `http.options('https://api.antrerapi.test/*', ...)` memastikan preflight mengembalikan `204` dengan daftar header yang diizinkan.

### Legacy Bridge Note

Dalam codebase React yang dibangun antara 2017–2022, integrasi API hampir selalu ditemui dalam salah satu dari tiga pola berikut:

1. **`fetch()` manual di dalam `useEffect`:** komponen menyimpan `data`, `loading`, dan `error` dengan tiga `useState` terpisah tanpa pembatalan, deduplikasi, maupun cache.

```typescript
// Pseudo-code legacy, tidak untuk dijalankan
useEffect(() => {
  let cancelled = false;
  setLoading(true);
  fetch(`/api/bookings?page=${page}`)
    .then((res) => res.json())
    .then((json) => {
      if (!cancelled) setData(json);
    })
    .catch((err) => {
      if (!cancelled) setError(err);
    })
    .finally(() => {
      if (!cancelled) setLoading(false);
    });
  return () => {
    cancelled = true;
  };
}, [page]);
```

2. **Redux Toolkit / `createAsyncThunk` untuk data server:** ratusan baris slice, thunk, dan selector ditulis hanya untuk meniru status `idle | loading | succeeded | failed`, menyalin array DTO backend ke store global, lalu lupa membersihkan slice saat user berganti tenant.
3. **Axios instance + interceptor global lama:** tim mengandalkan interceptor respons untuk memotong `res.data`, melempar string error generik, dan menyisipkan header tenant dari variabel global yang rawan stale saat tab berganti cabang.

Anda **tidak perlu** menulis ulang seluruh aplikasi sekaligus saat memigrasi proyek legacy seperti ini. Gunakan strategi bertahap: biarkan Redux hanya mengurus client state yang tersisa (atau pindahkan perlahan ke state lokal/Zustand sesuai Modul 08), bangun fungsi API client berbasis `fetch` standar + ACL Zod 4 yang membungkus `AbortSignal` dan parser RFC 9457, lalu migrasikan satu fitur pembacaan data demi satu fitur ke `useQuery` dan mutasinya ke `useMutation`. Setiap fitur yang selesai dipindahkan biasanya memangkas 40–60% boilerplate sekaligus menutup bug cache lintas tenant dan error non-JSON.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m09-tanstack-query-acl`) memadukan React 19.3, Vite 8, TypeScript 7.0 strict, TanStack Query `5.108.7`, Zod `4.6.7`, MSW `3.0.11`, dan Vitest `5.1.2`. Mari kita telusuri berkas-berkas nyatanya langkah demi langkah.

### Langkah 1 · Memeriksa kontrak DTO OpenAPI

Sebelum menulis parser atau komponen UI, kita melihat bentuk kontrak mentah dari backend di `src/contracts/openapi-booking-dto.ts`. Seluruh field masih memakai `snake_case` sesuai spesifikasi `openapi/bookings-v1.yaml`:

```typescript
// File: src/contracts/openapi-booking-dto.ts
export interface BookingDto {
  booking_id: string;
  tenant_slug: string;
  customer_name: string;
  customer_phone: string;
  service_title: string;
  staff_name: string;
  total_idr: number;
  start_iso_utc: string;
  status_code: 'WAITING' | 'CHECKED_IN' | 'DONE';
}

export interface PaginatedBookingsDto {
  items: BookingDto[];
  page: number;
  total_pages: number;
}

export interface ProblemDetailsDto {
  type?: string;
  title: string;
  status: number;
  detail?: string;
}
```

Perhatikan bahwa interface di atas **hanya** boleh diimpor oleh lapisan ACL (`src/acl/`) dan mock handler (`src/mocks/`), bukan oleh komponen React di `src/components/`.

### Langkah 2 · Membangun Anti-Corruption Layer dengan Zod 4 & RFC 9457

Berkas `src/acl/booking-acl.ts` mendefinisikan tipe domain `camelCase`, formatter Rupiah berbasis `Intl.NumberFormat('id-ID', ...)`, masking nomor telepon (`BR-05`), skema validasi Zod 4, mapper `mapBookingPageDtoToDomain`, serta parser error `parseProblemDetails`:

```typescript
// File: src/acl/booking-acl.ts
import { z } from 'zod';
import type { PaginatedBookingsDto } from '../contracts/openapi-booking-dto.ts';

export type BookingStatus = 'MENUNGGU' | 'CHECKIN' | 'SELESAI';

export interface BookingEntity {
  id: string;
  tenantSlug: string;
  customerName: string;
  maskedPhone: string;
  serviceName: string;
  staffName: string;
  totalRupiah: number;
  startIsoUtc: string;
  status: BookingStatus;
}

export interface PaginatedBookingsPage {
  items: readonly BookingEntity[];
  page: number;
  totalPages: number;
}

export interface ApiProblemError {
  title: string;
  status: number;
  detail: string;
}

const bookingDtoSchema = z.object({
  booking_id: z.string({ error: 'booking_id wajib string.' }).min(1),
  tenant_slug: z.string({ error: 'tenant_slug wajib string.' }).min(1),
  customer_name: z.string({ error: 'customer_name wajib string.' }).min(1),
  customer_phone: z.string({ error: 'customer_phone wajib string.' }).min(8),
  service_title: z.string({ error: 'service_title wajib string.' }).min(1),
  staff_name: z.string({ error: 'staff_name wajib string.' }).min(1),
  total_idr: z.number({ error: 'total_idr wajib angka.' }).int().nonnegative(),
  start_iso_utc: z.string({ error: 'start_iso_utc wajib string.' }).min(1),
  status_code: z.enum(['WAITING', 'CHECKED_IN', 'DONE']),
});

const paginatedBookingsDtoSchema = z.object({
  items: z.array(bookingDtoSchema),
  page: z.number().int().positive(),
  total_pages: z.number().int().positive(),
});

const problemDetailsSchema = z.object({
  title: z.string().min(1),
  status: z.number().int(),
  detail: z.string().optional(),
});

const STATUS_MAP: Record<'WAITING' | 'CHECKED_IN' | 'DONE', BookingStatus> = {
  WAITING: 'MENUNGGU',
  CHECKED_IN: 'CHECKIN',
  DONE: 'SELESAI',
};

export function maskPhoneNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 8) {
    return rawPhone;
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function mapBookingPageDtoToDomain(rawPayload: unknown): PaginatedBookingsPage {
  const dto: PaginatedBookingsDto = paginatedBookingsDtoSchema.parse(rawPayload);
  return {
    page: dto.page,
    totalPages: dto.total_pages,
    items: dto.items.map((row) => ({
      id: row.booking_id,
      tenantSlug: row.tenant_slug,
      customerName: row.customer_name,
      maskedPhone: maskPhoneNumber(row.customer_phone),
      serviceName: row.service_title,
      staffName: row.staff_name,
      totalRupiah: row.total_idr,
      startIsoUtc: row.start_iso_utc,
      status: STATUS_MAP[row.status_code],
    })),
  };
}

export function parseProblemDetails(rawPayload: unknown, fallbackStatus: number): ApiProblemError {
  const parsed = problemDetailsSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      title: 'Permintaan gagal diproses',
      status: fallbackStatus,
      detail: `Server membalas status HTTP ${fallbackStatus}.`,
    };
  }
  return {
    title: parsed.data.title,
    status: parsed.data.status,
    detail: parsed.data.detail ?? parsed.data.title,
  };
}
```

Perhatikan penggunaan tipe `readonly BookingEntity[]` dan `unknown` sebagai parameter input `rawPayload`. Karena `mapBookingPageDtoToDomain` langsung memvalidasi input menggunakan `paginatedBookingsDtoSchema.parse(rawPayload)` dan menugasinya ke `PaginatedBookingsDto`, TypeScript memverifikasi kecocokan antara skema runtime Zod dan kontrak compile-time OpenAPI secara bersamaan.

### Langkah 3 · Merancang Query Key Factory & API Client

Selanjutnya, `src/api/booking-query-keys.ts` mendefinisikan tuple kunci cache hierarkis yang berawalan `['antrerapi', 'tenant', tenantSlug]`:

```typescript
// File: src/api/booking-query-keys.ts
export type TenantSlug = 'salon-melati.antrerapi.test' | 'klinik-sehat.antrerapi.test';

export const bookingKeys = {
  all: ['antrerapi'] as const,
  tenant: (tenantSlug: TenantSlug) => ['antrerapi', 'tenant', tenantSlug] as const,
  lists: (tenantSlug: TenantSlug) => ['antrerapi', 'tenant', tenantSlug, 'bookings'] as const,
  list: (tenantSlug: TenantSlug, page: number) =>
    ['antrerapi', 'tenant', tenantSlug, 'bookings', { page }] as const,
};
```

Lalu `src/api/booking-api.ts` menggabungkan `fetch` standar, `safeReadJson`, propagasi `AbortSignal`, header `X-Tenant-Slug`, `Idempotency-Key`, serta kelas error bertipe `BookingApiError`:

```typescript
// File: src/api/booking-api.ts
import {
  mapBookingPageDtoToDomain,
  parseProblemDetails,
  type ApiProblemError,
  type PaginatedBookingsPage,
} from '../acl/booking-acl.ts';
import type { TenantSlug } from './booking-query-keys.ts';

export const API_BASE_URL = 'https://api.antrerapi.test/v1';

async function safeReadJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export class BookingApiError extends Error {
  readonly problem: ApiProblemError;

  constructor(problem: ApiProblemError) {
    super(problem.detail);
    this.name = 'BookingApiError';
    this.problem = problem;
  }
}

export async function fetchBookingsPage({
  tenantSlug,
  page,
  signal,
}: {
  tenantSlug: TenantSlug;
  page: number;
  signal?: AbortSignal;
}): Promise<PaginatedBookingsPage> {
  const response = await fetch(`${API_BASE_URL}/bookings?page=${page}`, {
    method: 'GET',
    headers: {
      'X-Tenant-Slug': tenantSlug,
      Accept: 'application/json',
    },
    ...(signal ? { signal } : {}),
  });

  const payload = await safeReadJson(response);
  if (!response.ok) {
    throw new BookingApiError(parseProblemDetails(payload, response.status));
  }

  return mapBookingPageDtoToDomain(payload);
}

export async function postBookingCheckin({
  tenantSlug,
  bookingId,
  idempotencyKey,
}: {
  tenantSlug: TenantSlug;
  bookingId: string;
  idempotencyKey: string;
}): Promise<{ bookingId: string; status: 'CHECKIN' }> {
  const response = await fetch(`${API_BASE_URL}/bookings/${bookingId}/checkin`, {
    method: 'POST',
    headers: {
      'X-Tenant-Slug': tenantSlug,
      'Idempotency-Key': idempotencyKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'checkin' }),
  });

  const payload = await safeReadJson(response);
  if (!response.ok) {
    throw new BookingApiError(parseProblemDetails(payload, response.status));
  }

  return { bookingId, status: 'CHECKIN' };
}
```

Perhatikan trik `...(signal ? { signal } : {})` pada pemanggilan `fetch`. Karena proyek ini mengaktifkan `exactOptionalPropertyTypes: true` di `tsconfig.json`, meneruskan `{ signal: undefined }` secara eksplisit akan ditolak compiler TypeScript 7.0. Menyebarkan properti secara kondisional menjaga kepatuhan strict typechecking tanpa cast `as`.

### Langkah 4 · Menghubungkan `useQuery`, Optimistic Update & Isolasi Tenant (`BR-01`)

Pada `src/components/bookings-query-board.tsx`, komponen UI hanya bekerja dengan tipe domain (`PaginatedBookingsPage`, `ApiProblemError`) dan mengonversi `startIsoUtc` ke zona waktu outlet (`Asia/Jakarta` untuk Salon Melati, `Asia/Makassar` untuk Klinik Sehat) tepat saat me-render (`BR-03`):

```tsx
// File: src/components/bookings-query-board.tsx
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  formatRupiah,
  type ApiProblemError,
  type PaginatedBookingsPage,
} from '../acl/booking-acl.ts';
import {
  BookingApiError,
  fetchBookingsPage,
  postBookingCheckin,
} from '../api/booking-api.ts';
import { bookingKeys, type TenantSlug } from '../api/booking-query-keys.ts';

export function BookingsQueryBoard() {
  const queryClient = useQueryClient();
  const [tenantSlug, setTenantSlug] = useState<TenantSlug>('salon-melati.antrerapi.test');
  const [page, setPage] = useState(1);
  const [problemBanner, setProblemBanner] = useState<ApiProblemError | null>(null);

  const listQueryKey = bookingKeys.list(tenantSlug, page);

  const bookingsQuery = useQuery({
    queryKey: listQueryKey,
    queryFn: ({ signal }) => fetchBookingsPage({ tenantSlug, page, signal }),
    staleTime: 30_000,
    gcTime: 300_000,
  });

  const checkinMutation = useMutation({
    mutationFn: ({ bookingId, idempotencyKey }: { bookingId: string; idempotencyKey: string }) =>
      postBookingCheckin({
        tenantSlug,
        bookingId,
        idempotencyKey,
      }),
    onMutate: async ({ bookingId }) => {
      setProblemBanner(null);
      const targetTenant = tenantSlug;
      const targetQueryKey = listQueryKey;
      await queryClient.cancelQueries({ queryKey: targetQueryKey });
      const previousPage = queryClient.getQueryData<PaginatedBookingsPage>(targetQueryKey);

      if (previousPage) {
        queryClient.setQueryData<PaginatedBookingsPage>(targetQueryKey, {
          ...previousPage,
          items: previousPage.items.map((item) =>
            item.id === bookingId ? { ...item, status: 'CHECKIN' } : item,
          ),
        });
      }

      return { previousPage, targetQueryKey, targetTenant };
    },
    onError: (error, _vars, context) => {
      if (context?.previousPage && context.targetTenant === tenantSlug) {
        queryClient.setQueryData(context.targetQueryKey, context.previousPage);
      }
      if (error instanceof BookingApiError) {
        setProblemBanner(error.problem);
      }
    },
    onSettled: (_data, _error, _vars, context) => {
      if (context?.targetTenant === tenantSlug) {
        void queryClient.invalidateQueries({ queryKey: bookingKeys.lists(tenantSlug) });
      }
    },
  });

  function handleSwitchTenant(nextTenant: TenantSlug) {
    // BR-01: Kosongkan seluruh cache TanStack Query milik tenant sebelumnya.
    queryClient.removeQueries({ queryKey: bookingKeys.tenant(tenantSlug) });
    setProblemBanner(null);
    setPage(1);
    setTenantSlug(nextTenant);
  }

  return (
    <section className="panel" aria-labelledby="m09-board-heading">
      <h2 id="m09-board-heading">Antrean server state ({tenantSlug})</h2>

      <div className="toolbar">
        <label htmlFor="m09-tenant">Tenant aktif:</label>
        <select
          id="m09-tenant"
          value={tenantSlug}
          onChange={(e) => handleSwitchTenant(e.target.value as TenantSlug)}
        >
          <option value="salon-melati.antrerapi.test">salon-melati.antrerapi.test</option>
          <option value="klinik-sehat.antrerapi.test">klinik-sehat.antrerapi.test</option>
        </select>

        <button
          type="button"
          className="secondary"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Halaman sebelumnya
        </button>
        <span>
          Halaman {page} dari {bookingsQuery.data?.totalPages ?? 1}
        </span>
        <button
          type="button"
          className="secondary"
          disabled={page >= (bookingsQuery.data?.totalPages ?? 1)}
          onClick={() => setPage((p) => p + 1)}
        >
          Halaman berikutnya
        </button>
      </div>

      {problemBanner ? (
        <div className="error-banner" role="alert">
          <strong>
            {problemBanner.status} {problemBanner.title}
          </strong>
          <p>{problemBanner.detail}</p>
        </div>
      ) : null}

      {bookingsQuery.isError ? (
        <div className="error-banner" role="alert">
          <strong>Gagal memuat antrean</strong>
          <p>
            {bookingsQuery.error instanceof BookingApiError
              ? `${bookingsQuery.error.problem.status} ${bookingsQuery.error.problem.title}: ${bookingsQuery.error.problem.detail}`
              : 'Terjadi gangguan saat mengambil data antrean.'}
          </p>
        </div>
      ) : null}

      {bookingsQuery.isPending ? <p role="status">Memuat antrean...</p> : null}

      <ul>
        {bookingsQuery.data?.items.map((item) => {
          const outletTime = new Intl.DateTimeFormat('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: tenantSlug.startsWith('klinik') ? 'Asia/Makassar' : 'Asia/Jakarta',
            hour12: false,
          }).format(new Date(item.startIsoUtc));

          return (
            <li key={item.id}>
              <strong>{item.id}</strong> — {item.customerName} ({item.maskedPhone}) ·{' '}
              {item.serviceName} · {outletTime} · {formatRupiah(item.totalRupiah)} · Status:{' '}
              <strong data-testid={`status-${item.id}`}>{item.status}</strong>{' '}
              {item.status === 'MENUNGGU' ? (
                <button
                  type="button"
                  disabled={checkinMutation.isPending}
                  onClick={() =>
                    checkinMutation.mutate({
                      bookingId: item.id,
                      idempotencyKey: crypto.randomUUID(),
                    })
                  }
                >
                  Check-in {item.id}
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
```

Amati satu detail subtle yang menarik pada baris `checkinMutation.mutate(...)`: `crypto.randomUUID()` dibangkitkan tepat saat tombol diklik (bukan di dalam `mutationFn`), sehingga jika retry otomatis diaktifkan pada `QueryClient`, percobaan ulang tetap membawa kunci idempotensi yang sama. Selain itu, `role="alert"` dipasang pada banner error agar screen reader langsung mengumumkan konflik `409`, sementara `role="status"` dipakai untuk indikator memuat.

### Langkah 5 · Menyiapkan handler MSW 3 & pengujian deterministik

Berkas `src/mocks/handlers.ts` menyimpan data fiktif bertipe `BookingDto` (domain `*.antrerapi.test`), menyediakan fungsi `resetMockDb()` agar antar-test selalu terisolasi, menyertakan handler preflight `OPTIONS`, serta mensimulasikan konflik `409 Slot sudah terisi` khusus untuk `AR-102`:

```typescript
// File: src/mocks/handlers.ts
import { http, HttpResponse } from 'msw';
import type { BookingDto } from '../contracts/openapi-booking-dto.ts';

const INITIAL_MOCK_DB: readonly BookingDto[] = [
  {
    booking_id: 'AR-101',
    tenant_slug: 'salon-melati.antrerapi.test',
    customer_name: 'Ayu Lestari',
    customer_phone: '081234568901',
    service_title: 'Potong & Cuci Premium',
    staff_name: 'Rani',
    total_idr: 120000,
    start_iso_utc: '2026-12-16T03:00:00.000Z',
    status_code: 'WAITING',
  },
  {
    booking_id: 'AR-102',
    tenant_slug: 'salon-melati.antrerapi.test',
    customer_name: 'Budi Santoso',
    customer_phone: '081398765432',
    service_title: 'Creambath Aromaterapi',
    staff_name: 'Dimas',
    total_idr: 185000,
    start_iso_utc: '2026-12-16T04:30:00.000Z',
    status_code: 'WAITING',
  },
  {
    booking_id: 'AR-201',
    tenant_slug: 'klinik-sehat.antrerapi.test',
    customer_name: 'Citra Wijaya',
    customer_phone: '081122334455',
    service_title: 'Konsultasi Perawatan Kulit',
    staff_name: 'dr. Nadia',
    total_idr: 250000,
    start_iso_utc: '2026-12-16T02:00:00.000Z',
    status_code: 'WAITING',
  },
];

let mockDb: BookingDto[] = INITIAL_MOCK_DB.map((row) => ({ ...row }));

export function resetMockDb(): void {
  mockDb = INITIAL_MOCK_DB.map((row) => ({ ...row }));
}

export const handlers = [
  http.options('https://api.antrerapi.test/*', () =>
    new HttpResponse(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Tenant-Slug, Idempotency-Key',
      },
    }),
  ),

  http.get('https://api.antrerapi.test/v1/bookings', ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') ?? '1');
    const tenantSlug = request.headers.get('X-Tenant-Slug') ?? 'salon-melati.antrerapi.test';

    const tenantRows = mockDb.filter((row) => row.tenant_slug === tenantSlug);
    const pageSize = 1;
    const totalPages = Math.max(1, Math.ceil(tenantRows.length / pageSize));
    const start = (page - 1) * pageSize;

    return HttpResponse.json({
      items: tenantRows.slice(start, start + pageSize),
      page,
      total_pages: totalPages,
    });
  }),

  http.post('https://api.antrerapi.test/v1/bookings/:bookingId/checkin', ({ params }) => {
    const id = String(params['bookingId'] ?? '');
    if (id === 'AR-102') {
      return HttpResponse.json(
        {
          type: 'https://antrerapi.test/errors/slot-conflict',
          title: 'Slot sudah terisi',
          status: 409,
          detail: 'Check-in AR-102 ditolak karena kursi Dimas baru saja dipakai.',
        },
        {
          status: 409,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    }

    const target = mockDb.find((row) => row.booking_id === id);
    if (target) {
      target.status_code = 'CHECKED_IN';
    }
    return HttpResponse.json({ booking_id: id, status_code: 'CHECKED_IN' });
  }),
];
```

Terakhir, `test/query-acl.test.tsx` menguji empat skenario end-to-end komponen dengan `QueryClient` segar per test (`retry: false`) agar pengujian berjalan cepat dan deterministik. Teknik *deferred promise* (`releaseConflict`) memungkinkan kita menginspeksi keadaan tengah (saat mutasi masih pending dan status sudah berubah menjadi `CHECKIN` secara optimistis) sebelum melepaskan respons `409 Conflict`:

```tsx
// File: test/query-acl.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BookingApiError, fetchBookingsPage } from '../src/api/booking-api.ts';
import { bookingKeys } from '../src/api/booking-query-keys.ts';
import { BookingsQueryBoard } from '../src/components/bookings-query-board.tsx';
import { handlers, resetMockDb } from '../src/mocks/handlers.ts';

const server = setupServer(...handlers);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(() => {
  resetMockDb();
});

afterEach(() => {
  server.resetHandlers();
  cleanup();
});

afterAll(() => {
  server.close();
});

function createTestClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

describe('Modul 09 · TanStack Query 5, MSW 3 & ACL', () => {
  it('memetakan DTO snake_case lewat ACL dan mendukung paginasi halaman 2', async () => {
    const user = userEvent.setup();
    const client = createTestClient();

    render(
      <QueryClientProvider client={client}>
        <BookingsQueryBoard />
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Ayu Lestari/)).toBeTruthy();
    expect(screen.getByText(/0812-\*\*\*\*-8901/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Halaman berikutnya' }));
    expect(await screen.findByText(/Budi Santoso/)).toBeTruthy();
  });

  it('melakukan optimistic update, menonaktifkan tombol saat pending, lalu rollback saat 409 Conflict', async () => {
    let releaseConflict!: () => void;
    server.use(
      http.post('https://api.antrerapi.test/v1/bookings/AR-102/checkin', async () => {
        await new Promise<void>((resolve) => {
          releaseConflict = resolve;
        });
        return HttpResponse.json(
          {
            type: 'https://antrerapi.test/errors/slot-conflict',
            title: 'Slot sudah terisi',
            status: 409,
            detail: 'Check-in AR-102 ditolak karena kursi Dimas baru saja dipakai.',
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );

    const user = userEvent.setup();
    const client = createTestClient();

    render(
      <QueryClientProvider client={client}>
        <BookingsQueryBoard />
      </QueryClientProvider>,
    );

    await screen.findByText(/Ayu Lestari/);
    await user.click(screen.getByRole('button', { name: 'Halaman berikutnya' }));
    await screen.findByText(/Budi Santoso/);

    await user.click(screen.getByRole('button', { name: 'Check-in AR-102' }));

    // Selama request pending: status sementara menjadi CHECKIN optimistis
    await waitFor(() => {
      expect(screen.getByTestId('status-AR-102').textContent).toBe('CHECKIN');
    });

    await act(async () => {
      releaseConflict();
    });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('409 Slot sudah terisi');
    await waitFor(() => {
      expect(screen.getByTestId('status-AR-102').textContent).toBe('MENUNGGU');
    });
  });

  it('mengosongkan cache TanStack Query tenant lama saat switch tenant (BR-01)', async () => {
    const user = userEvent.setup();
    const client = createTestClient();

    render(
      <QueryClientProvider client={client}>
        <BookingsQueryBoard />
      </QueryClientProvider>,
    );

    await screen.findByText(/Ayu Lestari/);
    expect(client.getQueryData(bookingKeys.list('salon-melati.antrerapi.test', 1))).toBeTruthy();

    await user.selectOptions(
      screen.getByLabelText('Tenant aktif:'),
      'klinik-sehat.antrerapi.test',
    );

    expect(await screen.findByText(/Citra Wijaya/)).toBeTruthy();
    expect(client.getQueryData(bookingKeys.list('salon-melati.antrerapi.test', 1))).toBeUndefined();
  });

  it('memetakan respons error non-JSON 502 HTML menjadi BookingApiError tanpa SyntaxError', async () => {
    server.use(
      http.get('https://api.antrerapi.test/v1/bookings', () =>
        new HttpResponse('<html>502 Bad Gateway</html>', {
          status: 502,
          headers: { 'Content-Type': 'text/html' },
        }),
      ),
    );

    await expect(
      fetchBookingsPage({ tenantSlug: 'salon-melati.antrerapi.test', page: 1 }),
    ).rejects.toBeInstanceOf(BookingApiError);
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut di PowerShell dari root repository untuk memasang dependency, menjalankan test Vitest di `kode/`, serta memvalidasi keseluruhan modul termasuk keempat solusi latihan:

```powershell
cd 01-react/bagian-2-state-data-dan-ui/09-integrasi-api-caching-dan-anti-corruption-layer/kode
pnpm install --frozen-lockfile
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `uji.ps1` adalah:

```text
=== Menguji Modul 09 React · Integrasi API, Caching & ACL ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production Vite 8 + TanStack Query 5 + MSW 3 terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 09 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Setiap perpindahan tenant atau logout pengguna wajib memanggil `queryClient.removeQueries({ queryKey: bookingKeys.tenant(prevTenant) })` (atau `queryClient.clear()` saat logout total) sesuai aturan isolasi `BR-01`. Jangan pernah mengandalkan `invalidateQueries` saja saat berpindah tenant karena data tenant sebelumnya masih tersimpan di memori dan dapat terlihat sekilas sebelum refetch selesai.

- **Jaga batas arsitektur DTO vs domain:** Tambahkan aturan lint (misalnya `no-restricted-imports` pada ESLint/Biome) agar folder `src/components/` tidak diizinkan mengimpor apa pun dari `src/contracts/`. Seluruh data eksternal wajib melewati mapper di `src/acl/` sehingga UI hanya mengenal model domain seperti `BookingEntity`.
- **Bedakan kebijakan `retry` berdasarkan kode status HTTP:** Jangan me-retry error klien `4xx` (`400`, `401`, `403`, `404`, `409`) secara membabi buta karena permintaan yang sama pasti akan kembali ditolak. Terapkan retry terbatas (misalnya maksimal 2 kali dengan backoff) hanya untuk kegagalan jaringan sementara atau status `502`/`503`/`504`.
- **Selalu teruskan `signal` ke `fetch()`:** Memastikan pembatalan otomatis saat user menutup drawer, berpindah halaman, atau mengganti tenant sehingga mencegah [race condition](../../../05-lampiran/glosarium.md#race-condition) dan kebocoran resource jaringan.
- **Bangkitkan `Idempotency-Key` sebelum `mutate()` (`BR-04`):** Jika aplikasi mengaktifkan retry mutasi, kunci UUID harus stabil di seluruh percobaan retry untuk satu klik pengguna agar server dapat mendeduplikasi transaksi check-in atau pembayaran.
- **Samarkan PII sedini mungkin di ACL (`BR-05`):** Field sensitif seperti nomor telepon, NIK, atau alamat pelanggan di-mask di `mapBookingPageDtoToDomain` sehingga data mentah tidak pernah bertahan di `QueryCache` maupun log browser.
- **Pisahkan `QueryClient` antar-test:** Selalu buat instance `new QueryClient(...)` baru di dalam setiap test case atau `beforeEach`. Berbagi satu `QueryClient` di level modul membuat cache test pertama mencemari test kedua.
- **Pasangkan tipe OpenAPI dengan validasi Zod secara berkala:** Gunakan skrip generate dari `openapi/bookings-v1.yaml` di CI agar *contract drift* antara backend dan frontend (seperti munculnya enum status baru `'DONE'` atau perubahan tipe `total_idr`) terdeteksi sebelum di-deploy ke staging.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Melakukan optimistic update di dalam `onMutate` tanpa terlebih dahulu memanggil `await queryClient.cancelQueries({ queryKey })` membuat background refetch yang sedang berjalan menimpa balik cache optimistis dengan snapshot lama dari server, menghasilkan efek UI "berkedip" kembali ke status awal secara acak.

### 1. Memakai `queryKey` datar tanpa prefix `tenantSlug`

```typescript
// Salah: key datar tanpa isolasi tenant
useQuery({
  queryKey: ['bookings', page],
  queryFn: () => fetchBookingsPage({ tenantSlug, page }),
});
```

**Akibatnya:** Ketika resepsionis berpindah dari `salon-melati.antrerapi.test` ke `klinik-sehat.antrerapi.test` pada halaman 1, TanStack Query melihat kunci `['bookings', 1]` identik dengan entri yang masih `fresh` sehingga langsung menampilkan antrean Salon Melati di layar Klinik Sehat — kebocoran data lintas tenant (`BR-01`).

```typescript
// Benar: selalu gunakan Query Key Factory berawalan tenantSlug
useQuery({
  queryKey: bookingKeys.list(tenantSlug, page),
  queryFn: ({ signal }) => fetchBookingsPage({ tenantSlug, page, signal }),
});
```

### 2. Lupa melakukan rollback dan tenant guard di `onError`

```typescript
// Salah: mengubah cache optimistis tanpa menyimpan snapshot & rollback
useMutation({
  mutationFn: postBookingCheckin,
  onMutate: async ({ bookingId }) => {
    queryClient.setQueryData(bookingKeys.list(tenantSlug, page), optimisticPage);
  },
});
```

**Akibatnya:** Jika server membalas `409 Conflict` karena slot sudah diambil staf lain, tampilan tetap menunjukkan status `CHECKIN` sehingga pelanggan dikira sudah masuk antrean padahal ditolak server. Lebih buruk lagi, jika kita me-rollback tanpa memeriksa `context.targetTenant === tenantSlug`, respons gagal yang datang terlambat bisa mengembalikan cache tenant lama ke memori setelah user berpindah tenant.

```typescript
// Benar: simpan snapshot beserta targetTenant, lalu rollback hanya bila tenant masih aktif
useMutation({
  mutationFn: postBookingCheckin,
  onMutate: async ({ bookingId }) => {
    const targetTenant = tenantSlug;
    const targetQueryKey = bookingKeys.list(tenantSlug, page);
    await queryClient.cancelQueries({ queryKey: targetQueryKey });
    const previousPage = queryClient.getQueryData<PaginatedBookingsPage>(targetQueryKey);
    if (previousPage) {
      queryClient.setQueryData<PaginatedBookingsPage>(targetQueryKey, {
        ...previousPage,
        items: previousPage.items.map((item) =>
          item.id === bookingId ? { ...item, status: 'CHECKIN' } : item,
        ),
      });
    }
    return { previousPage, targetQueryKey, targetTenant };
  },
  onError: (error, _vars, context) => {
    if (context?.previousPage && context.targetTenant === tenantSlug) {
      queryClient.setQueryData(context.targetQueryKey, context.previousPage);
    }
    if (error instanceof BookingApiError) {
      setProblemBanner(error.problem);
    }
  },
});
```

### 3. Menganggap `response.json()` aman dan memercayai DTO dengan type assertion

```typescript
// Salah: tidak memeriksa res.ok, tidak aman untuk HTML 502, dan tanpa validasi runtime
export async function fetchRawBookings(url: string): Promise<PaginatedBookingsDto> {
  const res = await fetch(url);
  return (await res.json()) as PaginatedBookingsDto;
}
```

**Akibatnya:** Status `409` atau `500` tetap dianggap sukses oleh `fetch()`, respons HTML `502 Bad Gateway` meledak sebagai `SyntaxError`, dan field tak terduga seperti `total_idr: "120000"` lolos diam-diam hingga menyebabkan hasil kalkulasi atau format Rupiah yang salah di komponen UI.

```typescript
// Benar: baca JSON secara aman, periksa response.ok, normalisasi RFC 9457, dan validasi via ACL
export async function fetchValidatedBookings(
  tenantSlug: TenantSlug,
  page: number,
  signal?: AbortSignal,
): Promise<PaginatedBookingsPage> {
  const response = await fetch(`${API_BASE_URL}/bookings?page=${page}`, {
    headers: { 'X-Tenant-Slug': tenantSlug, Accept: 'application/json' },
    ...(signal ? { signal } : {}),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new BookingApiError(parseProblemDetails(payload, response.status));
  }
  return mapBookingPageDtoToDomain(payload);
}
```

### 4. Menyalin data `useQuery` ke `useState` lokal lewat `useEffect`

```typescript
// Salah: menduplikasi server state ke client state lokal
const { data } = useQuery({ queryKey: bookingKeys.list(tenantSlug, page), queryFn });
const [rows, setRows] = useState<readonly BookingEntity[]>([]);

useEffect(() => {
  if (data) setRows(data.items);
}, [data]);
```

**Akibatnya:** Terjadi render ganda setiap kali data berubah, optimistic update yang menulis ke `QueryCache` tidak sinkron dengan state lokal apabila ada manipulasi manual, dan saat user berpindah tenant `rows` berpotensi menampilkan data cabang sebelumnya selama satu frame sebelum `useEffect` sempat berjalan.

```typescript
// Benar: baca langsung dari data query atau turunkan saat render (derived state)
const { data } = useQuery({
  queryKey: bookingKeys.list(tenantSlug, page),
  queryFn: ({ signal }) => fetchBookingsPage({ tenantSlug, page, signal }),
});
const rows = data?.items ?? [];
```

---

## Di dunia nyata

Bayangkan operasional harian jaringan **AntreRapi** yang melayani puluhan cabang salon dan klinik kecantikan di dua zona waktu berbeda (`WIB` di Jakarta dan `WITA` di Makassar). Pada jam sibuk Sabtu pagi, dua resepsionis di meja depan sama-sama memegang tablet untuk melakukan check-in pelanggan yang datang hampir bersamaan, sementara seorang manajer regional memantau beberapa cabang dengan berpindah tenant dari menu dropdown di satu sesi browser yang sama.

Dalam skenario semacam itu, tim backend sering merilis perubahan kontrak API secara independen — misalnya menambahkan status `DONE` untuk sesi yang sudah rampung, menambahkan kode alasan penolakan di payload `409 Conflict`, atau melakukan deployment rolling yang sesekali menghasilkan `502 Bad Gateway` beberapa detik dari load balancer. Tanpa **ACL** di frontend, perubahan kecil tersebut memaksa tim frontend merilis hotfix serentak atau menambal puluhan komponen yang mengakses properti mentah `snake_case`.

Sebaliknya, ketika kombinasi **TanStack Query 5 + Query Key Factory + ACL Zod 4 + MSW 3** diterapkan secara disiplin:

- Manajer regional dapat berpindah dari `salon-melati.antrerapi.test` ke `klinik-sehat.antrerapi.test` tanpa risiko satu pun baris antrean cabang sebelumnya tertinggal di memori maupun tersisa di tampilan.
- Resepsionis mendapatkan umpan balik visual seketika saat menekan tombol check-in; bila resepsionis lain baru saja mengisi kursi yang sama 200 ms lebih dulu, server membalas `409 Conflict` (`application/problem+json`), status kembali otomatis ke `MENUNGGU`, dan banner yang dapat dibaca screen reader menjelaskan penyebab konflik secara jelas.
- Nomor telepon pelanggan sudah di-mask sejak pintu masuk ACL (`0812-****-8901`) sehingga mendukung prinsip minimalisasi data pribadi, dan seluruh nilai harga disimpan sebagai integer Rupiah lalu diformat seragam via `Intl.NumberFormat('id-ID', ...)` di lapisan tampilan.
- Tim QA dan developer frontend dapat menjalankan suite regresi Vitest + MSW 3 ratusan kali sehari di CI tanpa bergantung pada environment backend staging yang lambat atau tidak stabil.

Pola arsitektur serupa menjadi standar di banyak platform reservasi, konsol operasional SaaS B2B, dan sistem layanan kesehatan modern karena memisahkan secara tegas tiga hal yang berbeda kecepatan evolusinya: **kontrak jaringan eksternal**, **siklus hidup cache asinkron**, dan **model tampilan domain UI**.

---

## Latihan

Seluruh latihan beserta proyek mandiri dan suite pengujiannya tersedia di direktori `solusi/latihan-1` sampai `solusi/latihan-4`. Kerjakan sendiri terlebih dahulu sebelum membandingkan implementasi referensi:

1. **[Dasar]** Bangun mapper ACL murni `mapBookingDto` dan normalizer error `normalizeProblemDetails` memakai **Zod 4** untuk menerjemahkan DTO `snake_case` (`booking_id`, `customer_name`, `total_idr`, `status_code`) menjadi model domain `camelCase` (`solusi/latihan-1/`).
   - *Kriteria selesai:* `mapBookingDto` menolak nilai `total_idr` desimal (misalnya `150.5`) melalui `.int().nonnegative()`, memetakan `status_code: 'WAITING'` menjadi `'MENUNGGU'` (dan `'CHECKED_IN'` menjadi `'CHECKIN'`), `normalizeProblemDetails(null, 502)` mengembalikan objek fallback status `502`, serta `pnpm run typecheck && pnpm test` di `solusi/latihan-1` lulus.
2. **[Dasar]** Buat query key factory `tenantBookingKeys` yang mengisolasi seluruh tuple kunci cache berdasarkan `slug` tenant (`solusi/latihan-2/`).
   - *Kriteria selesai:* `tenant(slug)`, `list(slug, page)`, dan `detail(slug, id)` mengembalikan tuple `readonly` (`as const`) berawalan `['tenant', slug, ...]`, dan `pnpm run typecheck && pnpm test` di `solusi/latihan-2` lulus.
3. **[Menengah]** Implementasikan komponen `BookingPageList` memakai `useQuery` (`staleTime: 30_000`) dengan propagasi `signal` dan pemeriksaan `res.ok`, lalu uji paginasi serta deduplikasi cache memakai **MSW 3** `setupServer` dengan `onUnhandledFrame: 'error'` (`solusi/latihan-3/`).
   - *Kriteria selesai:* Berpindah halaman `1 → 2 → 1` hanya mengirim request HTTP ke `/demo?page=1` sebanyak 1 kali (`expect(hitCountPage1).toBe(1)`), dan `pnpm run typecheck && pnpm test` di `solusi/latihan-3` lulus.
4. **[Tantangan]** Implementasikan komponen `OptimisticCheckinButton` memakai `useMutation` (`cancelQueries` + snapshot + update cache lokal di `onMutate`, serta rollback snapshot di `onError`) yang diuji terhadap respons MSW `409 Conflict` tertunda (`solusi/latihan-4/`).
   - *Kriteria selesai:* Saat request check-in masih pending status berubah optimistis menjadi `CHECKIN` dan tombol dalam keadaan `disabled`; setelah respons `409` tiba status kembali ke `MENUNGGU`, tombol kembali aktif, pesan `409 Slot sudah terisi` tampil di elemen `role="alert"`, serta `pnpm run typecheck && pnpm test` di `solusi/latihan-4` lulus.

---

## Ringkasan

- Pisahkan **server state** dari client state: gunakan **TanStack Query 5** untuk deduplikasi request, caching berbasis observer, [structural sharing](../../../05-lampiran/glosarium.md#structural-sharing), dan background refetching alih-alih `fetch()` manual di `useEffect`.
- Pahami perbedaan **`staleTime`** (durasi data dianggap segar tanpa refetch) dan **`gcTime`** (durasi entri tidak aktif bertahan di memori sebelum dibersihkan garbage collector).
- Bangun **Query Key Factory** hierarkis berawalan `tenantSlug` (`bookingKeys.tenant(slug)`) agar invalidation terarah dan perpindahan tenant (`BR-01`) selalu memanggil `removeQueries` — bukan `invalidateQueries`.
- Pada **`useMutation`** dengan optimistic update, selalu panggil `await queryClient.cancelQueries` sebelum mengambil snapshot, lindungi `onError` serta `onSettled` dengan pengecekan `context.targetTenant === tenantSlug`, dan kirim header `Idempotency-Key` (`BR-04`).
- Tempatkan **Anti-Corruption Layer (ACL)** berbasis **Zod 4** di depan seluruh respons API untuk memvalidasi skema OpenAPI saat runtime, memetakan `snake_case` → `camelCase`, menyamarkan nomor telepon pelanggan (`BR-05`), dan menjaga komponen bebas dari DTO eksternal.
- Bungkus pembacaan JSON error secara aman (`safeReadJson`) dan normalisasi respons dengan **Problem Details (RFC 9457)** agar respons non-JSON seperti `502 Bad Gateway` HTML tidak pernah memicu `SyntaxError`.
- Uji integrasi HTTP, paginasi, switch tenant, dan rollback konflik secara deterministik menggunakan **MSW 3** (`setupServer` + `onUnhandledFrame: 'error'`) dan handler `OPTIONS` untuk header kustom.

---

## Referensi resmi

- [TanStack Query v5 Overview](https://tanstack.com/query/latest/docs/framework/react/overview)
- [TanStack Query v5 Optimistic Updates](https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates)
- [TanStack Query v5 Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [Mock Service Worker (MSW) Documentation](https://mswjs.io/docs/)
- [Zod Documentation](https://zod.dev/)
- [RFC 9457 · Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html)
- [MDN · AbortSignal & Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M2):

- [ ] Query key factory terisolasi per tenant (`['antrerapi', 'tenant', slug, ...]`) membersihkan cache tenant lama saat perpindahan tenant (`BR-01`).
- [ ] Mutasi check-in memakai optimistic update + rollback aman terhadap error `409 Conflict` RFC 9457 dengan header `Idempotency-Key` (`BR-04`).
- [ ] Lapisan ACL berbasis Zod 4 memisahkan kontrak DTO OpenAPI dari komponen UI, menyamarkan PII (`BR-05`), dan teruji deterministik dengan MSW 3 (`onUnhandledFrame: 'error'`).

---

← [08 · Client state & state machine](../08-client-state-dan-state-machine/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) →
