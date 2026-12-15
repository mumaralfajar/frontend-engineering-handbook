# Modul 11 · Real-Time UI: SSE, WebSocket & Backpressure

**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami Route Handlers, `AbortController`, dan Cache Components pada Modul 08–09.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membangun endpoint [Server-Sent Events (SSE)](../../../05-lampiran/glosarium.md#sse) langsung di App Router Route Handler memakai Web `ReadableStream`, `TextEncoder`, dan cleanup `request.signal`.
2. Menghubungkan pulau Client ke [WebSocket](../../../05-lampiran/glosarium.md#websocket) / BFF dengan [backpressure](../../../05-lampiran/glosarium.md#backpressure) buffer berbatas, coalescing pesan, serta exponential backoff saat reconnect.
3. Menyelaraskan update status real-time di browser dengan [Cache Components](../../../05-lampiran/glosarium.md#cache-components) melalui `router.refresh()` atau revalidasi terarah pada status terminal.
4. Memigrasi server Node/Express custom legacy untuk SSE sederhana ke Route Handler App Router modern.

---

## 1. Endpoint SSE Langsung di App Router (`ReadableStream`)

Untuk notifikasi satu arah dari server ke browser — seperti status pembayaran QRIS NusaMarket (`WAITING_PAYMENT` -> `SCAN_DETECTED` -> `PAID`) — [SSE](../../../05-lampiran/glosarium.md#sse) jauh lebih ringan daripada WebSocket karena berjalan di atas HTTP standar dan otomatis mendukung reconnect melalui `EventSource` beserta header `Last-Event-ID`.

```mermaid
sequenceDiagram
    participant Client as OrderStatusLive (use client)
    participant Route as GET /api/orders/[orderId]/stream
    participant Cache as Server Cache / Router
    Client->>Route: EventSource connect (Accept: text/event-stream)
    Route-->>Client: id: 1, event: status, data: WAITING_PAYMENT
    Route-->>Client: id: 2, event: status, data: PAID
    Client->>Cache: router.refresh() saat status terminal PAID
    Client->>Route: Tutup koneksi / abort via request.signal
```

Di [`kode/src/app/api/orders/[orderId]/stream/route.ts`](kode/src/app/api/orders/[orderId]/stream/route.ts), perhatikan tiga hal penting:

1. Header wajib `Content-Type: text/event-stream; charset=utf-8` dan `Cache-Control: no-cache, no-transform` agar proxy/CDN tidak mem-buffer chunk stream.
2. Gunakan `TextEncoder` untuk mengubah frame `id: ...\nevent: ...\ndata: ...\n\n` menjadi `Uint8Array`.
3. Daftarkan listener `request.signal.addEventListener('abort', ...)` untuk menghentikan timer/subscription dan memanggil `controller.close()` agar tidak terjadi kebocoran memori di server.

> [!WARNING]
> **Jebakan:** Membiarkan `setInterval` terus berjalan di dalam `ReadableStream` setelah pengguna menutup tab browser akan menghabiskan memori worker Node.js. Selalu bersihkan timer dan listener di `cancel()` maupun `request.signal` event `'abort'`.

---

## 2. Backpressure & Exponential Backoff pada WebSocket Flash-Sale

Saat promo flash-sale NusaMarket berlangsung, WebSocket stok dapat mengirim ratusan tick per detik. Jika setiap tick langsung memicu `setState`, main thread browser macet dan frame drop.

Di [`kode/src/lib/backpressure-buffer.ts`](kode/src/lib/backpressure-buffer.ts):

- **Coalescing buffer berbatas (`StockCoalescer`):** Menyimpan hanya pembaruan terbaru per `productId` dan membatasi ukuran antrean agar memori tidak membengkak.
- **Exponential backoff:** Menghitung jeda reconnect bertahap (`baseMs * 2^attempt`, dibatasi `maxMs`) ketika koneksi terputus agar server BFF tidak terkena thundering herd.

---

## 3. Sinkronisasi Real-Time dengan Cache Components

Ketika pulau Client [`kode/src/components/order-status-live.tsx`](kode/src/components/order-status-live.tsx) menerima status terminal `PAID` dari SSE, data shell Server Component di sekitar komponen tersebut mungkin masih menampilkan status lama (`BELUM DIBAYAR`). Memanggil `router.refresh()` (atau Server Action yang menjalankan `updateTag`) memastikan Server Component me-render ulang state terbaru tanpa full page reload.

> [!IMPORTANT]
> **Di production:** Jangan kirim event `router.refresh()` pada setiap tick non-terminal (misalnya tiap perubahan stok kecil). Picu `router.refresh()` hanya pada transisi terminal (`PAID` / `EXPIRED`) agar server tidak dibanjiri render RSC berulang.

---

## 4. Jembatan Legacy: Server Express Custom untuk SSE Sederhana

Di arsitektur Pages Router lama, tim sering memelihara server Express terpisah hanya untuk menyediakan endpoint SSE dengan `res.write("data: ...\n\n")` dan `res.flushHeaders()`, lengkap dengan konfigurasi CORS tambahan.

Di App Router Next.js 16, endpoint SSE dapat hidup di domain dan origin yang sama (`src/app/api/.../route.ts`) memakai Web `ReadableStream` standar tanpa server Express terpisah maupun konfigurasi CORS rumit.

---

## Latihan

1. **Latihan 1 — Encoder & Decoder Frame SSE (`solusi/latihan-1`):** Implementasikan fungsi format frame SSE lengkap dengan `id`, `event`, `data`, dan parser `Last-Event-ID` untuk melanjutkan stream yang terputus.
2. **Latihan 2 — Coalescing Backpressure Buffer (`solusi/latihan-2`):** Buat buffer berbatas yang menggabungkan update stok berulang untuk `productId` yang sama dan memangkas item terlama jika melebihi kapasitas.
3. **Latihan 3 — Exponential Backoff Reconnect (`solusi/latihan-3`):** Implementasikan kalkulator jeda reconnect eksponensial dengan batas maksimum (`capMs`) serta dukungan pembatalan via `AbortSignal`.
4. **Latihan 4 — Adapter Migrasi Express `res.write` ke Web `ReadableStream` (`solusi/latihan-4`):** Buat adapter yang membungkus handler SSE gaya legacy (`emit(chunk)`) menjadi `Response` Web `ReadableStream` App Router.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [x] Status pembayaran QRIS sandbox diperbarui secara live melalui SSE Route Handler (`ReadableStream`, `Content-Type: text/event-stream`, cleanup `request.signal`) tanpa polling agresif pada [Capstone NusaMarket Milestone M2](../../capstone-nusamarket/README.md).

---

← [10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [12 · Performa rendering & pengalaman pengguna](../12-performa-rendering-dan-pengalaman-pengguna/README.md) →
