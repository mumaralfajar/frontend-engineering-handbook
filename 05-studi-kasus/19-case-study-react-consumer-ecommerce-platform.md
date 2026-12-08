# Bab 19: Studi Kasus React — Consumer E-Commerce & Editorial Platform (NusaMarket)

> **Bagian:** 05 — Studi Kasus Arsitektur & Perbandingan Keputusan | **Level:** Architect | **Prasyarat:** [Bab 11](../03-state-data-dan-rendering/11-state-management-dan-arsitektur-data.md)–[Bab 18](../04-keamanan-kualitas-dan-enterprise/18-enterprise-scale-monorepo-microfrontends-dan-devops.md) | **Estimasi Baca:** 55 menit

[Daftar Isi](../README.md) | [← Bab 18: Enterprise Scale, Monorepo & DevOps](../04-keamanan-kualitas-dan-enterprise/18-enterprise-scale-monorepo-microfrontends-dan-devops.md) | [Bab Berikutnya: Studi Kasus Angular — Enterprise Banking & ERP Portal →](./20-case-study-angular-enterprise-banking-erp-portal.md)

---

## 1. Konteks Bisnis & Persyaratan Arsitektur *NusaMarket*

**NusaMarket** adalah platform *Consumer E-Commerce & Editorial Commerce* berskala tinggi yang menjual produk kurasi lokal dan artikel gaya hidup. Karakteristik domain dan bebannya:
- **Trafik Publik & SEO Kritis**: 70% pengunjung datang dari Google Search dan media sosial via smartphone kelas menengah di jaringan 4G tidak stabil. *Time-to-First-Byte (TTFB)* dan *Largest Contentful Paint (LCP)* berdampak langsung pada rasio konversi.
- **Lonjakan Flash Sale**: 50.000+ *concurrent users* saat promo jam 12:00 memaksa caching CDN/ISR agresif di halaman katalog, sambil menjaga stok & harga tetap akurat secara *real-time* di keranjang dan checkout.
- **Checkout Aman & Idempoten**: Form pengiriman multi-langkah + kode promo + pemilihan metode pembayaran + pemantauan status pembayaran real-time via Server-Sent Events (SSE).
- **Profil Tim**: 10 frontend engineers berfokus pada kecepatan eksperimen produk, A/B testing editorial, dan visual brand unik.

---

## 2. Architecture Decision Record (ADR): Mengapa Stack React 19 + Next.js App Router?

| Keputusan Stack | Pilihan Final | Alasan Arsitektural | Trade-off yang Diterima |
| :--- | :--- | :--- | :--- |
| **Framework & Rendering** | **React 19 + Next.js App Router (RSC + Streaming + ISR)** | *React Server Components* menjaga bundle JS halaman produk tetap tipis (komponen deskripsi, SEO, markdown editorial berjalan 100% di server tanpa dikirim ke browser). `Suspense` Streaming + `revalidateTag` sangat matang untuk flash sale. | Tim wajib disiplin memahami batas `'use client'` dan mekanisme caching Next.js agar tidak terjadi kebocoran data sesi antar pengguna di cache bersama. |
| **Server State vs Client State** | **TanStack Query** (client live data: stok/ulasan/alamat) + **Zustand** (keranjang & UI drawer) | Pemisahan bersih antara data server yang butuh revalidasi (`staleTime` singkat saat flash sale) dengan state keranjang persisten di client. | Dua library berbeda harus dipahami tim, tetapi jauh lebih ringan daripada Redux penuh. |
| **Forms & Validasi** | **React Hook Form + Zod** + **React 19 Server Actions** | Schema Zod dipakai bersama di validasi form client dan Server Action checkout (*single source of truth*). | Validasi lintas sistem tetap wajib dilakukan ulang di backend Order Service. |
| **Styling & Design System** | **Tailwind CSS v4 + Radix UI / shadcn/ui** | Identitas merek *NusaMarket* sangat kustom; model *copy-owned* shadcn/ui memberi kontrol 100% atas CSS, bundle size, dan A11y tanpa melawan CSS vendor. | Butuh pemeliharaan komponen internal di Storybook. |

---

## 3. Diagram Arsitektur Sistem End-to-End

```mermaid
flowchart TD
    U["Mobile & Desktop Browser"] --> CDN["Edge CDN + WAF (Static Assets & ISR Cache)"]
    CDN --> MW["Next.js Edge Middleware (A/B Flag & Geo Currency)"]
    MW --> RSC["Next.js App Router BFF / RSC Runtime (Node.js)"]

    RSC -->|"GET Katalog Cached (ISR Tag)"| CAT["Catalog & Editorial Service + Redis"]
    RSC -->|"GET Live Search"| SRCH["Meilisearch / Elasticsearch"]
    U -->|"POST Checkout + Idempotency-Key"| RSC
    RSC -->|"Forward Auth + Validasi Server"| ORD["Order & Inventory Service"]
    ORD --> PAY["Payment Gateway (QRIS / VA)"]
    PAY -. "Webhook" .-> ORD
    ORD -. "Internal Payment Events" .-> RSC
    RSC -. "SSE Payment Status Stream" .-> U
    U -. "Errors & Web Vitals" .-> OBS["Sentry + OpenTelemetry"]
```

---

## 4. Struktur Folder & Peta Batas RSC vs Client Components

```text
src/
├── app/
│   ├── (storefront)/
│   │   ├── page.tsx                            # RSC (SSG + ISR 300s)
│   │   ├── products/[slug]/
│   │   │   ├── page.tsx                        # RSC (ISR + Suspense Streaming)
│   │   │   └── loading.tsx                     # Streaming skeleton instan
│   │   └── checkout/page.tsx                   # Dynamic SSR (Force-dynamic privat)
│   └── api/payments/[orderId]/events/route.ts  # BFF SSE Proxy endpoint
├── features/
│   ├── catalog/
│   │   └── ui/
│   │       ├── LiveStockIndicator.tsx          # "use client" TanStack Query
│   │       └── ProductReviewsStream.tsx        # RSC async streaming child
│   ├── cart/
│   │   ├── model/useCartStore.ts               # "use client" Zustand store
│   │   ├── ui/AddToCartButton.tsx              # "use client" Leaf interactive island
│   │   └── ui/CartDrawer.tsx                   # "use client" Radix Dialog
│   └── checkout/
│       ├── model/checkout.schema.ts            # Shared Zod schema (Server & Client!)
│       ├── api/placeOrder.action.ts            # "use server" Server Action
│       ├── ui/PaymentStatusMonitor.tsx         # "use client" BFF EventSource SSE listener
│       └── ui/CheckoutWizard.tsx               # "use client" RHF + Checkout steps
└── shared/
    ├── ui/                                     # Design system (Button, Input, Modal)
    └── telemetry/                              # Sentry + OTel traceparent wrapper
```

---

## 5. Deep Walkthrough Kode Inti Production

### 5.1 Streaming SSR + ISR Product Detail Page & Live Stock Island

Perhatikan bagaimana halaman produk me-render 80% HTML sebagai **React Server Component (Zero Client JS)**, lalu mengalirkan bagian ulasan & stok live secara paralel lewat `<Suspense>` agar **LCP tidak tertahan**.

```tsx
// src/app/(storefront)/products/[slug]/page.tsx
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddToCartButton } from "@/features/cart/ui/AddToCartButton";
import { LiveStockIndicator } from "@/features/catalog/ui/LiveStockIndicator";
import { ProductReviewsStream } from "@/features/catalog/ui/ProductReviewsStream";

interface ProductCore {
  id: string;
  slug: string;
  name: string;
  priceIDR: number;
  heroImageUrl: string;
  editorialHtmlSanitized: string;
}

async function getProductCore(slug: string): Promise<ProductCore | null> {
  const res = await fetch(`${process.env.CATALOG_API_URL}/products/${slug}`, {
    // Revalidasi cache per-produk via tag saat admin atau webhook mengubah harga!
    next: { revalidate: 120, tags: [`product:${slug}`] },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Gagal mengambil data produk");
  return res.json();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductCore(slug);
  if (!product) return { title: "Produk Tidak Ditemukan | NusaMarket" };
  return {
    title: `${product.name} | NusaMarket`,
    openGraph: { images: [product.heroImageUrl] },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductCore(slug);
  if (!product) notFound();

  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <div className="grid gap-8 md:grid-cols-2">
        <img
          src={product.heroImageUrl}
          alt={product.name}
          width={640}
          height={640}
          fetchPriority="high"
          className="aspect-square w-full rounded-xl object-cover"
        />
        {/* Di Next.js produksi nyata, pertimbangkan next/image `<Image priority ... />` untuk auto-AVIF/WebP & srcset */}
        <div>
          <h1 className="text-3xl font-bold">{product.name}</h1>
          <p className="mt-2 text-2xl font-semibold">
            Rp {product.priceIDR.toLocaleString("id-ID")}
          </p>

          {/* Stok flash sale TIDAK boleh di-cache ISR! Di-fetch fresh di island client */}
          <LiveStockIndicator productId={product.id} />

          {/* `displayPriceIDR` hanya untuk pratinjau UI keranjang; total resmi tetap dihitung Server Action */}
          <AddToCartButton
            productId={product.id}
            name={product.name}
            displayPriceIDR={product.priceIDR}
          />
        </div>
      </div>

      {/* Konten editorial sudah disanitasi ketat via allowlist di backend/RSC sebelum dirender */}
      <section
        className="prose mt-10 max-w-none"
        dangerouslySetInnerHTML={{ __html: product.editorialHtmlSanitized }}
      />

      {/* Streaming SSR: Ulasan pelanggan tidak memblokir First Paint & LCP */}
      <section className="mt-12">
        <Suspense fallback={<div aria-busy="true">Memuat ulasan terverifikasi...</div>}>
          <ProductReviewsStream productId={product.id} />
        </Suspense>
      </section>
    </article>
  );
}
```

### 5.2 Optimistic Cart + Live Stock Sync (Zustand + TanStack Query + 409 Rollback)

```tsx
// src/features/catalog/ui/LiveStockIndicator.tsx
"use client";

import { useQuery } from "@tanstack/react-query";

export function LiveStockIndicator({ productId }: { productId: string }) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["live-stock", productId],
    queryFn: async ({ signal }) => {
      const res = await fetch(`/api/inventory/${productId}`, { signal });
      if (!res.ok) throw new Error(`Gagal cek stok (${res.status})`);
      return (await res.json()) as { availableStock: number };
    },
    staleTime: 5_000, // Segar hanya 5 detik selama promo flash sale!
    refetchOnWindowFocus: true,
  });

  if (isLoading) {
    return <p className="text-sm text-slate-500">Memeriksa ketersediaan stok...</p>;
  }
  if (isError || !data) {
    return (
      <div role="alert" className="flex items-center gap-2 text-sm text-amber-700">
        <span>Status stok sementara tidak dapat dimuat.</span>
        <button type="button" onClick={() => void refetch()} className="underline">
          Coba lagi
        </button>
      </div>
    );
  }
  if (data.availableStock <= 0) {
    return <p role="status" className="text-sm font-medium text-red-600">Stok habis</p>;
  }
  return (
    <p role="status" className="text-sm font-medium text-emerald-700">
      Tersisa {data.availableStock} unit siap kirim
    </p>
  );
}
```

```typescript
// src/features/cart/model/useCartStore.ts
"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  productId: string;
  name: string;
  displayPriceIDR: number;
  qty: number;
}

interface CartStoreState {
  items: CartItem[];
  addOrIncrement: (item: Omit<CartItem, "qty">) => CartItem[];
  restoreSnapshot: (snapshot: CartItem[]) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartStoreState>()(
  persist(
    (set, get) => ({
      items: [],
      addOrIncrement: (incoming) => {
        const previous = get().items;
        const exists = previous.find((i) => i.productId === incoming.productId);
        const next = exists
          ? previous.map((i) =>
              i.productId === incoming.productId ? { ...i, qty: i.qty + 1 } : i
            )
          : [...previous, { ...incoming, qty: 1 }];
        set({ items: next });
        return previous; // Kembalikan snapshot agar caller bisa rollback atomik jika API 409!
      },
      restoreSnapshot: (snapshot) => set({ items: snapshot }),
      clearCart: () => set({ items: [] }),
    }),
    { name: "nusamarket-cart-v1" }
  )
);
```

```tsx
// src/features/cart/ui/AddToCartButton.tsx
"use client";

import { useState } from "react";
import { useCartStore } from "../model/useCartStore";

export function AddToCartButton({
  productId,
  name,
  displayPriceIDR,
}: {
  productId: string;
  name: string;
  displayPriceIDR: number;
}) {
  const addOrIncrement = useCartStore((s) => s.addOrIncrement);
  const restoreSnapshot = useCartStore((s) => s.restoreSnapshot);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  async function handleAddToCart(): Promise<void> {
    if (isSyncing) return;
    setErrorMsg(null);
    const snapshot = addOrIncrement({ productId, name, displayPriceIDR });
    setIsSyncing(true);

    try {
      const res = await fetch("/api/cart/reserve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, qtyDelta: 1 }),
      });
      if (res.status === 409) {
        restoreSnapshot(snapshot);
        setErrorMsg("Stok baru saja habis dibeli pelanggan lain.");
        return;
      }
      if (!res.ok) {
        restoreSnapshot(snapshot);
        setErrorMsg("Gagal memperbarui keranjang. Silakan coba lagi.");
      }
    } catch {
      restoreSnapshot(snapshot);
      setErrorMsg("Koneksi terputus saat menambahkan barang.");
    } finally {
      setIsSyncing(false);
    }
  }

  return (
    <div className="mt-4 space-y-2">
      <button
        type="button"
        disabled={isSyncing}
        onClick={() => void handleAddToCart()}
        className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60"
      >
        {isSyncing ? "Menambahkan..." : "Tambah ke Keranjang"}
      </button>
      {errorMsg && (
        <p role="alert" className="text-sm text-red-600">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
```

### 5.3 Multi-Step Checkout: Zod Shared Schema, Server Action Aman & Payment SSE

```ts
// src/features/checkout/model/checkout.schema.ts
import { z } from "zod";

export const checkoutSchema = z.object({
  idempotencyKey: z.string().uuid(),
  recipientName: z.string().min(3, "Nama penerima minimal 3 karakter"),
  phone: z.string().regex(/^08\d{8,12}$/, "Gunakan format nomor HP Indonesia (08...)"),
  address: z.string().min(10, "Alamat pengiriman terlalu singkat"),
  paymentMethod: z.enum(["QRIS", "VIRTUAL_ACCOUNT"]),
  items: z
    .array(z.object({ productId: z.string(), qty: z.number().int().min(1).max(20) }))
    .min(1, "Keranjang kosong"),
});

export type CheckoutPayload = z.infer<typeof checkoutSchema>;
```

```ts
// src/features/checkout/api/placeOrder.action.ts
"use server";

import { revalidateTag } from "next/cache";
import { getServerSession } from "@/shared/auth/session.server";
import { checkoutSchema, type CheckoutPayload } from "../model/checkout.schema";

export type PlaceOrderResult =
  | { ok: true; orderId: string }
  | { ok: false; message: string };

export async function placeOrderAction(rawInput: CheckoutPayload): Promise<PlaceOrderResult> {
  // 1. Server Action adalah public HTTP POST endpoint: WAJIB cek sesi & validasi skema!
  const session = await getServerSession();
  if (!session) {
    return { ok: false, message: "Silakan login terlebih dahulu untuk checkout." };
  }

  const parsed = checkoutSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Data checkout tidak valid." };
  }

  try {
    const res = await fetch(`${process.env.ORDER_API_URL}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.accessToken}`,
        "Idempotency-Key": parsed.data.idempotencyKey,
      },
      // Hanya kirim productId + qty; harga resmi dihitung penuh di Order Service!
      body: JSON.stringify({ ...parsed.data, userId: session.user.id }),
      cache: "no-store",
    });

    if (!res.ok) {
      return { ok: false, message: "Pesanan ditolak atau stok tidak mencukupi." };
    }

    const created = (await res.json()) as { orderId: string };
    revalidateTag(`cart:${session.user.id}`);
    return { ok: true, orderId: created.orderId };
  } catch {
    return { ok: false, message: "Layanan order sedang sibuk. Coba sesaat lagi." };
  }
}
```

```tsx
// src/features/checkout/ui/PaymentStatusMonitor.tsx
"use client";

import { useEffect, useState } from "react";

type PaymentStatus = "WAITING" | "PAID" | "EXPIRED";

function parsePaymentStatus(rawData: string): PaymentStatus | null {
  try {
    const parsed = JSON.parse(rawData) as unknown;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "status" in parsed &&
      (parsed.status === "WAITING" || parsed.status === "PAID" || parsed.status === "EXPIRED")
    ) {
      return parsed.status;
    }
    return null;
  } catch {
    return null;
  }
}

export function PaymentStatusMonitor({ orderId }: { orderId: string }) {
  // Ikat state ke orderId agar pergantian orderId otomatis mereset tampilan secara sinkron
  const [state, setState] = useState<{
    forOrderId: string;
    status: PaymentStatus;
    streamClosed: boolean;
  }>({ forOrderId: orderId, status: "WAITING", streamClosed: false });

  useEffect(() => {
    const eventSource = new EventSource(`/api/payments/${encodeURIComponent(orderId)}/events`);

    eventSource.onmessage = (event) => {
      const nextStatus = parsePaymentStatus(String(event.data));
      if (!nextStatus) return;

      setState({ forOrderId: orderId, status: nextStatus, streamClosed: false });
      if (nextStatus !== "WAITING") {
        eventSource.close();
      }
    };

    eventSource.onerror = () => {
      // EventSource otomatis reconnect saat transient drop; tangani jika server menutup permanen (CLOSED)
      if (eventSource.readyState === EventSource.CLOSED) {
        setState((prev) => ({
          forOrderId: orderId,
          status: prev.forOrderId === orderId ? prev.status : "WAITING",
          streamClosed: true,
        }));
      }
    };

    return () => eventSource.close();
  }, [orderId]);

  const status = state.forOrderId === orderId ? state.status : "WAITING";
  const streamClosed = state.forOrderId === orderId ? state.streamClosed : false;

  return (
    <div role="status" aria-live="polite" className="rounded-lg border p-4">
      {streamClosed && status === "WAITING" && (
        <p className="text-amber-700">Koneksi pemantau pembayaran terputus. Muat ulang halaman untuk cek status.</p>
      )}
      {!streamClosed && status === "WAITING" && "Menunggu konfirmasi pembayaran QRIS..."}
      {status === "PAID" && "Pembayaran diterima! Pesanan sedang disiapkan."}
      {status === "EXPIRED" && "Batas waktu pembayaran habis. Silakan buat pesanan baru."}
    </div>
  );
}
```

---

## 6. Performance Budget, Keamanan & Quality Governance

| Pilar | Target / Kontrol Konkret *NusaMarket* |
| :--- | :--- |
| **Performance Budget (Mobile 4G)** | **LCP ≤ 1.8s**, **INP ≤ 150ms**, **CLS ≤ 0.05**; initial client JS per halaman produk **≤ 120 KB (gzip)** berkat RSC + lazy loading Radix/checkout. |
| **Keamanan Transaksi** | **Idempotency-Key UUID** per sesi checkout (mencegah double charge bila jaringan putus dan user klik ulang); Server Action **tidak pernah membaca harga dari client payload**, selalu menghitung ulang harga resmi dari Catalog Service; sanitasi allowlist pada HTML editorial; BFF `HttpOnly` cookie session. |
| **Testing & CI Pipeline** | Unit test Zod schema & pricing utils (Vitest) → Integration test Cart & Checkout form (RTL + MSW) → E2E kritis Search-to-Checkout & Lighthouse CI budget gate pada setiap PR di GitHub Actions. |

---

## 7. Anti-Pattern (Bad) vs Production Best Practice (Good)

```ts
// BAD: Percaya pada total harga yang dikirim dari browser di Server Action checkout!
// Penyerang dapat memodifikasi request body `totalPriceIDR: 100`!
export async function submitOrderBad(clientPayload: { items: any[]; totalPriceIDR: number }) {
  return fetch(`${process.env.ORDER_API_URL}/orders`, { method: "POST", body: JSON.stringify(clientPayload) });
}

// GOOD: Server Action memvalidasi sesi + schema Zod (hanya productId & qty), lalu server menghitung harga resmi!
export async function submitOrderGood(rawInput: CheckoutPayload) {
  const session = await getServerSession();
  if (!session) return { ok: false as const, message: "Unauthorized" };
  const parsed = checkoutSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false as const, message: "Invalid input" };
  return placeOrderAction(parsed.data); // Harga dihitung ulang oleh Order Service dari database katalog
}
```

---

## 8. Legacy Bridge Note

Jika *NusaMarket* dulunya dibangun memakai Next.js **Pages Router (`pages/products/[slug].tsx`)** dengan `getStaticProps({ revalidate: 120 })` + `Redux` lama:
- Kamu tetap bisa mempertahankan Pages Router untuk halaman lama, dan memigrasikan halaman paling penting bagi SEO/LCP (`products/[slug]`) terlebih dahulu ke **App Router (`app/`)** secara berdampingan (*incremental migration*).

---

## 9. Cek Pemahaman & Mini-Challenge

1. **Cache Safety**: Mengapa `LiveStockIndicator` pada halaman produk *NusaMarket* tidak boleh dirender di dalam `ProductDetailPage` yang memakai `revalidate: 120`, dan bagaimana `<Suspense>` atau client island menjaga stok tetap akurat saat *flash sale*?
2. **Idempotency**: Apa yang terjadi jika pengguna menekan tombol "Bayar Sekarang" di lift dengan sinyal putus-nyambung tanpa `idempotencyKey`?
3. **Mini-Challenge**: Tambahkan logika rollback otomatis di `AddToCartButton` jika pengecekan stok ke backend saat klik mengembalikan `409 Conflict (Stok Habis)` setelah state Zustand terlanjur bertambah secara optimistik.

---

[Daftar Isi](../README.md) | [← Bab 18: Enterprise Scale, Monorepo & DevOps](../04-keamanan-kualitas-dan-enterprise/18-enterprise-scale-monorepo-microfrontends-dan-devops.md) | [Bab Berikutnya: Studi Kasus Angular — Enterprise Banking & ERP Portal →](./20-case-study-angular-enterprise-banking-erp-portal.md)
