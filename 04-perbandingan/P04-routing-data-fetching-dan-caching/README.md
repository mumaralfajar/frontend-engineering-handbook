# P04 · Routing, Data Fetching & Caching

> **Bagian:** 04 · Perbandingan · **Level:** Lanjut · **Estimasi:** ±4 jam
> **Prasyarat:** Menguasai pola data fetching dan caching pada minimal dua track framework.

Modul ini membandingkan routing, pengambilan data, dan lapisan caching antara React 19.3 + Vite 8 + [TanStack Query](../../05-lampiran/glosarium.md#tanstack-query), Next.js 16.5 [App Router](../../05-lampiran/glosarium.md#app-router) + [Cache Components](../../05-lampiran/glosarium.md#cache-components), serta Angular 22 Router + `HttpClient`/`httpResource`. Fokus utamanya adalah alasan desain, pencegahan waterfall, error RFC 9457, [ACL](../../05-lampiran/glosarium.md#acl), dan trade-off production.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membandingkan model routing, lifecycle data fetching, dan lapisan caching antara React + TanStack Query, Next.js App Router, dan Angular Router + `HttpClient`/`httpResource`.
2. Mengevaluasi mekanisme pencegahan waterfall, deduplikasi request, pembatalan race condition, serta invalidasi pasca-mutasi di ketiga ekosistem.
3. Menjelaskan pemetaan error [Problem Details (RFC 9457)](../../05-lampiran/glosarium.md#problem-details) dan penerapan [ACL](../../05-lampiran/glosarium.md#acl) untuk mengisolasi UI dari perubahan kontrak backend.
4. Memilih strategi caching untuk aplikasi multi-tenant, e-commerce publik, dan portal perbankan yang patuh pada [UU PDP](../../05-lampiran/glosarium.md#uu-pdp).
5. Merancang Architecture Decision Record ([ADR](../../05-lampiran/glosarium.md#adr)) beserta trade-off performa, keamanan cache, dan kesiapan tim.

---

## Konsep

### Masalah yang diselesaikan

Satu layar operasional modern sering menggabungkan data referensi statis, katalog publik bertraffic tinggi, transaksi privat per-pengguna, dan filter tabel yang berubah cepat. Tanpa arsitektur routing, data fetching, dan caching yang selaras, tim mudah terjebak empat masalah: navigasi lambat akibat request waterfall, beban server membengkak karena minim deduplikasi, tampilan usang seusai mutasi, serta kebocoran data lintas pengguna akibat salah lapisan cache.

Ketiga ekosistem berangkat dari titik tolak berbeda. React 19.3 + Vite 8 menjalankan [CSR](../../05-lampiran/glosarium.md#csr) dengan cache di memori browser lewat TanStack Query dan orkestrasi rute lewat React Router v8. Next.js 16.5 memindahkan pusat eksekusi ke server melalui [RSC](../../05-lampiran/glosarium.md#rsc) sehingga caching menjadi keputusan eksplisit di fungsi server (`"use cache"`). Angular 22 mengutamakan pipeline terpadu berbasis dependency injection, `HttpClient`, `HttpInterceptorFn`, RxJS, serta primitif reaktif `httpResource()` di mode [Zoneless](../../05-lampiran/glosarium.md#zoneless) berbasis [Signal](../../05-lampiran/glosarium.md#signal).

Memahami **kenapa** ketiganya berbeda mencegah bug akibat membawa kebiasaan lintas stack. Mengharapkan `HttpClient.get()` Angular otomatis men-cache respons seperti `useQuery()` akan membanjiri API; sebaliknya, memasang cache server publik pada halaman transaksi seperti halnya memori privat SPA membuka celah kebocoran data.

### Arsitektur routing dan siklus hidup data

Router production berperan lebih dari memetakan URL ke tampilan: ia mengatur [code splitting](../../05-lampiran/glosarium.md#code-splitting), kontrol akses awal, state filter yang dapat di-bookmark, dan titik mulai pengambilan data.

```mermaid
flowchart LR
    A["Navigasi URL Baru"] --> B["React 19 + Vite 8"]
    A --> C["Next.js 16.5 (App Router)"]
    A --> D["Angular 22 (Zoneless)"]

    B --> B1["Route loader + ensureQueryData"]
    B1 --> B2["TanStack Query cache (RAM browser)"]
    B2 --> B3["Background refetch saat stale"]

    C --> C1["proxy.ts (header/redirect ringan)"]
    C1 --> C2["Server Component + DAL (server-only)"]
    C2 --> C3["use cache + cacheTag atau Suspense"]

    D --> D1["CanMatchFn + lazy loadComponent"]
    D1 --> D2["httpResource atau Resolver + TransferState"]
    D2 --> D3["HttpInterceptorFn (auth, trace, RFC 9457)"]
```

Di **React + Vite**, pemisahan router dan server state disengaja. `createBrowserRouter` mengatur nested route, `loader`, dan lazy chunk, sementara TanStack Query mengelola cache asinkron. Pola paling sehat memanggil `queryClient.ensureQueryData()` di `loader` agar chunk dan API terbang paralel sebelum render, lalu komponen tetap memakai `useQuery()` untuk background refetch.

Di **Next.js 16.5**, routing menyatu di struktur folder (`app/**/page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`). File `proxy.ts` (pengganti `middleware.ts` sejak Next.js 16) hanya menangani rewrite ringan, redirect optimistik, dan CSP nonce — bukan autentikasi berat atau caching bisnis. Validasi sesi dan pengambilan API dipusatkan di [Data Access Layer (DAL)](../../05-lampiran/glosarium.md#data-access-layer) bertanda `"server-only"` yang dipanggil [Server Component](../../05-lampiran/glosarium.md#server-component).

Di **Angular 22**, rute didefinisikan lewat array `Routes` memakai `loadComponent`, `CanMatchFn` (mencegah chunk terlarang ikut terunduh), dan `ResolveFn` bila perlu. Pada mode `@angular/ssr`, [TransferState](../../05-lampiran/glosarium.md#transfer-state) menyematkan hasil fetch SSR ke HTML agar browser tidak menembak ulang API yang sama saat [hydration](../../05-lampiran/glosarium.md#hydration).

| Dimensi | React 19.3 + TanStack Query | Next.js 16.5 (App Router) | Angular 22 (Signals, Zoneless) |
|---|---|---|---|
| **Model routing** | `createBrowserRouter`, lazy route, `<Outlet />`. | [File-based routing](../../05-lampiran/glosarium.md#file-based-routing) di `app/`. | `Routes`, `loadComponent`, `CanMatchFn`. |
| **Eksekusi awal** | Browser ([CSR](../../05-lampiran/glosarium.md#csr)). | Server (RSC) + [Client component](../../05-lampiran/glosarium.md#client-component). | Browser atau hybrid `@angular/ssr`. |
| **Cache default** | RAM browser (`staleTime`, `gcTime`). | Dinamis; opt-in via `"use cache"` + `cacheTag`. | Tanpa cache GET otomatis; opt-in eksplisit. |
| **Deduplikasi** | Otomatis per query key in-flight. | Request memoization per render server. | `TransferState` (SSR); manual `shareReplay`. |
| **Anti-waterfall** | `loader` + `ensureQueryData` + `Promise.all`. | `Promise.all` + `<Suspense>` + [PPR](../../05-lampiran/glosarium.md#ppr). | `httpResource()` paralel + `forkJoin`. |
| **Pembatalan read** | `AbortSignal` otomatis di `queryFn`. | Manual `AbortSignal` di client island. | Otomatis di `httpResource()`; RxJS `switchMap`. |
| **Invalidasi mutasi** | `invalidateQueries` / `setQueryData`. | `updateTag()` / `revalidateTag()`. | `resource.reload()` / `SignalStore`. |
| **Middleware HTTP** | Wrapper `fetch` + skema Zod. | DAL `"server-only"` + [Route Handler](../../05-lampiran/glosarium.md#route-handler). | `HttpInterceptorFn` terpusat. |

### Empat lapisan caching

Menyamakan semua istilah "cache" sering memicu salah keputusan karena tiap lapisan memiliki blast radius dan umur berbeda:

1. **Browser & CDN/Edge cache** diatur header [Cache-Control](../../05-lampiran/glosarium.md#cache-control), [ETag](../../05-lampiran/glosarium.md#etag), dan [Vary header](../../05-lampiran/glosarium.md#vary-header). Aset ber-hash aman memakai `public, max-age=31536000, immutable`, sedangkan JSON privat wajib `private, no-store` atau `no-cache` plus `ETag`. Header `Vary: Origin, Accept-Encoding` wajib benar agar respons lintas origin atau kompresi tidak tertukar antar-klien.
2. **Server data cache** berada di memori server atau store terdistribusi seperti Redis. Di Next.js 16.5, direktif `"use cache"` disertai `cacheTag()` bersifat opt-in untuk mencegah caching implisit tak disengaja seperti generasi sebelumnya. Karena hasilnya bisa dibagi lintas pengguna, fungsi ini wajib bebas dari data sesi pribadi maupun pembacaan `cookies()`.
3. **Client memory cache** hidup di satu tab browser. TanStack Query memisahkan [`staleTime` & `gcTime`](../../05-lampiran/glosarium.md#staletime-gctime): `staleTime` menentukan lama data dianggap segar tanpa refetch, sedangkan `gcTime` mengatur lama data idle tetap disimpan di RAM. Selama data stale tetapi belum terhapus, UI menampilkan data lama sembari me-refetch di latar belakang ketika komponen mount ulang atau tab browser kembali aktif.
4. **In-session state / TransferState** pada Angular sengaja tidak men-cache GET secara tersembunyi agar kesegaran data finansial selalu eksplisit di service atau `SignalStore`. Jika tim memerlukan fitur setara TanStack Query seperti window focus refetching atau garbage collection otomatis, tersedia `@tanstack/angular-query-experimental` sebagai opsi tambahan.

Kenapa Next.js 16 beralih ke caching opt-in via `"use cache"`? Di generasi sebelumnya, banyak tim enterprise mengalami kebingungan karena data admin tampil usang pasca-mutasi akibat perilaku caching implisit pada `fetch()`. Dengan mewajibkan `"use cache"` tertulis eksplisit, setiap risiko cache stale maupun kebocoran lintas pengguna dapat langsung diaudit pada saat review pull request.

### Contoh paralel ketiga stack

Berikut perbandingan ringkas pengambilan detail ber-scope tenant dengan ACL mapper dan pembatalan request.

#### React 19.3 + Vite 8 + TanStack Query

```ts
// bookingQueries.ts — query key factory + AbortSignal + ACL mapper
import { queryOptions } from '@tanstack/react-query';
import { mapBookingDtoToDomain, type BookingDomain } from './bookingAcl';
import { parseProblemDetails } from '../http/rfc9457';

export const bookingKeys = {
  all: (tenantId: string) => ['antrerapi', tenantId, 'bookings'] as const,
  detail: (tenantId: string, bookingId: string) =>
    [...bookingKeys.all(tenantId), 'detail', bookingId] as const,
};

export const bookingDetailOptions = (tenantId: string, bookingId: string) =>
  queryOptions({
    queryKey: bookingKeys.detail(tenantId, bookingId),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    queryFn: async ({ signal }): Promise<BookingDomain> => {
      const res = await fetch(`/api/v1/tenants/${tenantId}/bookings/${bookingId}`, {
        signal,
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw await parseProblemDetails(res);
      return mapBookingDtoToDomain(await res.json());
    },
  });
```

Menyertakan `tenantId` di [query key factory](../../05-lampiran/glosarium.md#query-key-factory) memastikan perpindahan cabang langsung memisahkan cache, sementara `signal` membatalkan request usang saat parameter berubah.

#### Next.js 16.5 (App Router + Cache Components)

```ts
// lib/dal/catalog.ts — DAL publik dengan "use cache" & cacheTag
import 'server-only';
import { cacheTag, cacheLife } from 'next/cache';
import { mapProductDtoToDomain, type ProductDomain } from './catalogAcl';
import { parseProblemDetails } from '../http/rfc9457';

export async function getPublicProductBySlug(slug: string): Promise<ProductDomain> {
  'use cache';
  cacheTag('catalog', `product:${slug}`);
  cacheLife('minutes');

  const res = await fetch(`${process.env.API_INTERNAL_URL}/v1/catalog/products/${slug}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw await parseProblemDetails(res);
  return mapProductDtoToDomain(await res.json());
}
```

Fungsi ini aman di-cache lintas pengguna karena hanya bergantung pada `slug` publik. Data privat seperti keranjang atau harga member harus berada di modul DAL terpisah tanpa `"use cache"` dan memvalidasi sesi terlebih dahulu.

#### Angular 22 (Standalone, Signals, Zoneless)

```ts
// account-detail.service.ts — httpResource reaktif + pembatalan otomatis
import { Injectable, type Signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { mapAccountDtoToDomain, type AccountDomain } from './account.acl';

@Injectable({ providedIn: 'root' })
export class AccountQueryService {
  createAccountDetailResource(accountId: Signal<string | null>) {
    return httpResource<AccountDomain>(
      () => {
        const id = accountId();
        return id ? `/api/v1/accounts/${encodeURIComponent(id)}` : undefined;
      },
      { parse: (raw) => mapAccountDtoToDomain(raw) },
    );
  }
}
```

`httpResource()` bereaksi otomatis terhadap `Signal` tanpa `Zone.js` maupun subscription manual, tidak mengirim request saat `null`, dan membatalkan request lama ketika `accountId()` berubah. Normalisasi RFC 9457 dijalankan satu kali lewat `HttpInterceptorFn` global.

### Pencegahan request waterfall dan streaming

Request waterfall terjadi ketika fetch B menunggu fetch A selesai padahal keduanya independen. Pada jaringan seluler dengan RTT 150–250 ms, tiga atau empat request berantai langsung merusak [LCP](../../05-lampiran/glosarium.md#lcp) dan [TTFB](../../05-lampiran/glosarium.md#ttfb).

```mermaid
flowchart TD
    subgraph Waterfall ["Pola Lambat: Waterfall Berantai"]
        W1["Fetch Profil (150ms)"] --> W2["Render Child + Fetch Ringkasan (180ms)"]
        W2 --> W3["Render Tabel + Fetch Transaksi (220ms)"]
    end

    subgraph Paralel ["Pola Cepat: Paralel + Streaming"]
        P0["Router / Server Boundary"] --> P1["Fetch Profil (150ms)"]
        P0 --> P2["Fetch Ringkasan (180ms)"]
        P0 --> P3["Fetch Transaksi (220ms)"]
    end
```

- **React 19 + TanStack Query:** Jalankan `Promise.all` berisi `ensureQueryData()` di `loader` atau prefetch saat hover. Hindari menahan render child dengan spinner penuh di parent; bila memakai [`use()` API](../../05-lampiran/glosarium.md#use-api), buat semua Promise di luar `<Suspense>` agar berjalan serentak.
- **Next.js 16.5:** Hindari `await` berurutan di Server Component. Gunakan `Promise.all` atau pisahkan komponen lambat ke `<Suspense>` masing-masing agar shell statis mengalir lewat [Streaming SSR](../../05-lampiran/glosarium.md#streaming-ssr) dan [PPR](../../05-lampiran/glosarium.md#ppr).
- **Angular 22:** Deklarasikan beberapa `httpResource()` paralel atau gunakan `forkJoin` untuk data yang wajib lengkap bersamaan. Tunda widget sekunder memakai `@defer (on viewport)` agar tidak membebani pemuatan awal.

### Mutasi, invalidasi, optimistic update, dan paginasi

Setelah mutasi berhasil, ketiga framework memakai semantik invalidasi berbeda:

```ts
// Pseudo-code, tidak untuk dijalankan
// React + TanStack Query:
//   await queryClient.invalidateQueries({ queryKey: bookingKeys.all(tenantId) })
// Next.js 16 Server Action:
//   updateTag(`product:${slug}`)     // read-your-own-writes segera
//   revalidateTag('catalog', 'max')  // stale-while-revalidate di background
// Angular 22:
//   store.applyApprovedItem(result)  // update SignalStore atau resource.reload()
```

Di Next.js 16, gunakan `updateTag()` di dalam [Server Action](../../05-lampiran/glosarium.md#server-actions) saat pelaku mutasi wajib langsung melihat data terbaru (read-your-own-writes), dan `revalidateTag()` saat jeda eventual consistency di katalog besar dapat ditoleransi demi efisiensi server.

Pisahkan pula aturan pembatalan **read** vs **write**. Read usang wajib dibatalkan (`AbortSignal` atau `switchMap`). Sebaliknya, membatalkan request tulis di browser tidak menghentikan eksekusi server; proteksi transaksi finansial lewat penguncian double-submit (`exhaustMap` / pending state) dan header [Idempotency key](../../05-lampiran/glosarium.md#idempotency-key).

[Optimistic update](../../05-lampiran/glosarium.md#optimistic-update) (`useOptimistic` di React 19/Next.js atau `onMutate` rollback di TanStack Query, serta snapshot manual di `SignalStore`) tepat untuk aksi berisiko rendah seperti favorit atau catatan ringan — tetapi dilarang untuk transfer dana maupun persetujuan Maker-Checker yang wajib menunggu konfirmasi server. Untuk feed atau tabel yang aktif menerima sisipan baru, gunakan [cursor pagination](../../05-lampiran/glosarium.md#cursor-pagination) dan simpan cursor buram di URL query string agar posisi halaman tetap stabil.

### Normalisasi error HTTP RFC 9457 dan matriks respons

Ketika ketiga ekosistem menghadapi kegagalan jaringan atau status non-2xx, keseragaman kontrak error mempercepat debugging lintas tim. Standar [Problem Details (RFC 9457)](../../05-lampiran/glosarium.md#problem-details) (`application/problem+json`) menyediakan properti konsisten: `type`, `title`, `status`, `detail`, `instance`, serta ekstensi seperti daftar `errors` per field form.

| Status HTTP | Strategi penanganan lintas stack | Catatan caching & retry |
|---|---|---|
| `401 Unauthorized` | Jalankan [single-flight refresh](../../05-lampiran/glosarium.md#single-flight-queue) satu kali; bila gagal, purge cache dan arahkan ke login. | Jangan pernah di-cache; jangan retry paralel tanpa antrean tunggal. |
| `403 Forbidden` | Tampilkan halaman atau state izin ditolak berdasarkan [RBAC](../../05-lampiran/glosarium.md#rbac)/[ABAC](../../05-lampiran/glosarium.md#abac) tanpa membocorkan detail internal. | Matikan retry otomatis. |
| `404 Not Found` | Di React/Angular tampilkan empty/not-found boundary; di Next.js panggil `notFound()` agar me-render `not-found.tsx`. | Boleh negative-cache singkat hanya untuk katalog publik bila disetujui. |
| `422 Unprocessable Content` | Petakan array `errors` dari RFC 9457 langsung ke pesan field form yang ramah pengguna. | Matikan retry; validasi ulang input pengguna. |
| `429 Too Many Requests` | Hormati header `Retry-After` sebelum menampilkan opsi coba lagi atau melakukan backoff terkendali. | Hindari membanjiri server saat promo atau jam sibuk. |
| `502` / `503` / `504` | Tampilkan fallback elegan via [Error boundary](../../05-lampiran/glosarium.md#error-boundary) atau `error.tsx`; catat `traceparent`. | Retry terbatas dengan exponential backoff dan jitter hanya untuk method idempoten. |

Di React + Vite, logika ini hidup di wrapper `fetch` bersama schema [Zod](../../05-lampiran/glosarium.md#zod). Di Next.js, pemetaan berjalan di DAL server agar pesan teknis backend tidak pernah bocor melewati batas serialisasi RSC ke browser. Di Angular, satu `HttpInterceptorFn` global mencegat seluruh `HttpErrorResponse` dan mengubahnya ke objek error domain sebelum sampai ke `httpResource` atau subscriber komponen.

### Trade-off objektif lintas framework

- **React 19.3 + Vite 8 + TanStack Query** unggul untuk konsol operasional tertutup dengan hosting statis murah dan kebutuhan cache client kaya. Biayanya adalah ketiadaan SSR bawaan untuk SEO serta tanggung jawab tim menstandarkan router dan layer validasi sendiri.
- **Next.js 16.5 (App Router)** unggul untuk platform publik yang mengejar SEO, LCP cepat, dan BFF tipis dekat database. Biayanya adalah kerumitan batas `"use server"`/`"use client"`, risiko kebocoran `"use cache"`, dan beban operasional server Node.js/edge.
- **Angular 22** unggul di organisasi enterprise yang mengutamakan konsistensi konvensi, `HttpInterceptorFn` terpusat, kekuatan [RxJS flattening operators](../../05-lampiran/glosarium.md#rxjs-flattening-operators), dan `@angular/ssr` hybrid. Biayanya adalah ketiadaan client cache deklaratif default sebesar TanStack Query serta kurva belajar Signals + RxJS.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan me-render DTO mentah backend langsung ke komponen UI. Lewatkan setiap respons melalui fungsi mapper [ACL](../../05-lampiran/glosarium.md#acl) (dengan validasi skema [Zod](../../05-lampiran/glosarium.md#zod) di batas kritis) dan normalkan error HTTP ke format [Problem Details (RFC 9457)](../../05-lampiran/glosarium.md#problem-details) di satu lapisan tunggal.

1. **Klasifikasikan sensitivitas sebelum menentukan cache:** Bagi endpoint ke **publik** (aman di-cache CDN / `"use cache"`), **privat per-tenant** (`Cache-Control: private, no-store`, cache client ber-scope tenant/user), dan **kritis finansial** (selalu `no-store` dengan validasi ulang server).
2. **Pusatkan registry query key dan cache tag:** Hindari literal string tersebar. Pakai factory terketik (`bookingKeys`, `cacheTags.product(slug)`) agar invalidasi tidak gagal diam-diam akibat typo.
3. **Terapkan [single-flight refresh](../../05-lampiran/glosarium.md#single-flight-queue) untuk `401 Unauthorized`:** Satukan pembaruan access token paralel menjadi satu Promise tunggal; bila gagal, bersihkan cache sebelum redirect ke login.
4. **Wajibkan purge cache saat logout dan pindah tenant:** Panggil `queryClient.clear()` di React, reset state + router refresh bersih di Next.js, dan reset `SignalStore` di Angular — krusial pada PC bersama di cabang atau klinik.
5. **Propagasi header [`traceparent`](../../05-lampiran/glosarium.md#traceparent):** Suntikkan W3C Trace Context di layer HTTP tunggal untuk menautkan kelambatan [TTFB](../../05-lampiran/glosarium.md#ttfb) dan cache miss di [RUM](../../05-lampiran/glosarium.md#rum) langsung ke OpenTelemetry backend.
6. **Atur kebijakan retry realistis:** Matikan retry untuk `4xx`; batasi retry hanya pada gangguan jaringan atau `502`/`503`/`504` untuk operasi idempoten dengan exponential backoff dan jitter.
7. **Patuhi [UU PDP](../../05-lampiran/glosarium.md#uu-pdp) pada URL dan storage:** Larang NIK, NPWP, email lengkap, atau nomor rekening muncul di URL query string maupun path segment karena URL terekam di riwayat browser, log Nginx, dan header `Referer`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Di Next.js 16, memanggil `fetch()` privat atau membaca sesi di dalam fungsi `"use cache"` dapat membocorkan data antar-pengguna secara diam-diam. Di React SPA, query key tanpa `tenantId` memicu kebocoran data lintas cabang. Perlakukan isolasi cache sebagai batas keamanan, bukan sekadar optimasi.

### 1. Mencampur data privat ke dalam cache bersama

**Keputusan salah:** Menambahkan `"use cache"` pada komponen dashboard akun, mengatur `Cache-Control: public` untuk endpoint `/me`, atau memakai query key `['bookings', status]` tanpa `tenantId`.

**Akibatnya:** Respons pengguna pertama terkirim ulang ke pengguna kedua di CDN/server, atau staf cabang Surabaya sempat melihat antrean cabang Jakarta setelah berpindah tenant — pelanggaran serius UU PDP.

**Pendekatan benar:** Pisahkan DAL publik dan privat; setel `Cache-Control: private, no-store` untuk endpoint personal, dan selalu ikat query key serta `httpResource` pada scope tenant/user aktif.

### 2. Request waterfall akibat fetch di dalam render anak

**Keputusan salah:** Me-render spinner penuh di induk lalu memicu `useEffect` fetch di komponen anak, menumpuk `await` berurutan di Server Component, atau menaruh `http.get()` kedua di dalam callback `subscribe()` pertama meski independen.

**Akibatnya:** Total latensi menjadi penjumlahan semua request alih-alih nilai maksimumnya, membuat layar berkedip dan LCP melewati target 2,5 detik di jaringan seluler.

**Pendekatan benar:** Orkestrasikan fetch paralel sedini mungkin lewat `loader` + `Promise.all` (React), `Promise.all` + `<Suspense>` (Next.js), atau `httpResource()` paralel / `forkJoin` (Angular).

### 3. Mengabaikan pembatalan request dan race condition

**Keputusan salah:** Tidak meneruskan `{ signal }` ke `fetch` di TanStack Query, atau memakai `mergeMap` / `.subscribe()` lepas di Angular untuk pencarian real-time.

**Akibatnya:** Respons kata kunci lama yang lebih lambat tiba belakangan lalu menimpa hasil pencarian terbaru di tabel.

**Pendekatan benar:** Teruskan `signal` (`AbortController`) pada setiap read, manfaatkan `httpResource()` atau `switchMap` di Angular, serta kunci mutasi tulis dengan `exhaustMap` plus `Idempotency-Key`.

### 4. Error handling ad-hoc dan kebocoran DTO mentah ke UI

**Keputusan salah:** Membaca `error.response.data.msg` memakai `as any` dan me-render field snake_case mentah backend langsung di tabel.

**Akibatnya:** Perubahan satu nama field merusak banyak komponen tanpa tertangkap compiler TypeScript, dan pesan teknis internal backend berisiko tampil ke pengguna.

**Pendekatan benar:** Sentralisasi parsing error ke tipe RFC 9457 dan petakan DTO mentah ke model domain di satu modul ACL per fitur.

---

## Di dunia nyata

- **AntreRapi Console (`PT Antre Rapi Nusantara`, `*.antrerapi.test` — React 19.3 + Vite 8):** Aplikasi operasional multi-tenant tanpa kebutuhan SEO ini memakai query key `['antrerapi', tenantSlug, 'bookings', normalizedFilters]`. Jadwal antrean memakai `staleTime: 15_000` sedangkan master layanan `10 * 60_000`. Saat operator berpindah cabang atau logout dari PC resepsionis bersama, `queryClient.clear()` dijalankan seketika agar data kontak pasien tidak tersisa di RAM.
- **NusaMarket (`PT Nusa Niaga Digital`, `*.nusamarket.test` — Next.js 16.5 App Router):** Katalog publik dan halaman produk memakai `"use cache"` dengan `cacheTag('catalog')` dan `cacheTag(\`product:${slug}\`)` untuk menahan lonjakan promo 11.11/12.12. Pembaruan stok merchant memanggil `updateTag()` agar segera terlihat, sementara keranjang, simulasi QRIS, dan checkout selalu dinamis (`no-store`) dengan `Idempotency-Key`.
- **FinCore Portal (`Bank Nusantara Digital`, `*.fincore.test` — Angular 22):** Portal perbankan internal ini menghindari cache GET global implisit demi kemudahan audit. `HttpClient` memakai `fincoreRfc9457Interceptor`, auth single-flight refresh, dan `traceparent`. Halaman investigasi memakai `httpResource()` berbasis Signal filter agar pergantian parameter membatalkan request usang otomatis, sementara `TransferState` mencegah double-fetch saat hybrid SSR hydration. NIK nasabah selalu di-mask oleh ACL mapper dan dilarang muncul di URL.

Di Indonesia, empat faktor operasional ikut membentuk pilihan arsitektur ini:

1. **Jaringan seluler heterogen:** Pengguna di luar kota besar kerap beroperasi pada RTT tinggi dan packet loss. Streaming SSR, payload ACL ringkas, deduplikasi request, serta retry terbatas langsung memperbaiki pengalaman nyata dibanding sekadar pengujian di Wi-Fi kantor.
2. **Perangkat bersama di cabang & outlet:** Baik staf bank di FinCore maupun resepsionis di AntreRapi berbagi komputer shift. Disiplin purge cache saat logout dan larangan menaruh data sensitif di `localStorage` sama pentingnya dengan kecepatan render.
3. **Normalisasi zona waktu pada cache key:** Gunakan rentang tanggal UTC (ISO-8601) sebagai parameter API dan kunci cache, lalu konversi ke `Asia/Jakarta` (WIB), `Asia/Makassar` (WITA), atau `Asia/Jayapura` (WIT) hanya di lapisan tampilan UI agar cabang lintas wilayah tidak memotong batas hari transaksi secara keliru.
4. **Ketersediaan talenta dan biaya pemeliharaan:** Ekosistem React dan Next.js memiliki kolam kandidat sangat luas di Indonesia, namun tim wajib mendokumentasikan konvensi query key serta batas DAL agar kode tidak terpecah antar-squad. Angular 22 lebih seragam untuk organisasi perbankan besar yang mempertahankan banyak tim lintas vendor dalam jangka panjang.

---

## Latihan

1. **`[Dasar]` Audit peta caching tiga tingkat:** Pilih satu alur (katalog → checkout NusaMarket atau antrean → detail AntreRapi). Susun tabel 6 endpoint berisi klasifikasi data (publik / privat / kritis), header `Cache-Control`, mekanisme cache framework, serta pemicu invalidasinya.
   - *Kriteria selesai:* Minimal 6 endpoint terpetakan; tidak ada data privat/finansial bertanda `public` atau `"use cache"` tanpa isolasi sesi; tidak ada PII pada URL.

2. **`[Menengah]` Eliminasi request waterfall:** Pada halaman yang memanggil `/session`, `/summary`, `/ledger`, dan `/audit-notes` (hanya `/audit-notes` bergantung pada `role` dari `/session`), buat diagram Mermaid sebelum vs sesudah serta sketsa implementasi di dua dari tiga stack.
   - *Kriteria selesai:* Diagram valid tanpa `<br>` dengan jalur kritis turun dari 4 menjadi maksimum 2 tahap latensi; kedua sketsa menormalkan RFC 9457 dan membatalkan read usang.

3. **`[Menengah]` Adaptor ACL dan parser RFC 9457:** Bangun satu fungsi mapper ACL (input `unknown`, tanpa `any`) dan satu parser `application/problem+json` untuk respons booking/transfer yang memuat field `nik` serta error validasi `422`.
   - *Kriteria selesai:* Tidak ada akses field snake_case di luar ACL; kasus `401`, `422`, dan `500` tertangani aman tanpa membocorkan stack trace; `nik` selalu menghasilkan string ter-mask.

4. **`[Tantangan]` ADR portal asuransi nasional:** Untuk tim berisi 6 developer frontend yang membangun situs informasi/kalkulator premi (butuh SEO) sekaligus portal klaim privat (sensitif NIK), tulis ADR 1–2 halaman membandingkan: (A) satu aplikasi Next.js 16.5, (B) Next.js publik + React 19/Vite klaim terpisah, dan (C) Angular 22 hybrid `@angular/ssr`.
   - *Kriteria selesai:* ADR mencakup konteks, pro/kontra objektif (performa, UU PDP, biaya operasional, kurva belajar), keputusan tegas, minimal 3 risiko kebocoran/cache beserta mitigasi, dan target metrik evaluasi 6 bulan pasca-rilis.

---

## Ringkasan

- **Default caching mencerminkan filosofi tiap stack:** React + TanStack Query menaruh cache di RAM client, Next.js 16.5 mewajibkan `"use cache"` opt-in di server, sedangkan Angular 22 menjaga GET tetap tanpa cache implisit.
- **Pisahkan data berdasarkan sensitivitas:** Cache publik hanya untuk konten non-personal; data privat memakai `private, no-store` dan scope tenant/user ketat.
- **Cegah waterfall di batas rute:** Orkestrasikan fetch paralel lewat `loader` + `Promise.all` (React), `Promise.all` + `<Suspense>` (Next.js), atau `httpResource()` paralel/`forkJoin` (Angular).
- **Bedakan pembatalan read vs write:** Batalkan read usang (`AbortSignal`, `switchMap`, `httpResource`), tetapi lindungi mutasi tulis dengan `exhaustMap`/pending lock dan `Idempotency-Key`.
- **Sentralisasi ACL, RFC 9457, dan single-flight `401`:** Isolasi UI dari DTO mentah dan tangani error serta refresh token di satu lapisan tunggal.
- **Jadikan purge cache bagian dari kepatuhan UU PDP:** Bersihkan seluruh cache saat logout atau pindah tenant dan larang PII masuk ke URL.

---

## Referensi resmi

- [TanStack Query Docs — Caching & Freshness](https://tanstack.com/query/latest/docs/framework/react/guides/caching)
- [React Docs — `use` API & Suspense](https://react.dev/reference/react/use)
- [Next.js Docs — Caching and Revalidating (App Router)](https://nextjs.org/docs/app/getting-started/caching-and-revalidating)
- [Angular Docs — Fetching data with `httpResource`](https://angular.dev/guide/http/http-resource)
- [Angular Docs — HTTP Interceptors](https://angular.dev/guide/http/interceptors)
- [MDN Web Docs — HTTP Caching (`Cache-Control`, `ETag`, `Vary`)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching)
- [IETF RFC 9457 — Problem Details for HTTP APIs](https://datatracker.ietf.org/doc/html/rfc9457)
- [JDIH BPK — UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

---

**Navigasi:** [← P03 · Reactivity & Rendering Model](../P03-reactivity-dan-rendering-model/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P05 · Forms, Validasi & State Management →](../P05-forms-validasi-dan-state-management/README.md)
