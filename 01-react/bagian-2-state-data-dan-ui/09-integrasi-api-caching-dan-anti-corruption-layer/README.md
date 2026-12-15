# Modul 09 · Integrasi API, caching & anti-corruption layer

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 08 · Client state & state machine](../08-client-state-dan-state-machine/README.md), Node.js `>= 26`, dan pnpm `>= 10`

Mengambil data dari backend **AntreRapi** (`PT Antre Rapi Nusantara`) bukan sekadar memanggil `fetch()` di `useEffect`. Jika komponen UI langsung membaca field `snake_case` milik DTO backend (`booking_id`, `total_idr`, `status_code`), perubahan kecil di API eksternal akan memecahkan puluhan komponen sekaligus. Selain itu, perpindahan tenant di konsol multi-tenant (`salon-melati.antrerapi.test` → `klinik-sehat.antrerapi.test`) wajib mengosongkan cache tenant sebelumnya (`BR-01`) agar data tidak bocor antar-tenant.

Modul ini membahas **TanStack Query 5** ([Query key factory](../../../05-lampiran/glosarium.md#query-key-factory), `staleTime` vs `gcTime`, deduplikasi request, paginasi, optimistic update & rollback), pengujian jaringan deterministik dengan [MSW 3](../../../05-lampiran/glosarium.md#msw), serta lapisan [Anti-Corruption Layer (ACL)](../../../05-lampiran/glosarium.md#acl) berbasis **Zod 4** untuk menerjemahkan DTO dan payload error [Problem Details (RFC 9457)](../../../05-lampiran/glosarium.md#problem-details).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Merancang **Query Key Factory** terisolasi per tenant (`bookingKeys.tenant(slug)`) serta menjelaskan perbedaan `staleTime` vs `gcTime`, deduplikasi, dan paginasi di **TanStack Query 5**.
2. Mengimplementasikan `useMutation` dengan **optimistic update**, **rollback** otomatis saat error `409 Conflict`, dan invalidation terarah.
3. Membangun **Anti-Corruption Layer (ACL)** dengan Zod 4 untuk memvalidasi DTO OpenAPI `snake_case` menjadi model domain `camelCase` serta menormalisasi `ProblemDetails` RFC 9457.
4. Menguji integrasi HTTP secara deterministik memakai **MSW 3** (`setupServer` dengan opsi `onUnhandledFrame: 'error'`) tanpa server backend nyata.
5. Membaca dan memigrasi pola lama `fetch` manual di `useEffect` + loading state di Redux thunk ke TanStack Query 5.

---

## Konsep

```mermaid
flowchart LR
    A["Komponen UI (Domain Model)"] --> B["TanStack Query 5 (Query Key Factory)"]
    B --> C["API Client (X-Tenant-Slug & Idempotency-Key)"]
    C --> D["Anti-Corruption Layer (Zod 4 Mapper)"]
    D --> E["Backend / MSW 3 (DTO snake_case & RFC 9457)"]
```

### Masalah yang diselesaikan

Ketika banyak komponen memanggil endpoint yang sama memakai `fetch` di dalam `useEffect`, aplikasi mengalami request duplikat, tidak punya cache antar-halaman, tidak membatalkan atau me-rollback perubahan UI saat mutasi ditolak server (`409 Conflict`), dan mengotori seluruh komponen dengan struktur DTO mentah dari backend.

### 1. TanStack Query 5: Query Key Factory, `staleTime` vs `gcTime`

- **Query key factory** menyediakan struktur array kunci terpusat (`['antrerapi', 'tenant', tenantSlug, 'bookings', { page }]`). Karena bersifat hierarkis, memanggil `queryClient.removeQueries({ queryKey: bookingKeys.tenant(prevTenant) })` otomatis menghapus seluruh cache daftar maupun detail milik tenant sebelumnya saat user berpindah cabang (`BR-01`).
- **`staleTime`** menentukan berapa lama data cache dianggap fresh (tidak memicu background refetch saat komponen mount ulang), sedangkan **`gcTime`** (Garbage Collection time) menentukan berapa lama cache tidak terpakai tetap disimpan di memori sebelum dihapus.

### 2. Optimistic Update, Rollback Aman & `ProblemDetails` RFC 9457

Pada mutasi cepat seperti tombol check-in antrean, **optimistic update** memperbarui cache seketika di `onMutate`:

1. Panggil `await queryClient.cancelQueries({ queryKey: targetQueryKey })` agar refetch berjalan tidak menimpa perubahan lokal.
2. Simpan snapshot `previousPage = queryClient.getQueryData(targetQueryKey)` beserta `targetTenant`.
3. Perbarui cache lokal secara optimistis (`status: 'CHECKIN'`).
4. Jika server membalas error (misalnya `409 Conflict`), kembalikan snapshot di `onError` hanya bila `context.targetTenant === tenantSlug`, lalu tampilkan banner `ProblemDetails` RFC 9457.

### 3. Anti-Corruption Layer (ACL) & Kontrak OpenAPI

Backend sering memakai konvensi `snake_case` (`booking_id`, `total_idr`, `status_code`: `'WAITING' | 'CHECKED_IN'`). **Anti-Corruption Layer** memvalidasi payload mentah dengan Zod 4 di satu titik batas sistem (`mapBookingPageDtoToDomain`), memetakan field ke `camelCase` domain AntreRapi (`id`, `totalRupiah`, `status`: `'MENUNGGU' | 'CHECKIN'`), dan me-mask nomor telepon pelanggan (`BR-05`). Kontrak DTO ini dapat dihasilkan otomatis dari spesifikasi OpenAPI (`kode/openapi/bookings-v1.yaml` via `npx openapi-typescript openapi/bookings-v1.yaml -o src/contracts/openapi-booking-dto.ts`). Pada pengujian Vitest, **MSW 3** memakai `server.listen({ onUnhandledFrame: 'error' })` (menggantikan `onUnhandledRequest` pada MSW 2) untuk memastikan tidak ada request liar yang lolos dari mock handler.

### Legacy Bridge Note

Aplikasi React 2017–2022 umumnya menaruh logika API di dalam `useEffect` manual atau **Redux thunk**:

```typescript
// Pseudo-code, tidak untuk dijalankan
useEffect(() => {
  setLoading(true);
  fetch('/api/bookings').then((r) => r.json()).then(setData).catch(setError).finally(() => setLoading(false));
}, []);
```

Pola tersebut tidak memiliki deduplikasi request, retry backoff, cache paginasi, maupun rollback otomatis. Memindahkannya ke `useQuery` dan `useMutation` memangkas ratusan baris boilerplate sekaligus menjaga state server tetap sinkron.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m09-tanstack-query-acl`) memadukan TanStack Query 5, MSW 3, dan Zod 4 ACL.

### Langkah 1 · Anti-Corruption Layer (Zod 4 Mapper & RFC 9457)

```typescript
// File: src/acl/booking-acl.ts
// ...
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
```

### Langkah 2 · Query Key Factory & API Client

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

### Langkah 3 · Optimistic Update, Rollback & Isolasi Tenant (`BR-01`)

```tsx
// File: src/components/bookings-query-board.tsx
// ...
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
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-2-state-data-dan-ui/09-integrasi-api-caching-dan-anti-corruption-layer/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 09 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Setiap perpindahan tenant di UI wajib memanggil `queryClient.removeQueries({ queryKey: bookingKeys.tenant(prevTenant) })` (`BR-01`). Jangan pernah memakai `invalidateQueries` saja saat berpindah tenant karena data tenant lama masih bisa terlihat sekilas sebagai placeholder sebelum refetch selesai.

- **Isolasi seluruh DTO eksternal di ACL:** Komponen React hanya boleh mengimpor tipe domain (`BookingEntity`), bukan `BookingDto`.
- **Teruskan `signal` dari `queryFn` ke `fetch`:** Memastikan TanStack Query membatalkan request HTTP ketika user berpindah halaman atau menutup tampilan.
- **Gunakan `Idempotency-Key` pada mutasi check-in/pembayaran (`BR-04`):** Bangkitkan UUID sebelum memanggil `mutate(...)` agar bila retry aktif, request ulang tetap memakai kunci idempotensi yang sama.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Melakukan optimistic update di `onMutate` tanpa memanggil `await queryClient.cancelQueries({ queryKey })` sebelumnya membuat background refetch yang kebetulan sedang terbang menimpa balik cache optimistis dengan data lama.

### 1. Memakai `queryKey` datar tanpa prefix `tenantSlug`

```typescript
// Pseudo-code, tidak untuk dijalankan
useQuery({ queryKey: ['bookings', page], queryFn: () => fetchBookings(tenantSlug, page) });
```

**Akibatnya:** Saat user berpindah dari Salon Melati ke Klinik Sehat pada halaman 1, TanStack Query menyangka key `['bookings', 1]` masih sama dan menampilkan daftar Salon Melati ke resepsionis Klinik Sehat! **Perbaikannya:** Selalu sertakan `tenantSlug` melalui factory `bookingKeys.list(tenantSlug, page)`:

```typescript
// Kode benar: sertakan tenantSlug melalui query key factory
useQuery({ queryKey: bookingKeys.list(tenantSlug, page), queryFn: () => fetchBookings(tenantSlug, page) });
```

### 2. Lupa melakukan rollback di `onError` saat optimistic update gagal

```typescript
// Pseudo-code, tidak untuk dijalankan
useMutation({
  onMutate: () => queryClient.setQueryData(key, optimisticData),
  // Tidak mengembalikan snapshot saat server menolak 409!
});
```

**Akibatnya:** UI menampilkan status `CHECKIN` seolah berhasil padahal backend membalas `409 Conflict`. **Perbaikannya:** Kembalikan `context.previousPage` di `onError` bila masih di tenant yang sama dan tampilkan pesan `ProblemDetails`:

```typescript
// Kode benar: rollback snapshot cache bila tenant masih aktif
onError: (_err, _vars, ctx) => {
  if (ctx?.previousPage && ctx.targetTenant === tenantSlug) {
    queryClient.setQueryData(ctx.targetQueryKey, ctx.previousPage);
  }
}
```

---

## Di dunia nyata

Di sistem reservasi, fintech, maupun konsol SaaS enterprise, backend dan frontend berevolusi dengan kecepatan berbeda. Menempatkan **Anti-Corruption Layer** di depan **TanStack Query 5** melindungi seluruh UI dari perubahan kontrak OpenAPI sekaligus menyediakan pengalaman responsif dengan optimistic update, paginasi mulus, dan isolasi cache per tenant.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Bangun fungsi mapper ACL `mapBookingDto` memakai Zod 4 untuk menerjemahkan DTO `snake_case` ke model domain `camelCase` (`solusi/latihan-1/`).
   - *Kriteria selesai:* `total_idr` desimal ditolak oleh Zod `.int()`, dan `status_code: 'WAITING'` dipetakan ke `'MENUNGGU'`.
2. **[Dasar]** Buat query key factory `tenantBookingKeys` yang mengisolasi key per `tenantSlug` (`solusi/latihan-2/`).
   - *Kriteria selesai:* `tenant`, `list`, dan `detail` menghasilkan tuple `readonly` berawalan `['tenant', slug, ...]` dan lulus `pnpm test`.
3. **[Menengah]** Implementasikan komponen `BookingPageList` memakai `useQuery` (`staleTime: 30_000`) dan uji paginasi serta deduplikasi cache memakai MSW 3 `setupServer` (`solusi/latihan-3/`).
   - *Kriteria selesai:* Berpindah halaman 1 → 2 → 1 hanya memukul endpoint halaman 1 sebanyak 1 kali.
4. **[Tantangan]** Implementasikan `OptimisticCheckinButton` memakai `useMutation` (`onMutate` + `onError` rollback) yang diuji terhadap respons MSW `409 Conflict` (`solusi/latihan-4/`).
   - *Kriteria selesai:* Status kembali ke `MENUNGGU`, tombol nonaktif saat `isPending`, dan pesan `409 Slot sudah terisi` tampil di layar.

---

## Ringkasan

- Gunakan **Query Key Factory** terstruktur per `tenantSlug` (`bookingKeys.tenant(slug)`) agar cache mudah di-invalidate dan dibersihkan total saat perpindahan tenant (`BR-01`).
- Pasangkan **`useMutation`** dengan `cancelQueries` + snapshot di `onMutate` dan rollback aman di `onError` agar optimistic update tetap terjaga saat server menolak (`409 Conflict`).
- Gunakan **Anti-Corruption Layer** berbasis **Zod 4** (diselaraskan dengan kontrak **OpenAPI** di `openapi/bookings-v1.yaml`) untuk memvalidasi DTO `snake_case`, menampilkan jam outlet (`BR-03`), serta mem-parse error RFC 9457 (`ProblemDetails`) secara aman terhadap respons non-JSON.
- Uji seluruh alur HTTP secara deterministik memakai **MSW 3** (`setupServer` + `onUnhandledFrame: 'error'`) tanpa memerlukan backend aktif.

---

## Referensi resmi

- [TanStack Query v5 Documentation](https://tanstack.com/query/latest/docs/framework/react/overview)
- [TanStack Query Optimistic Updates](https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates)
- [Mock Service Worker (MSW) Documentation](https://mswjs.io/docs/)
- [Zod Documentation](https://zod.dev/)
- [RFC 9457 · Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M2):

- [ ] Query key factory terisolasi per tenant (`['antrerapi', 'tenant', slug, ...]`) membersihkan cache tenant lama saat perpindahan tenant (`BR-01`).
- [ ] Mutasi check-in memakai optimistic update + rollback aman terhadap error `409 Conflict` RFC 9457.
- [ ] Lapisan ACL memisahkan kontrak DTO backend dari komponen UI dan teruji dengan MSW 3.

---

← [08 · Client state & state machine](../08-client-state-dan-state-machine/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) →
