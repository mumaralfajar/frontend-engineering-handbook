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
    ACL["Anti-Corruption Layer (DTO Mapper + RFC 9457 Error Parser)"]
    CACHE["Data Layer (React: TanStack Query / Angular: HttpClient + Interceptors + httpResource)"]
    UI["Komponen UI (Domain Model Murni)"]

    BE --> BFF --> ACL --> CACHE --> UI
```

---

## 1. Kontrak API, Anti-Corruption Layer (ACL) & RFC 9457

### 1.1 OpenAPI Codegen, Validasi Runtime & DTO-to-Domain Mapping

Jangan pernah mengetik ulang ratusan interface DTO backend secara manual. Gunakan **`openapi-typescript`** atau **`orval`** untuk meng-generate tipe TypeScript langsung dari spesifikasi OpenAPI/Swagger backend di CI, lalu validasi payload di boundary eksternal (mis. dengan Zod) sebelum meneruskannya lewat fungsi **Mapper (Anti-Corruption Layer)**:

```typescript
// order.mapper.ts — Validasi runtime + isolasi perubahan skema backend dari komponen UI!
import { z } from "zod";

export const orderDtoSchema = z.object({
  order_id: z.string(),
  // Rupiah (IDR) umumnya disimpan backend sebagai integer minor unit (1 IDR = 1 unit) agar bebas floating-point drift
  grand_total_idr: z.number().int().nonnegative(),
  created_at_iso: z.string().datetime(),
  order_status: z.enum(["NEW", "PAID", "CANCELLED"]),
});

export type OrderDto = z.infer<typeof orderDtoSchema>;

export interface OrderDomainModel {
  id: string;
  totalIDR: number;
  // Pertahankan ISO string di store/SSR TransferState (objek Date rusak saat JSON serialization); format saat render!
  createdAtIso: string;
  status: "NEW" | "PAID" | "CANCELLED";
}

export function mapOrderDtoToDomain(raw: unknown): OrderDomainModel {
  const dto = orderDtoSchema.parse(raw);
  return {
    id: dto.order_id,
    totalIDR: dto.grand_total_idr,
    createdAtIso: dto.created_at_iso,
    status: dto.order_status,
  };
}
```

### 1.2 Standardisasi Error API: RFC 9457 (Penerus RFC 7807 Problem Details)

Biasakan backend mengembalikan error terstruktur sesuai **RFC 9457 (penerus RFC 7807)** (`application/problem+json`) agar frontend punya satu parser error konsisten:

```typescript
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  traceId?: string;
  errors?: Record<string, string[]>; // Validation errors per field form!
}

export class ApiProblemError extends Error {
  constructor(public readonly problem: ProblemDetails) {
    super(problem.detail ?? problem.title);
    this.name = "ApiProblemError";
  }
}

export async function parseProblemDetails(res: Response): Promise<ApiProblemError> {
  try {
    const body = (await res.json()) as Partial<ProblemDetails>;
    return new ApiProblemError({
      type: body.type ?? "about:blank",
      title: body.title ?? `HTTP ${res.status}`,
      status: body.status ?? res.status,
      detail: body.detail,
      traceId: body.traceId,
      errors: body.errors,
    });
  } catch {
    return new ApiProblemError({ type: "about:blank", title: `HTTP ${res.status}`, status: res.status });
  }
}
```

---

## 2. REST & Server State Caching Side-by-Side

### 2.1 Implementasi React 19+: TanStack Query (Deduplication, Caching & Optimistic Rollback)

**TanStack Query** adalah standar de facto server-state di React. Ia otomatis melakukan *request deduplication* (jika 3 komponen meminta query key yang sama secara bersamaan, hanya 1 HTTP request yang dikirim), mengelola `staleTime` (kapan data dianggap segar) vs `gcTime` (kapan cache dihapus dari memori), retry eksponensial, dan *optimistic update* lengkap dengan rollback.

```tsx
// order-queries.ts — TanStack Query v5 dengan Smart Retry RFC 9457 & Optimistic Rollback Aman
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ApiProblemError,
  mapOrderDtoToDomain,
  parseProblemDetails,
  type OrderDomainModel,
} from "./order.mapper";

export const orderKeys = {
  all: ["orders"] as const,
  detail: (id: string) => ["orders", id] as const,
};

export function useOrderDetail(orderId: string) {
  return useQuery({
    queryKey: orderKeys.detail(orderId),
    enabled: Boolean(orderId), // Cegah fetch ke /api/orders/ jika orderId belum siap!
    queryFn: async ({ signal }): Promise<OrderDomainModel> => {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, { signal });
      if (!res.ok) throw await parseProblemDetails(res);
      return mapOrderDtoToDomain(await res.json());
    },
    // Jangan retry 3x pada error 4xx (400/401/404); hanya retry error jaringan/5xx!
    retry: (failureCount, err) =>
      err instanceof ApiProblemError ? err.problem.status >= 500 && failureCount < 2 : failureCount < 2,
    staleTime: 30_000,
  });
}

export function useCancelOrderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (orderId: string) => {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
      });
      if (!res.ok) throw await parseProblemDetails(res);
    },
    // 1. Optimistic Update: batalkan GET aktif lalu perbarui cache seketika
    onMutate: async (orderId) => {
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
    // 2. Rollback jika server gagal (mis. 409 Conflict)
    onError: (_err, orderId, context) => {
      if (context?.previousOrder) {
        queryClient.setQueryData(orderKeys.detail(orderId), context.previousOrder);
      }
    },
    // 3. Kembalikan Promise invalidation agar mutation.isPending menunggu sinkronisasi server selesai!
    onSettled: (_data, _err, orderId) => {
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) }),
        queryClient.invalidateQueries({ queryKey: orderKeys.all }),
      ]);
    },
  });
}
```

### 2.2 Implementasi Angular v19+: `HttpClient`, `HttpInterceptorFn`, `httpResource()` & TanStack Query Angular

Angular menyediakan **`HttpClient`** terintegrasi dengan arsitektur pipeline middleware (**`HttpInterceptorFn`**) untuk menyisipkan header `Authorization`, *correlation ID*, dan normalisasi error RFC 9457 di satu titik terpusat.

```typescript
// correlation-error.interceptor.ts — Functional HTTP Interceptor Angular v19+ (Scoped Origin & RFC 9457)
import { HttpErrorResponse, type HttpInterceptorFn } from "@angular/common/http";
import { catchError, throwError } from "rxjs";
import { ApiProblemError, type ProblemDetails } from "./order.mapper";

function generateRequestId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const apiStandardInterceptor: HttpInterceptorFn = (req, next) => {
  // Batasi header custom hanya untuk API internal agar tidak memicu CORS failure di domain pihak ketiga!
  const isInternalApi = req.url.startsWith("/api");
  const outgoingReq = isInternalApi
    ? req.clone({ setHeaders: { "X-Request-Id": generateRequestId() } })
    : req;

  return next(outgoingReq).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        const body = (err.error ?? {}) as Partial<ProblemDetails>;
        return throwError(
          () =>
            new ApiProblemError({
              type: body.type ?? "about:blank",
              title: body.title ?? `HTTP ${err.status}`,
              status: body.status ?? err.status,
              detail: body.detail ?? `Terjadi kesalahan jaringan (${err.status})`,
              traceId: body.traceId,
              errors: body.errors,
            })
        );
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
// order-detail.component.ts — Memakai `@experimental` httpResource() (Angular v19.2+) LANGSUNG di Injection Context komponen!
import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { httpResource } from "@angular/common/http";
import { mapOrderDtoToDomain } from "./order.mapper";

@Component({
  selector: "app-order-detail-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (orderResource.isLoading()) {
      <p>Memuat...</p>
    } @else if (orderResource.hasValue()) {
      <p>Order #{{ orderResource.value().id }} — Rp {{ orderResource.value().totalIDR }}</p>
    }
  `,
})
export class OrderDetailViewComponent {
  readonly orderId = input.required<string>();

  // PENTING:
  // 1. `httpResource()` berstatus @experimental (Angular v19.2+) & HANYA untuk operasi baca (GET), bukan POST/mutasi!
  // 2. Memanggil `inject()` di balik layar -> panggil di field initializer komponen (atau berikan Injector komponen) agar lifecycle cleanup terjamin & bebas NG0203.
  protected readonly orderResource = httpResource(
    () => (this.orderId() ? `/api/orders/${encodeURIComponent(this.orderId())}` : undefined),
    { parse: mapOrderDtoToDomain } // Terapkan ACL mapper & Zod schema langsung!
  );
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
   - Di Angular, gunakan `webSocket()` dari `rxjs/webSocket` + `bufferTime(200)` agar update ribuan tick tidak membanjiri Change Detection; di React, kumpulkan pesan di `useRef` lalu flush sekali per frame memakai `requestAnimationFrame`.
2. **Server-Sent Events / Streaming HTTP (Notifikasi, Status Pembayaran, AI Token Streaming)**:
   - Berjalan di atas HTTP standar (ramah firewall/proxy korporat dan HTTP/2 multiplexing).
   - Native `EventSource` otomatis reconnect tetapi tidak mendukung custom `Authorization` header — untuk endpoint terproteksi JWT atau AI streaming, gunakan **`fetch` + `ReadableStream` + `AbortController`** (atau kirim cookie di arsitektur BFF):

```typescript
// Streaming SSE terproteksi JWT (dipakai untuk AI token streaming / notifikasi privat)
export async function streamProtectedEvents(
  url: string,
  token: string,
  onChunk: (text: string) => void,
  signal: AbortSignal
): Promise<void> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal });
  if (!res.ok || !res.body) throw new Error(`Stream error HTTP ${res.status}`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    onChunk(value);
  }
}
```

### 3.3 Pola Backend-for-Frontend (BFF) & Integrasi Backend Ekosistem

- **Backend-for-Frontend (BFF)**: Lapisan server tipis (biasanya Node/NestJS, Next.js Route Handlers, atau Go) yang khusus melayani frontend web. Tugas BFF: menggabungkan beberapa panggilan microservice agar frontend tidak mengalami *waterfall*, menyembunyikan secret API key pihak ketiga, melakukan transformasi payload khusus UI, dan memegang session/token OAuth2 di `HttpOnly` cookie!
- **Integrasi Backend Umum**:
  - **NestJS / Spring Boot / Go**: Gunakan spesifikasi **OpenAPI** (`openapi-typescript`) untuk generate klien TypeScript di frontend agar skema DTO tidak pernah melenceng.
  - **tRPC** (khusus full-stack TypeScript monorepo dengan React/Next.js atau Angular): *End-to-end type safety* langsung dari fungsi router backend tanpa langkah codegen.
  - **BaaS (Firebase / Supabase)**: Selalu bungkus SDK Firebase/Supabase di dalam **Repository/Adapter Layer** — jangan pernah memanggil `supabase.from('orders')` langsung di komponen UI agar vendor bisa diganti dan mudah di-mock:

```typescript
// Repository Adapter membungkus SDK BaaS agar terisolasi dari komponen React/Angular
export interface OrderRepositoryPort {
  listByTenant(tenantId: string): Promise<OrderDomainModel[]>;
}

export function createSupabaseOrderRepo(supabase: SupabaseClientLike): OrderRepositoryPort {
  return {
    async listByTenant(tenantId) {
      const { data, error } = await supabase.from("orders").select("*").eq("tenant_id", tenantId);
      if (error) throw new Error(error.message);
      return (data ?? []).map(mapOrderDtoToDomain);
    },
  };
}
```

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

// GOOD: Exponential Backoff + Full Jitter + Max Attempts + Heartbeat + Safe JSON Parse
export function createResilientSocket(
  url: string,
  onMessage: (data: unknown) => void,
  options: { maxAttempts?: number; heartbeatMs?: number; onParseError?: (err: unknown) => void } = {}
) {
  const maxAttempts = options.maxAttempts ?? 10;
  const heartbeatMs = options.heartbeatMs ?? 25_000;
  let ws: WebSocket | null = null;
  let attempt = 0;
  let manuallyClosed = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  function connect() {
    ws = new WebSocket(url);
    ws.onopen = () => {
      attempt = 0;
      stopHeartbeat();
      heartbeatTimer = setInterval(() => {
        if (ws?.readyState === WebSocket.OPEN) ws.send("ping");
      }, heartbeatMs);
    };
    ws.onmessage = (event) => {
      if (typeof event.data !== "string" || event.data === "pong") return;
      try {
        onMessage(JSON.parse(event.data));
      } catch (err: unknown) {
        options.onParseError?.(err);
      }
    };
    ws.onerror = () => {
      ws?.close(); // Trigger onclose secara konsisten
    };
    ws.onclose = (event) => {
      stopHeartbeat();
      // Jangan reconnect jika ditutup manual, normal (1000), atau ditolak auth/policy (1008/4001/4003)
      if (manuallyClosed || [1000, 1008, 4001, 4003].includes(event.code) || attempt >= maxAttempts) {
        return;
      }
      const maxDelay = Math.min(30_000, 1000 * 2 ** attempt);
      const delayWithJitter = maxDelay * (0.5 + Math.random() * 0.5);
      attempt += 1;
      reconnectTimer = setTimeout(connect, delayWithJitter);
    };
  }

  connect();

  return {
    send: (payload: unknown) => {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
    },
    close: () => {
      manuallyClosed = true;
      stopHeartbeat();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        ws.close(1000, "Client closed");
      }
    },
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
3. **Mini-Challenge (Bridge ke [Lab 6](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Implementasikan fungsi ACL `mapInvoiceDtoToDomain` + RFC 9457 (penerus RFC 7807) error parser yang dipakai bersama antara React TanStack Query hook dan Angular `HttpClient` service, lengkap dengan pengujian perilaku rollback saat server mengembalikan HTTP `409 Conflict`.

---

[Daftar Isi](../README.md) | [← Bab 11: State Management & Arsitektur Data](./11-state-management-dan-arsitektur-data.md) | [Bab Berikutnya: Styling, Design System & Accessibility →](./13-styling-design-system-dan-accessibility.md)
