# Bab 14: SSR, Meta-Framework & Performa Web

> **Bagian:** 03 — State, Data Layer, UI & Rendering Lanjut | **Level:** Senior → Architect | **Prasyarat:** [Bab 01](../01-fondasi/01-web-platform-dan-browser-internals.md), [Bab 06](../02-core-side-by-side/06-reactivity-rendering-dan-lifecycle.md) | **Estimasi Baca:** 55 menit

[Daftar Isi](../README.md) | [← Bab 13: Styling, Design System & Accessibility](./13-styling-design-system-dan-accessibility.md) | [Bab Berikutnya: Authentication, Authorization & Security →](../04-keamanan-kualitas-dan-enterprise/15-authentication-authorization-dan-frontend-security.md)

---

## Mengapa Rendering Architecture & Core Web Vitals Menentukan Nilai Bisnis?

Di produk *consumer-facing* (e-commerce, portal media, SaaS publik), setiap tambahan 1 detik waktu muat menurunkan rasio konversi secara terukur dan menjatuhkan peringkat SEO Google. Di aplikasi *enterprise dashboard*, *main thread* yang tersumbat saat memfilter 20.000 baris data membuat interaksi pengguna membeku (*poor INP*). Bab ini membedah bagaimana **Next.js App Router (React)** dan **Angular SSR (`@angular/ssr`)** memecahkan masalah pengiriman HTML cepat, hidrasi bertahap, serta teknik optimasi **Core Web Vitals (LCP, INP, CLS)**.

```mermaid
flowchart TD
    R["Request Masuk ke Server / Edge"] --> M{"Strategi Rendering"}
    M -->|"SSG / Prerender"| S1["HTML Statis dari CDN (TTFB tercepat)"]
    M -->|"ISR / Revalidate"| S2["HTML Cache CDN + Pembaruan Background Berkala"]
    M -->|"SSR + Streaming"| S3["Kirim Shell HTML Instan -> Stream Bagian Lambat (Suspense / @defer)"]
    S3 --> HYD["Browser Terima HTML (FCP/LCP) -> Selective / Incremental Hydration"]
```

---

## 1. Implementasi React Full-Stack: Next.js App Router (RSC, Server Actions, Streaming & Caching)

**Next.js App Router** memperkenalkan perubahan paradigma besar lewat **React Server Components (RSC)**: komponen secara default berjalan **hanya di server** sehingga kode komponen (termasuk library markdown parser atau validator berat) **tidak pernah dikirim dalam bundle JavaScript ke browser**!

### Batas Server vs Client Component & Streaming `Suspense`

```tsx
// app/products/[slug]/page.tsx — React Server Component (Zero Client JS untuk fetch & layout statis!)
import { Suspense } from "react";
import type { Metadata } from "next";
import { AddToCartButton } from "./AddToCartButton"; // Client Component ('use client')
import { ProductReviewsSection } from "./ProductReviewsSection";

// ISR: Halaman di-cache statis selama 60 detik, atau di-invalidate on-demand via revalidateTag!
export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await fetchProductCore(slug);
  return {
    title: `${product.name} | NusaMarket`,
    description: product.shortDescription,
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  // Data inti produk di-fetch langsung di server tanpa mengirim API token ke client
  const product = await fetchProductCore(slug);

  return (
    <main>
      <h1>{product.name}</h1>
      <p>Rp {product.priceIDR.toLocaleString("id-ID")}</p>

      {/* Boundary interaktif kecil: hanya tombol ini yang mengirim JS hidrasi ke browser */}
      <AddToCartButton productId={product.id} priceIDR={product.priceIDR} />

      {/* Streaming SSR: Ulasan yang lambat di-stream menyusul tanpa menahan LCP halaman utama! */}
      <Suspense fallback={<div aria-busy="true">Memuat ulasan pelanggan...</div>}>
        <ProductReviewsSection productId={product.id} />
      </Suspense>
    </main>
  );
}
```

```tsx
// app/products/[slug]/AddToCartButton.tsx
"use client";

import { useTransition } from "react";
import { addToCartServerAction } from "./cart.actions";

export function AddToCartButton({ productId, priceIDR }: { productId: string; priceIDR: number }) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => startTransition(() => addToCartServerAction(productId, priceIDR))}
    >
      {isPending ? "Menambahkan..." : "Tambah ke Keranjang"}
    </button>
  );
}
```

```ts
// app/products/[slug]/cart.actions.ts — Server Action + On-demand Revalidation
"use server";

import { revalidateTag } from "next/cache";

export async function addToCartServerAction(productId: string, _priceIDR: number) {
  // Validasi ulang harga & stok di server (jangan pernah percaya input harga dari client!)
  await fetch(`${process.env.INTERNAL_ORDER_API}/cart`, {
    method: "POST",
    body: JSON.stringify({ productId, qty: 1 }),
    headers: { "Content-Type": "application/json" },
  });
  revalidateTag("cart-summary");
}
```

### Poin Kunci Arsitektur Next.js App Router

- **Dorong `'use client'` sedalam mungkin ke daun pohon (*leaves*)**: Jangan menaruh `'use client'` di `layout.tsx` atau `page.tsx` jika hanya 1 widget kecil yang butuh interaksi. Server Component tetap boleh membungkus Client Component atau mengirim Server Component sebagai prop `children` ke dalam Client Component.
- **Caching & Edge Middleware**: Gunakan `revalidateTag` untuk pembaruan tepat sasaran (mis. saat admin mengubah harga produk), dan **Edge Middleware** untuk logic sangat ringan sebelum route render (geo-routing, A/B testing cookie, redirect cepat — hindari query database berat di Edge Middleware).

---

## 2. Implementasi Angular Full-Stack: Angular SSR (`@angular/ssr`), Hybrid Rendering & Incremental Hydration

Angular modern (v17–v19+) menghadirkan **Hybrid Rendering**, **Event Replay**, dan **Incremental Hydration** melalui paket resmi `@angular/ssr`.

### 2.1 Hybrid Rendering (`app.routes.server.ts`)

Berbeda dari anggapan lama bahwa SSR bersifat "semua atau tidak sama sekali", Angular v19 memungkinkan penentuan mode rendering **per rute**:

```typescript
// app.routes.server.ts
import { RenderMode, type ServerRoute } from "@angular/ssr";

export const serverRoutes: ServerRoute[] = [
  {
    path: "",
    renderMode: RenderMode.Prerender, // SSG saat build time (landing page)
  },
  {
    path: "products/:slug",
    renderMode: RenderMode.Server,    // SSR dinamis per request untuk SEO & stok realtime
  },
  {
    path: "checkout/**",
    renderMode: RenderMode.Client,    // CSR murni untuk area privat di balik autentikasi
  },
  {
    path: "**",
    renderMode: RenderMode.Server,
  },
];
```

### 2.2 Event Replay, `TransferState` & `@defer` Incremental Hydration

1. **Event Replay (`withEventReplay()`)**: Saat HTML hasil SSR tampil tetapi bundle JS belum selesai ter-hydrate, jika user langsung mengklik tombol "Tambah ke Keranjang", Angular merekam event tersebut dan otomatis memutarnya ulang begitu hidrasi tuntas!
2. **`TransferState` & `withHttpTransferCacheOptions`**: Secara default saat memakai `provideClientHydration()` + `HttpClient`, Angular menyerialisasi hasil `GET` API di server ke dalam tag `<script id="ng-state">` di HTML, sehingga saat browser selesai hydrate ia **tidak menembak HTTP GET yang sama dua kali**.
3. **Incremental Hydration dengan `@defer` (Angular v19+)**: Memungkinkan komponen berat di bagian bawah halaman (seperti *Product Reviews* atau *Interactive Chart*) tetap dirender sebagai HTML di server untuk SEO, tetapi **kode JS hidrasinya baru diunduh dan diaktifkan ketika user men-scroll ke bagian tersebut (`hydrate on viewport`) atau berinteraksi (`hydrate on interaction`)**!

```typescript
// app.config.ts
import { ApplicationConfig } from "@angular/core";
import {
  provideClientHydration,
  withEventReplay,
  withIncrementalHydration,
} from "@angular/platform-browser";

export const appConfig: ApplicationConfig = {
  providers: [
    provideClientHydration(
      withEventReplay(),
      withIncrementalHydration()
    ),
  ],
};
```

```html
<!-- product-detail.component.html -->
<section class="hero-product">
  <h1>{{ product().name }}</h1>
</section>

<!-- HTML dirender oleh SSR, namun JS chunk ProductReviewsComponent baru di-download & di-hydrate saat masuk viewport! -->
@defer (hydrate on viewport) {
  <app-product-reviews [productId]="product().id" />
} @placeholder {
  <p>Memuat bagian ulasan...</p>
}
```

> **AnalogJS**: Bagi developer Angular yang menginginkan *file-based routing*, API routes (`/api/*`) bergaya Nitro/Next.js, dan dukungan Vite full-stack tanpa boilerplate tambahan, **AnalogJS** adalah meta-framework komunitas utama di ekosistem Angular.

---

## 3. Performance Engineering & Core Web Vitals (LCP, INP, CLS)

| Metrik Core Web Vitals | Target Sehat | Penyebab Utama Kegagalan | Strategi Perbaikan Konkret |
| :--- | :--- | :--- | :--- |
| **LCP (Largest Contentful Paint)** | **≤ 2.5 detik** | Hero image tidak di-preload / terlalu besar; CSR blocking JS; request waterfall API di client. | Gunakan SSR/Prerendering, tag `fetchpriority="high"` & format AVIF/WebP pada gambar hero (Next `<Image priority>` / Angular `NgOptimizedImage` `priority`), serta hindari lazy-load gambar *above-the-fold*. |
| **INP (Interaction to Next Paint)** | **≤ 200 ms** | Main thread tersumbat (>50ms long task) saat klik/ketik; re-render ribuan DOM node sekaligus; *Hydration freeze*. | Pecah komputasi berat ke **Web Worker**, gunakan **`useTransition` / `useDeferredValue`** (React) atau **Signals + Zoneless + `@defer` Incremental Hydration** (Angular), dan aktifkan **List Virtualization**. |
| **CLS (Cumulative Layout Shift)** | **≤ 0.1** | Gambar/iklan tanpa `width` & `height` eksplisit; font web bertukar mendadak; banner promo disisipkan di atas konten setelah load. | Selalu tetapkan `aspect-ratio` / `width` & `height` eksplisit pada media & skeleton loader; gunakan `font-display: swap` dengan *fallback metric overrides*. |

### List Virtualization & Web Workers

Saat harus menampilkan 10.000 baris log transaksi atau katalog tanpa pagination halaman:
- **List Virtualization**: Hanya merender ~20 node DOM yang terlihat di viewport (`@tanstack/react-virtual` di React atau `@angular/cdk/scrolling` `cdk-virtual-scroll-viewport` di Angular).
- **Web Workers**: Pindahkan kalkulasi intensif CPU (parsing file CSV/Excel 50 MB, enkripsi lokal, filtering/agregasi data masif) ke background thread lewat Web Worker (dengan library tipis seperti `comlink`) agar main thread tetap 60 FPS (*INP rendah*).

### Profiling Tools

- **React DevTools Profiler**: Mengaktifkan *"Highlight updates when components render"* dan *Flamegraph* untuk melacak komponen mana yang re-render akibat prop/context berubah referensi.
- **Angular DevTools Profiler**: Memeriksa durasi siklus *Change Detection* per komponen dan grafik dependensi injeksi / Signals.
- **Chrome Performance Tab & Lighthouse**: Mengidentifikasi *Long Tasks (>50ms)*, *Forced Reflow*, dan ukuran chunk JS tidak terpakai (*Coverage tab*).

---

## 4. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Hydration Mismatch & Menaruh `'use client'` Terlalu Tinggi di Tree

```tsx
// BAD (React / Next.js):
// 1. Menaruh "use client" di root layout membuat seluruh halaman kehilangan keuntungan RSC!
// 2. Memakai `new Date().toLocaleTimeString()` atau `Math.random()` langsung saat render awal:
//    HTML server ("10:00:01") berbeda dengan render pertama browser ("10:00:02") -> Hydration Error!
export function ServerClockBad() {
  return <span>{new Date().toLocaleTimeString()}</span>;
}

// GOOD: Nilai spesifik browser/waktu lokal dirender setelah mount di client (useEffect / afterNextRender)
// atau kirim timestamp deterministik dari server dengan timezone eksplisit.
```

### Kasus 2: Lazy-Loading Hero Image di Above-the-Fold (Merusak LCP!)

```html
<!-- BAD: Menambahkan loading="lazy" pada gambar banner utama halaman (LCP element)
     memaksa browser menunggu layout selesai sebelum mulai mengunduh gambar utama! -->
<img src="/hero-promo.webp" loading="lazy" alt="Promo Utama" />

<!-- GOOD (Angular NgOptimizedImage / Next Image): Beri prioritas tinggi & dimensi eksplisit -->
<!-- Angular: <img ngSrc="/hero-promo.webp" width="1200" height="600" priority alt="Promo Utama" /> -->
<!-- Next.js: <Image src="/hero-promo.webp" width={1200} height={600} priority alt="Promo Utama" /> -->
```

---

## 5. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React Legacy**: Next.js **Pages Router (`pages/`)** menggunakan `getServerSideProps` dan `getStaticProps` di level halaman; seluruh halaman tetap mengirim JS bundle penuh ke client tanpa konsep React Server Components. Pages Router masih didukung dan valid dipertahankan untuk aplikasi lama, sementara fitur baru dapat diadopsi bertahap di `app/`.
- **Angular Legacy**: Sebelum Angular v17, SSR memakai paket **Angular Universal (`@nguniversal/express-engine`)** tanpa non-destructive hydration (DOM server dihancurkan dan digambar ulang oleh client sehingga layar berkedip putih!), dan tanpa `withEventReplay()` maupun `@defer`. Jika menemui proyek Angular lama dengan flicker saat load SSR, migrasi ke `@angular/ssr` + `provideClientHydration(withEventReplay())` adalah prioritas utama.

---

## 6. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Memilih Arsitektur Full-Stack Rendering (Next.js App Router vs Vite SPA vs Angular SSR)

| Kriteria Proyek | Vite React SPA / Angular CSR | Next.js App Router (React) | Angular SSR (`@angular/ssr` Hybrid) |
| :--- | :--- | :--- | :--- |
| **Aplikasi Privat di Balik Login (ERP, Admin, Tools Internal)** | **Pilihan Terbaik (Sederhana, Murah, Nol Server SSR)** | Berlebihan (*overkill*) jika 95% halaman bersifat privat dan butuh caching client dinamis. | Gunakan `RenderMode.Client` untuk rute internal, atau cukup CSR static build. |
| **E-Commerce / Media / Marketplace Publik (SEO & Mobile Conversion Tinggi)** | Buruk untuk SEO & LCP jaringan lambat. | **Sangat Unggul** (RSC memangkas bundle JS client, Streaming Suspense & Edge/ISR sangat matang). | **Kompetitif** di v19+ berkat Hybrid Rendering + `@defer` Incremental Hydration + Event Replay. |
| **Risiko Kompleksitas Operasional** | Paling rendah (file statis di CDN/Nginx). | Tinggi: tim wajib paham batas Server/Client Component, caching Next.js, dan runtime Node/Edge. | Sedang–Tinggi: tim wajib menjaga kode aman dari akses `window`/`document` di server (`afterNextRender`). |

---

## 7. Cek Pemahaman & Mini-Challenge

1. **Hydration Cost**: Jelaskan mengapa memindahkan komponen statis berat (misalnya renderer artikel Markdown dengan library `marked` + `highlight.js`) ke **React Server Component** di Next.js atau membungkus widget bawah layar dengan **`@defer (hydrate on viewport)`** di Angular v19 langsung memperbaiki metrik **INP** dan **Total Blocking Time (TBT)** di perangkat mobile.
2. **SSR Double Fetch**: Mengapa aplikasi Angular SSR tanpa `TransferState` (atau React SSR tanpa hidrasi cache TanStack Query) menembak endpoint `/api/products/123` **dua kali** — sekali di server Node.js dan sekali lagi sepersekian detik kemudian di browser?
3. **Mini-Challenge (Bridge ke [Lab 8](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Ambil sebuah daftar produk berisi 10.000 item dengan gambar dan tombol filter teks. Optimalkan agar: (a) hanya ~15 item yang dirender di DOM menggunakan *Virtualization*, (b) input pencarian tidak pernah lag (*INP < 100ms*), dan (c) gambar produk memiliki dimensi eksplisit agar *CLS = 0*.

---

[Daftar Isi](../README.md) | [← Bab 13: Styling, Design System & Accessibility](./13-styling-design-system-dan-accessibility.md) | [Bab Berikutnya: Authentication, Authorization & Security →](../04-keamanan-kualitas-dan-enterprise/15-authentication-authorization-dan-frontend-security.md)
