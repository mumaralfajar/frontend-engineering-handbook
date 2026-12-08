# Bab 12: Integrasi API, Realtime & Backend

> **Bagian:** 03 — State, Data Layer, UI & Rendering Lanjut | **Level:** Menengah → Architect | **Prasyarat:** [Bab 10](../02-core-side-by-side/10-asynchronous-programming-dan-rxjs-vs-async.md), [Bab 11](./11-state-management-dan-arsitektur-data.md) | **Estimasi Baca:** 55 menit

[Daftar Isi](../README.md) | [← Bab 11: State Management & Arsitektur Data](./11-state-management-dan-arsitektur-data.md) | [Bab Berikutnya: Styling, Design System & Accessibility →](./13-styling-design-system-dan-accessibility.md)

---

## Frontend Bukan Pulau Terisolasi: Kontrak Data, Caching & Realtime

Aplikasi production berkomunikasi terus-menerus dengan backend (NestJS/Node.js, Go, Java Spring, GraphQL, atau BaaS seperti Firebase/Supabase). Kesalahan integrasi di lapisan ini menyebabkan tiga masalah klasik:
1. **Tight Coupling dengan DTO Backend**: Mengubah nama 1 kolom di API merusak 30 komponen UI.
2. **Permintaan Jaringan Redundan & UI Berkedip**: Mengulang fetch setiap pindah tab tanpa caching atau salah menangani *optimistic update rollback*.
3. **Kegagalan Realtime & Overload**: WebSocket terputus diam-diam saat koneksi mobile drop, atau UI membeku saat menerima 200 pesan WebSocket per detik.

```mermaid
flowchart LR
    BE["Backend Services (REST OpenAPI / GraphQL / WS)"]
    BFF["Backend-for-Frontend / API Gateway (Opsional)"]
    ACL["Anti-Corruption Layer (DTO Mapper + RFC 7807 Error Parser)"]
    CACHE["Data Layer (React: TanStack Query / Angular: HttpClient + Interceptors + httpResource)"]
    UI["Komponen UI (Domain Model Murni)"]

    BE --> BFF --> ACL --> CACHE --> UI
```

---

## 1. Kontrak API, Anti-Corruption Layer (ACL) & RFC 7807

### 1.1 OpenAPI Codegen & DTO-to-Domain Mapping

Jangan pernah mengetik ulang ratusan interface DTO backend secara manual. Gunakan **`openapi-typescript`** atau **`orval`** untuk meng-generate tipe TypeScript langsung dari spesifikasi OpenAPI/Swagger backend di CI, lalu lewatkan melalui fungsi **Mapper (Anti-Corruption Layer)**:

```typescript
// order.mapper.ts — Mengisolasi perubahan skema backend dari komponen UI!
export interface OrderDto {
  order_id: string;
  grand_total_cents: number;
  created_at_iso: string;
  order_status: "NEW" | "PAID" | "CANCELLED";
}

export interface OrderDomainModel {
  id: string;
  totalIDR: number;
  createdAt: Date;
  status: "NEW" | "PAID" | "CANCELLED";
}

export function mapOrderDtoToDomain(dto: OrderDto): OrderDomainModel {
  return {
    id: dto.order_id,
    totalIDR: dto.grand_total_cents / 100,
    createdAt: new Date(dto.created_at_iso),
    status: dto.order_status,
  };
}
```

### 1.2 Standardisasi Error API: RFC 7807 (Problem Details)

Biasakan backend mengembalikan error terstruktur sesuai **RFC 7807 / RFC 9457** (`application/problem+json`) agar frontend punya satu parser error konsisten:

```typescript
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  traceId?: string;
  errors?: Record<string, string[]>; // Validation errors per field form!
}
```

---

## 2. REST & Server State Caching Side-by-Side

### 2.1 Implementasi React 19+: TanStack Query (Deduplication, Caching & Optimistic Rollback)

**TanStack Query** adalah standar de facto server-state di React. Ia otomatis melakukan *request deduplication* (jika 3 komponen meminta query key yang sama secara bersamaan, hanya 1 HTTP request yang dikirim), mengelola `staleTime` (kapan data dianggap segar) vs `gcTime` (kapan cache dihapus dari memori), retry eksponensial, dan *optimistic update* lengkap dengan rollback.

```tsx
// useToggleFavorite.ts — TanStack Query Optimistic Update dengan Rollback Aman
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mapOrderDtoToDomain, type OrderDomainModel, type OrderDto } from "./order.mapper";

export const orderKeys = {
  all: ["orders"] as const,
  detail: (id: string) => ["orders", id] as const,
};

export function useOrderDetail(orderId: string) {
  return useQuery({
    queryKey: orderKeys.detail(orderId),
    queryFn: async ({ signal }): Promise<OrderDomainModel> => {
      const res = await fetch(`/api/orders/${orderId}`, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const dto = (await res.json()) as OrderDto;
      return mapOrderDtoToDomain(dto);
    },
    staleTime: 30_000, // Selama 30 detik tidak akan refetch ulang saat pindah halaman balik
  });
}

export function useCancelOrderMutation(orderId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/orders/${orderId}/cancel`, { method: "POST" });
      if (!res.ok) throw new Error("Gagal membatalkan pesanan");
    },
    // 1. Optimistic Update: ubah cache secara instan sebelum respons server tiba
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: orderKeys.detail(orderId) });
      const previousOrder = queryClient.getQueryData<OrderDomainModel>(orderKeys.detail(orderId));

      if (previousOrder) {
        queryClient.setQueryData<OrderDomainModel>(orderKeys.detail(orderId), {
          ...previousOrder,
          status: "CANCELLED",
        });
      }
      return { previousOrder };
    },
    // 2. Rollback jika server gagal!
    onError: (_err, _vars, context) => {
      if (context?.previousOrder) {
        queryClient.setQueryData(orderKeys.detail(orderId), context.previousOrder);
      }
    },
    // 3. Selalu sinkronkan ulang kebenaran dari server setelah selesai
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
    },
  });
}
```

### 2.2 Implementasi Angular v19+: `HttpClient`, `HttpInterceptorFn`, `httpResource()` & TanStack Query Angular

Angular menyediakan **`HttpClient`** terintegrasi dengan arsitektur pipeline middleware (**`HttpInterceptorFn`**) yang sangat elegan untuk menyisipkan header `Authorization`, *correlation ID*, logging, dan normalisasi error RFC 7807 di satu titik terpusat.

```typescript
// correlation-error.interceptor.ts — Functional HTTP Interceptor Angular v19+
import { HttpErrorResponse, type HttpInterceptorFn } from "@angular/common/http";
import { catchError, throwError } from "rxjs";

export const apiStandardInterceptor: HttpInterceptorFn = (req, next) => {
  const enrichedReq = req.clone({
    setHeaders: {
      "X-Request-Id": crypto.randomUUID(),
    },
  });

  return next(enrichedReq).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        // Normalisasi error ke kontrak ProblemDetails agar seluruh komponen konsisten
        const detail = err.error?.detail ?? `Terjadi kesalahan jaringan (${err.status})`;
        return throwError(() => new Error(detail));
      }
      return throwError(() => err);
    })
  );
};
```

```typescript
// app.config.ts — Daftarkan interceptor & gunakan Fetch backend modern (ramah SSR!)
import { provideHttpClient, withFetch, withInterceptors } from "@angular/common/http";
import { apiStandardInterceptor } from "./correlation-error.interceptor";

// Di providers:
provideHttpClient(
  withFetch(),
  withInterceptors([apiStandardInterceptor])
);
```

```typescript
// order-detail.service.ts — Menggabungkan HttpClient + ACL Mapper + `httpResource` / RxJS
import { HttpClient, httpResource } from "@angular/common/http";
import { Injectable, inject, type Signal } from "@angular/core";
import { map } from "rxjs";
import { mapOrderDtoToDomain, type OrderDto } from "./order.mapper";

@Injectable({ providedIn: "root" })
export class OrdersApiService {
  private readonly http = inject(HttpClient);

  // Cara 1: Reactive httpResource() (Angular v19.2+) untuk GET deklaratif berbasis Signal!
  createOrderResource(orderId: Signal<string>) {
    return httpResource<OrderDto>(() => `/api/orders/${orderId()}`);
  }

  // Cara 2: HttpClient Observable klasik dengan ACL mapping (atau gabung @tanstack/angular-query-experimental)
  getOrder(orderId: string) {
    return this.http
      .get<OrderDto>(`/api/orders/${orderId}`)
      .pipe(map(mapOrderDtoToDomain));
  }
}
```

> **Tip Arsitektur Angular**: Jika aplikasi Angular kamu membutuhkan *stale-while-revalidate caching*, *window focus refetching*, dan *optimistic cache invalidation* layaknya React, kamu dapat menginstal **`@tanstack/angular-query-experimental`** yang berjalan mulus dengan `injectQuery` berbasis Signals!

---

## 3. GraphQL, Realtime (WebSocket & SSE) & Pola Backend-for-Frontend (BFF)

### 3.1 GraphQL (Apollo Client / urql)

- **Keunggulan**: Klien hanya meminta field yang dibutuhkan (menghindari *over-fetching* di mobile), *strongly-typed schema*, dan **normalized cache** (mengupdate 1 objek `User:42` otomatis memperbarui seluruh query yang menampilkannya).
- **Trade-off**: Kompleksitas caching HTTP/CDN jauh lebih sulit (umumnya request `POST`), risiko query mahal (N+1 di backend), dan bundle client lebih besar dibanding `fetch`/TanStack Query ringan.

### 3.2 WebSocket vs Server-Sent Events (SSE)

```mermaid
flowchart LR
    subgraph WS["WebSocket (Full-Duplex / 2 Arah)"]
        W_C["Browser Client"] <-->|"Pesan Biner/JSON Dua Arah + Heartbeat"| W_S["WS Server"]
    end
    subgraph SSE["Server-Sent Events (1 Arah Server -> Client via HTTP)"]
        S_C["Browser Client"] <--|"EventSource / fetch ReadableStream (Auto Reconnect)"| S_S["HTTP Stream Endpoint"]
    end
```

1. **WebSocket (Chat, Trading Ledger, Kolaborasi Live)**:
   - Wajib memiliki **Heartbeat (Ping/Pong)** untuk mendeteksi koneksi zombie.
   - Wajib menerapkan **Exponential Backoff + Jitter** saat reconnect agar ribuan client yang terputus bersamaan tidak melakukan *DDoS* (*Thundering Herd*) saat server pulih.
   - Di React, bungkus WebSocket di dalam service/custom hook non-render dan salurkan ke Zustand/TanStack Query cache; di Angular, gunakan `webSocket()` dari `rxjs/webSocket` + `retry({ delay })` + `bufferTime(200)` agar update ribuan tick tidak membanjiri Change Detection!
2. **Server-Sent Events / Streaming HTTP (Notifikasi, Status Pembayaran, AI Token Streaming)**:
   - Berjalan di atas HTTP standar (ramah firewall/proxy korporat dan HTTP/2 multiplexing).
   - Native `EventSource` otomatis reconnect tetapi tidak mendukung custom `Authorization` header — untuk endpoint terproteksi JWT, gunakan `fetch` + `ReadableStream` atau `@microsoft/fetch-event-source` (atau kirim via cookie di arsitektur BFF).

### 3.3 Pola Backend-for-Frontend (BFF) & Integrasi Backend Ekosistem

- **Backend-for-Frontend (BFF)**: Lapisan server tipis (biasanya Node/NestJS, Next.js Route Handlers, atau Go) yang khusus melayani frontend web. Tugas BFF: menggabungkan beberapa panggilan microservice agar frontend tidak mengalami *waterfall*, menyembunyikan secret API key pihak ketiga, melakukan transformasi payload khusus UI, dan memegang session/token OAuth2 di `HttpOnly` cookie!
- **Integrasi Backend Umum**:
  - **NestJS / Spring Boot / Go**: Gunakan spesifikasi **OpenAPI** untuk generate klien TypeScript di frontend agar skema DTO tidak pernah melenceng.
  - **tRPC** (khusus full-stack TypeScript monorepo dengan React/Next.js atau Angular): *End-to-end type safety* langsung dari fungsi router backend tanpa langkah codegen.
  - **BaaS (Firebase / Supabase)**: Selalu bungkus SDK Firebase/Supabase di dalam **Repository/Adapter Layer** — jangan pernah memanggil `supabase.from('orders')` langsung di dalam komponen JSX atau template Angular agar vendor bisa diganti dan mudah di-mock saat testing.

---

## 4. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Reconnect WebSocket Tanpa Backoff & Mengakses SDK Backend Langsung di Komponen

```typescript
// BAD: Reconnect langsung setiap 0ms (menghajar server saat restart!) & tanpa batas cleanup
function connectBad(url: string) {
  const ws = new WebSocket(url);
  ws.onclose = () => connectBad(url); // Infinite tight loop jika server down!
  return ws;
}

// GOOD: Exponential Backoff + Jitter + batas attempt & fungsi disconnect eksplisit
export function createResilientSocket(url: string, onMessage: (data: unknown) => void) {
  let ws: WebSocket | null = null;
  let attempt = 0;
  let manuallyClosed = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  function connect() {
    ws = new WebSocket(url);
    ws.onopen = () => {
      attempt = 0; // Reset backoff setelah koneksi sukses
    };
    ws.onmessage = (event) => onMessage(JSON.parse(String(event.data)));
    ws.onclose = () => {
      if (manuallyClosed) return;
      const baseDelay = Math.min(30_000, 1000 * 2 ** attempt);
      const jitter = Math.random() * 500;
      attempt += 1;
      reconnectTimer = setTimeout(connect, baseDelay + jitter);
    };
  }

  connect();

  return () => {
    manuallyClosed = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    ws?.close();
  };
}
```

### Kasus 2: Menggabungkan Raw `fetch` di `useEffect` Tanpa Cache atau Dedup

```tsx
// BAD (React): 4 widget yang butuh `/api/me` di satu halaman mengirim 4 HTTP request identik!
// Plus tidak ada caching saat pindah halaman balik dan rawan race condition.
useEffect(() => {
  fetch("/api/me").then((r) => r.json()).then(setUser);
}, []);

// GOOD (React): Bungkus dalam TanStack Query hook `useCurrentUser()` dengan staleTime sesuai kebutuhan.
```

---

## 5. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React Legacy**: Banyak proyek lama menggunakan Axios instance global dengan `useEffect` + state manual, atau Redux Thunks/Sagas hanya untuk memanggil REST endpoint. Ketika memodernisasi, pindahkan endpoint `GET` terlebih dahulu ke TanStack Query sambil mempertahankan Axios instance atau interceptor yang sudah ada.
- **Angular Legacy**: Codebase lama menggunakan **Class-based `HttpInterceptor`** (`implements HttpInterceptor`) yang didaftarkan via `HTTP_INTERCEPTORS` `multi: true` di `AppModule`, serta menggunakan XHR backend default alih-alih `withFetch()` (yang kini wajib direkomendasikan untuk SSR & Edge compatibility). Angular menyediakan fungsi helper `withInterceptorsFromDi()` untuk masa transisi jika interceptor lama belum dikonversi menjadi `HttpInterceptorFn`.

---

## 6. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Memilih Protokol API & Strategi Integrasi Backend

| Dimensi Keputusan | Pilihan A | Pilihan B | Rekomendasi & Konsekuensi |
| :--- | :--- | :--- | :--- |
| **REST + OpenAPI vs GraphQL** | **REST + OpenAPI Codegen** (TanStack Query / `HttpClient`) | **GraphQL** (Apollo / urql) | **Default pilih REST + OpenAPI** karena kompatibel sempurna dengan HTTP caching, CDN, error codes standar, dan *tooling* sederhana. Pilih **GraphQL** hanya jika aplikasi memiliki grafik relasi data sangat dalam dengan klien beragam (Web + Mobile + Partner) dan tim memiliki governance schema + query depth limit. |
| **Realtime 1-Arah vs 2-Arah** | **SSE (Server-Sent Events)** | **WebSocket** | Pilih **SSE** untuk notifikasi, status pembayaran, progress job, dan AI token streaming (lebih ringan, auto-reconnect bawaan, HTTP standar). Pilih **WebSocket** hanya jika butuh komunikasi dua arah berfrekuensi tinggi (chat, multiplayer, live order book). |
| **Direct Microservices vs BFF** | Client panggil banyak microservice langsung | **Backend-for-Frontend (BFF)** | Pilih **BFF** ketika token auth perlu diamankan via `HttpOnly` cookie, ada orkestrasi multi-microservice, atau perlu menyembunyikan API key eksternal; konsekuensinya ada tambahan satu layer layanan yang harus di-deploy dan di-scale. |

---

## 7. Cek Pemahaman & Mini-Challenge

1. **Optimistic Update Failure**: Pada mutation `useCancelOrderMutation` di atas, mengapa penting memanggil `queryClient.cancelQueries(...)` di dalam `onMutate` sebelum memanggil `setQueryData`? Apa yang terjadi jika langkah itu dilewati saat request GET sebelumnya kebetulan masih berjalan?
2. **Backpressure WebSocket**: Sebuah dashboard bursa menerima 150 pembaruan harga per detik lewat WebSocket. Bagaimana cara mencegah *frame drop* / layout thrashing di React dan di Angular?
3. **Mini-Challenge (Bridge ke [Lab 6](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Implementasikan fungsi ACL `mapInvoiceDtoToDomain` + RFC 7807 error parser yang dipakai bersama antara React TanStack Query hook dan Angular `HttpClient` service, lengkap dengan pengujian perilaku rollback saat server mengembalikan HTTP `409 Conflict`.

---

[Daftar Isi](../README.md) | [← Bab 11: State Management & Arsitektur Data](./11-state-management-dan-arsitektur-data.md) | [Bab Berikutnya: Styling, Design System & Accessibility →](./13-styling-design-system-dan-accessibility.md)
