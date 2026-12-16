# P04 · Routing, Data Fetching & Caching

**Bagian:** 04 · Perbandingan Lintas Framework  
**Level:** Menengah–Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai pola data fetching dan caching pada minimal dua track framework.

> **Ringkasan singkat:** Membandingkan arsitektur routing dan manajemen cache data antara React Router v8 + [TanStack Query](../../05-lampiran/glosarium.md#tanstack-query), Next.js 16 [App Router](../../05-lampiran/glosarium.md#app-router) + [Cache Components](../../05-lampiran/glosarium.md#cache-components), serta Angular Router + `HttpClient`/`httpResource`, mencakup deduplikasi, pencegahan waterfall, error HTTP RFC 9457, dan [ACL](../../05-lampiran/glosarium.md#acl).

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. Membandingkan mekanisme caching dan invalidasi antara client cache (`TanStack Query`), server cache (`"use cache"` + `cacheTag`), dan reactive resource Angular (`httpResource` + `HttpInterceptorFn`).
2. Mencegah request waterfall melalui loader paralel, nested `Suspense`, atau route resolver + `CanMatchFn`.
3. Menerapkan pemetaan error terstandar RFC 9457 dan [ACL](../../05-lampiran/glosarium.md#acl) secara konsisten di ketiga framework.

---

## Analisis & perbandingan

```mermaid
flowchart LR
    A["Navigasi ke Halaman Detail"] --> B["React: Loader / TanStack Query Cache + Background Refetch"]
    A --> C["Next.js: Server DAL + use cache + cacheTag Revalidation"]
    A --> D["Angular: CanMatchFn + httpResource + HttpInterceptorFn RFC 9457"]
```

| Dimensi | React 19 + TanStack Query | Next.js 16 App Router | Angular 22 Router + HttpClient |
|---|---|---|---|
| **Strategi routing** | Deklaratif (`createBrowserRouter`), lazy route `lazy`. | Berbasis folder (`app/**/page.tsx`) + `loading.tsx`. | Konfigurasi `Routes`, `loadComponent`, `CanMatchFn`. |
| **Caching default** | `staleTime` & `gcTime` per query key di memori browser. | Opt-in via `"use cache"` ([Cache Components](../../05-lampiran/glosarium.md#cache-components)). | Tidak men-cache GET otomatis kecuali lewat interceptor/resource. |
| **Invalidasi mutasi** | `queryClient.invalidateQueries({ queryKey })`. | `updateTag` / `revalidateTag` di Server Action. | `resource.reload()` atau pembaruan `SignalStore`. |
| **Pencegahan waterfall** | `loader` router + `ensureQueryData` paralel. | `Promise.all` di Server Component + streaming `Suspense`. | `httpResource()` paralel atau `forkJoin` di service. |
| **Error RFC 9457 & ACL** | Wrapper `fetch` + Zod schema mapper di queryFn. | Mapper di Server DAL (`server-only`) sebelum kirim ke UI. | `HttpInterceptorFn` global + ACL mapper di service. |

> [!IMPORTANT]
> **Di production:** Jangan pernah menampilkan DTO mentah backend langsung ke komponen UI. Selalu lewatkan melalui fungsi mapper [ACL](../../05-lampiran/glosarium.md#acl) agar perubahan nama field backend hanya menyentuh satu berkas adaptor.

> [!WARNING]
> **Jebakan:** Di Next.js 16, memanggil `fetch` di dalam komponen yang memakai `"use cache"` tanpa memisahkan data privat per-user (`cookies()`) dapat membocorkan data antar-pengguna bila tidak diisolasi dengan benar di DAL.

---

## Di dunia nyata

- **AntreRapi (React):** Menggunakan query key terstruktur (`['bookings', tenantId, filters]`) di TanStack Query agar pergantian cabang atau tanggal langsung men-deduplikasi request.
- **NusaMarket (Next.js):** Katalog publik memakai `"use cache"` dengan `cacheTag('catalog')`, sedangkan halaman checkout selalu dinamis di server tanpa cache publik.
- **FinCore Portal (Angular):** Menggunakan `fincoreRfc9457Interceptor` untuk menormalisasi respons `application/problem+json` sekaligus menjaga `httpResource()` tetap sinkron dengan Signal filter.

---

## Latihan refleksi

1. Mengapa `TanStack Query` melakukan background refetch ketika tab browser kembali aktif, sedangkan `"use cache"` Next.js berfokus pada invalidasi berbasis tag di server?
2. Bagaimana cara mencegah request waterfall jika komponen induk dan anak sama-sama membutuhkan data dari dua endpoint berbeda?
3. Di Angular, kapan `httpResource()` lebih tepat dipakai daripada `HttpClient.post()`?

---

## Bacaan lanjutan

- [TanStack Query Docs: Caching Examples](https://tanstack.com/query/latest/docs/framework/react/guides/caching)
- [Next.js Docs: Caching and Revalidating](https://nextjs.org/docs/app/getting-started/caching-and-revalidating)
- [Angular Docs: HttpClient & Interceptors](https://angular.dev/guide/http/interceptors)

---

**Navigasi:** [← P03 · Reactivity & Rendering Model](../P03-reactivity-dan-rendering-model/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P05 · Forms, Validasi & State Management →](../P05-forms-validasi-dan-state-management/README.md)
