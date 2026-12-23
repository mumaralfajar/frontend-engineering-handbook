# Modul 11 · Real-Time UI: SSE, WebSocket & Backpressure

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam  
> **Prasyarat:** Memahami Route Handlers, `AbortController`, dan Cache Components pada Modul 08–09.

Modul ini membahas cara mengalirkan pembaruan real-time ke UI Next.js 16.5 (App Router) tanpa membebani server maupun membuat main thread browser tersendat. Anda akan membangun endpoint Server-Sent Events (SSE) berbasis Web `ReadableStream`, merancang backpressure coalescer serta exponential backoff untuk lonjakan trafik WebSocket, dan menyelaraskan transisi status terminal dengan React Server Components.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan kasus penggunaan polling, [Server-Sent Events (SSE)](../../../05-lampiran/glosarium.md#sse), dan [WebSocket](../../../05-lampiran/glosarium.md#websocket) berdasarkan arah komunikasi, frekuensi event, dan karakteristik infrastruktur HTTP.
2. Membangun endpoint SSE langsung di App Router [Route Handler](../../../05-lampiran/glosarium.md#route-handler) memakai Web `ReadableStream`, `TextEncoder`, header anti-buffer, dan pembersihan deterministik melalui `request.signal` ([AbortController / AbortSignal](../../../05-lampiran/glosarium.md#abort-controller)).
3. Merancang buffer [backpressure](../../../05-lampiran/glosarium.md#backpressure) berbatas dengan strategi coalescing untuk menekan frekuensi `setState` saat terjadi lonjakan pesan pada promo flash-sale.
4. Menghitung jeda reconnect memakai [exponential backoff](../../../05-lampiran/glosarium.md#exponential-backoff) dan jitter guna mencegah [thundering herd](../../../05-lampiran/glosarium.md#thundering-herd) terhadap layanan [BFF](../../../05-lampiran/glosarium.md#bff).
5. Menyelaraskan event status terminal di [Client Component](../../../05-lampiran/glosarium.md#client-component) dengan [Cache Components](../../../05-lampiran/glosarium.md#cache-components) melalui `router.refresh()` atau revalidasi terarah tanpa me-render ulang shell [Server Component](../../../05-lampiran/glosarium.md#server-component) pada setiap tick.
6. Menguji Route Handler streaming, buffer coalescing, dan komponen live UI secara deterministik dengan Vitest 5, serta memigrasi handler SSE legacy bergaya Express `res.write` ke standar Web Streams.

## Konsep

### Masalah yang diselesaikan

Aplikasi e-commerce modern seperti NusaMarket (`nusamarket.test`) memiliki beberapa alur kerja yang sangat sensitif terhadap keterlambatan data. Saat pembeli memindai kode QR pada halaman checkout QRIS sandbox, mereka mengharapkan status berubah dalam hitungan detik dari `WAITING_PAYMENT` menjadi `SCAN_DETECTED`, lalu `PAID`. Di sisi lain, pada jam puncak promo flash-sale, ratusan hingga ribuan pembeli memantau sisa stok barang yang sama pada halaman katalog dan halaman produk.

Pendekatan paling awal yang sering muncul di kode lama adalah polling memakai `setInterval` yang memanggil `fetch('/api/orders/INV-NM-2026')` setiap beberapa detik. Di skala kecil, pola ini sederhana, namun saat trafik naik muncul tiga masalah:

- **Pemborosan bandwidth dan komputasi.** Mayoritas respons hanya mengembalikan status lama, sementara header HTTP, autentikasi, dan akses data tetap berjalan ulang.
- **Latensi tidak deterministik.** Interval 3 detik membuat rata-rata pengguna menunggu 1,5 detik setelah perubahan terjadi.
- **Beban browser.** Ratusan tab terbuka terus mengirim request berkala walau tidak ada data baru.

Sebaliknya, mendorong data (push) tanpa disiplin rekayasa melahirkan dua risiko besar: kebocoran timer/socket di worker Node.js saat tab ditutup tanpa cleanup, dan lonjakan `setState` akibat ratusan tick flash-sale per detik yang menghabiskan frame budget 16,6 ms hingga tombol checkout terasa macet. Karena itu, arsitektur real-time di Next.js membutuhkan pilihan protokol yang tepat, lifecycle berbasis `ReadableStream` dan `AbortSignal`, backpressure di client, exponential backoff saat reconnect, serta pemisahan tegas antara state lokal dan sinkronisasi RSC.

### Memilih protokol: polling, long polling, SSE, atau WebSocket

Tidak semua fitur real-time membutuhkan WebSocket. Membuka koneksi dua arah penuh untuk sekadar mengirim tiga perubahan status pembayaran hanya menambah kompleksitas load balancer, manajemen heartbeat khusus, dan lapisan proxy yang lebih mahal. Tabel berikut merangkum trade-off arsitektur dari empat mekanisme yang umum dipakai:

| Mekanisme | Arah komunikasi | Protokol & reconnect | Beban proxy / CDN | Kasus tepat di NusaMarket |
| --- | --- | --- | --- | --- |
| Short polling | Tarik berkala (client ke server) | HTTP biasa; manual via timer | Rendah, mudah di-cache | Widget laporan non-kritis dengan jeda 30–60 detik |
| Long polling | Hampir push satu arah | HTTP request ditahan hingga ada data | Sedang; rawan timeout gateway | Lingkungan legacy yang memblokir streaming |
| SSE (`EventSource`) | Satu arah (server ke client) | HTTP/1.1, HTTP/2, HTTP/3; reconnect & `Last-Event-ID` otomatis | Rendah jika header `no-transform` benar | Status pembayaran QRIS, notifikasi pesanan, live update artikel editorial |
| WebSocket | Dua arah (full-duplex) | Upgrade `ws://` / `wss://` di atas TCP; reconnect manual | Lebih tinggi; butuh sticky/pub-sub | Feed stok flash-sale padat, chat penjual-pembeli, lelang real-time |

Jika browser hanya mendengarkan pembaruan server sementara aksi pengguna tetap dikirim via Server Action atau `POST`, SSE paling sederhana dan hemat biaya. Di atas HTTP/2 dan HTTP/3, beberapa stream SSE berbagi satu koneksi TCP/QUIC (multiplexing), tanpa batas klasik enam koneksi per origin HTTP/1.1. Sebaliknya, bila client dan server saling mengirim pesan ringan berfrekuensi tinggi — misalnya feed stok dari `wss://ws.nusamarket.test` — WebSocket atau BFF streaming lebih tepat karena bebas overhead header HTTP per frame.

### Anatomi Server-Sent Events (SSE) dan Web ReadableStream di App Router

SSE adalah spesifikasi W3C/WHATWG yang sengaja dibuat sangat sederhana: respons HTTP biasa dengan `Content-Type: text/event-stream; charset=utf-8` yang tidak langsung ditutup, melainkan mengirim blok teks UTF-8 dipisahkan oleh dua baris baru (`\n\n`). Setiap frame dapat memuat beberapa kolom standar:

- `id:` penanda urutan event. Browser menyimpan nilai terakhir dan mengirimkannya kembali lewat header `Last-Event-ID` saat `EventSource` melakukan reconnect otomatis.
- `event:` nama kanal logis, misalnya `qris-status`. Bila tidak ditulis, browser menganggap namanya `message`.
- `data:` muatan teks (umumnya JSON satu baris agar parsing deterministik). Jika data multi-baris, setiap baris harus diawali `data:`.
- `retry:` petunjuk milidetik bagi browser untuk menunggu sebelum mencoba reconnect berikutnya.
- Baris diawali titik dua (`:`) adalah komentar yang diabaikan `EventSource`, sangat berguna sebagai sinyal heartbeat (`: keep-alive\n\n`) agar reverse proxy tidak memutus koneksi idle.

Di App Router Next.js 16.5, [Route Handler](../../../05-lampiran/glosarium.md#route-handler) menggunakan Web Fetch API (`Request`, `Response`, `ReadableStream`, dan `TextEncoder`). Alur hidup satu koneksi status QRIS NusaMarket terlihat pada diagram berikut:

```mermaid
sequenceDiagram
    participant Client as OrderStatusLive (use client)
    participant Route as GET /api/orders/[orderId]/stream
    participant Cache as Server Cache / Router
    Client->>Route: EventSource connect (Accept: text/event-stream)
    Route-->>Client: id: 1, event: qris-status, data: WAITING_PAYMENT
    Route-->>Client: id: 2, event: qris-status, data: SCAN_DETECTED
    Route-->>Client: id: 3, event: qris-status, data: PAID
    Client->>Cache: router.refresh() saat status terminal PAID
    Client->>Route: Tutup koneksi / abort via request.signal
```

Ada tiga keputusan teknis yang menentukan keandalan endpoint SSE berbasis `ReadableStream`:

1. **Header [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) dan tipe konten.** Setel `Content-Type: text/event-stream; charset=utf-8` dan `Cache-Control: no-cache, no-transform` agar CDN/kompresi tidak menahan chunk kecil hingga stream selesai. Di belakang Nginx, tambahkan `X-Accel-Buffering: no`.
2. **Encoding biner eksplisit.** `ReadableStream<Uint8Array>` menerima byte, sehingga tiap frame teks wajib di-encode memakai `TextEncoder` sebelum `controller.enqueue(...)`.
3. **Cleanup idempoten via `request.signal`.** Saat tab ditutup atau jaringan putus, runtime memicu event `abort`. Karena penutupan bisa datang dari status terminal, pembatalan client, atau error, `closeStream()` harus dijaga flag `closed` agar aman dipanggil ulang tanpa error `controller already closed`.

Saat jaringan putus sementara, `EventSource` otomatis mengirim header `Last-Event-ID`. Server dapat memeriksa `request.headers.get('last-event-id')` lalu mengirim ulang event dengan `id` lebih besar saja (misalnya `SCAN_DETECTED` dan `PAID` setelah `id: 1`).

Perhatikan satu batasan penting dari `EventSource` bawaan browser: API tersebut hanya mendukung request `GET` dan tidak mengizinkan header kustom seperti `Authorization: Bearer ...`. Bila autentikasi memakai cookie `HttpOnly` di origin yang sama, `EventSource` sudah cukup ideal karena browser mengirim cookie secara otomatis. Namun apabila arsitektur Anda mewajibkan header token khusus atau metode `POST`, gunakan `fetch()` lalu baca `response.body.getReader()` menggunakan `TextDecoder` dan `parseSseFrame` — dengan trade-off Anda perlu mengelola reconnect dan `Last-Event-ID` secara manual.

### Backpressure, coalescing, dan batas memori di browser

**Backpressure** muncul saat produsen data mengirim pesan lebih cepat daripada kemampuan main thread browser dan React memproses frame (refresh rate 60 Hz ≈ 16,6 ms). Pada flash-sale NusaMarket, jika 250 tick stok per detik langsung memanggil `setStocks(...)`, antrean render menumpuk dan UI terasa macet. Ada tiga strategi pengendalian utama:

- **Lossless buffering:** dipakai untuk log audit atau chat agar tidak ada pesan hilang; tetap butuh batas ukuran dan paginasi.
- **Throttling / sampling:** mengambil satu sampel per jendela waktu; sederhana tetapi berisiko melewatkan produk tertentu.
- **Coalescing buffer berbatas:** ideal untuk stok, harga live, dan indikator status. Jika `NM-101` berubah `10 -> 9 -> 7` dalam 100 ms, browser cukup me-render nilai terbaru `7`.

Diagram alir berikut memperlihatkan bagaimana `StockCoalescer` meredam lonjakan pesan sebelum menyentuh state React:

```mermaid
flowchart LR
    WS["WebSocket Stream (250 tick/dtk)"] --> Push["StockCoalescer.push(tick)"]
    Push --> Map["Bounded Map (latest per productId)"]
    Map -->|"Evict oldest jika penuh"| Drop["Buang key terlama"]
    Map --> Flush["Flush terjadwal (rAF / interval 150ms)"]
    Flush --> UI["Batch setState React (Client Component)"]
```

Di JavaScript, `Map` mempertahankan urutan penyisipan. Karena `map.set` pada key lama tidak memindahkan posisi key, `StockCoalescer` melakukan `delete` lalu `set` agar key yang baru diperbarui berpindah ke ujung terbaru, sementara `map.keys().next().value` selalu menunjuk item paling lama. Saat `size >= maxCapacity`, key terlama dibuang sehingga memori konstan `O(maxCapacity)`. Sesuaikan `maxCapacity` dengan jumlah kartu produk yang aktif di viewport agar pemangkasan hanya terjadi pada produk di luar fokus.

### Exponential backoff, jitter, dan pencegahan thundering herd

Ketika layanan backend melakukan rolling restart, deploy versi baru, atau mengalami gangguan jaringan singkat, ribuan koneksi WebSocket dan SSE dapat terputus pada detik yang hampir bersamaan. Jika setiap browser segera mencoba reconnect setiap 1 detik secara seragam, server yang baru pulih akan langsung dihantam ribuan request handshake secara serentak — fenomena yang disebut [thundering herd](../../../05-lampiran/glosarium.md#thundering-herd). Alih-alih pulih, server kembali jatuh dalam lingkaran restart berulang.

Solusi standar industri adalah **exponential backoff** yang menggandakan waktu tunggu pada setiap kegagalan beruntun hingga batas atas (`capMs`):

$$delay(attempt) = \min(\text{capMs},\; \text{baseMs} \times 2^{\text{attempt}})$$

Dengan `baseMs = 500` dan `capMs = 15000`, urutan jeda menjadi 500, 1.000, 2.000, 4.000, 8.000, lalu tertahan di 15.000 ms (di-reset ke `0` saat koneksi kembali stabil). Agar ribuan klien yang putus serentak tidak tetap mengetuk server pada milidetik yang sama, tambahkan jitter acak di atas backoff (pola full jitter atau equal jitter):

```ts
// Contoh konseptual (bukan file kode/): full jitter di atas exponential backoff
export function computeJitteredBackoffMs(
  attempt: number,
  baseMs = 500,
  capMs = 15_000,
  randomFn: () => number = Math.random,
): number {
  const safeAttempt = Math.max(0, attempt);
  const ceiling = Math.min(capMs, baseMs * 2 ** safeAttempt);
  return Math.round(randomFn() * ceiling);
}
```

Perhatikan bagaimana fungsi di atas menerima parameter `randomFn` opsional. Di aplikasi nyata ia memakai `Math.random`, sementara di unit test Anda dapat menyuntikkan nilai tetap agar pengujian selalu deterministik tanpa flaky test.

### Menyelaraskan event real-time dengan React Server Components dan Cache Components

Jangan jadikan [Client Component](../../../05-lampiran/glosarium.md#client-component) live sebagai satu-satunya sumber kebenaran halaman `/orders/INV-NM-2026`. Shell [Server Component](../../../05-lampiran/glosarium.md#server-component) yang mungkin di-cache via [Cache Components](../../../05-lampiran/glosarium.md#cache-components) menyimpan rincian tagihan, ongkos kirim, dan badge status utama. Saat event **non-terminal** (`SCAN_DETECTED`) tiba, cukup perbarui state lokal pulau `OrderStatusLive`. Begitu status **terminal** (`PAID` atau `EXPIRED`) tercapai, picu `router.refresh()` atau Server Action dengan `updateTag('order-' + orderId)` agar pohon [RSC](../../../05-lampiran/glosarium.md#rsc) di-render ulang tanpa full page reload.

### Legacy Bridge Note

Migrasi dari Pages Router (`pages/`) biasanya menggantikan dua pola lama:

1. **Polling `setInterval` / SWR `refreshInterval` dengan `getServerSideProps`:** diganti status awal dari Server Component ditambah Route Handler SSE (`src/app/api/orders/[orderId]/stream/route.ts`) dan `router.refresh()` saat terminal.
2. **Server Express custom (`res.write` dan `res.flushHeaders()`):** dahulu dipakai untuk streaming panjang lintas subdomain lengkap dengan konfigurasi CORS. Di App Router Next.js 16, SSE berjalan di origin yang sama memakai Web `ReadableStream` standar; producer lama berpola `emit(data)` dan `close()` dapat dibungkus bertahap melalui adapter (Latihan 4).

## Praktik

Mari bedah implementasi nyata di subfolder `./kode/` yang memodelkan alur status pembayaran QRIS NusaMarket serta utilitas backpressure flash-sale. Struktur berkas utamanya terdiri dari `src/lib/sse-format.ts` untuk serialisasi wire format, `src/app/api/orders/[orderId]/stream/route.ts` untuk Route Handler SSE, `src/lib/backpressure-buffer.ts` untuk coalescing dan backoff, `src/components/order-status-live.tsx` sebagai Client island, `src/app/page.tsx` sebagai halaman server, serta `test/realtime-sse.test.tsx` untuk pengujian Vitest. Versi dependensi pada `kode/package.json` menggunakan Next.js `16.5.1`, React `19.3.1`, TypeScript `7.0.2`, dan Vitest `5.1.2`.

### Langkah 1 · Formatter dan parser frame SSE

Langkah pertama adalah mengisolasi aturan format teks SSE dalam modul murni agar bisa dipakai ulang oleh Route Handler, skrip pengujian, maupun parser client kustom (misalnya saat membaca stream SSE dari `fetch` yang membutuhkan header `Authorization` karena `EventSource` bawaan tidak mendukung custom header).

```ts
// File: src/lib/sse-format.ts
export interface SseEventFrame {
  readonly id: string;
  readonly event: string;
  readonly data: unknown;
}

export function formatSseFrame(frame: SseEventFrame): string {
  return `id: ${frame.id}\nevent: ${frame.event}\ndata: ${JSON.stringify(frame.data)}\n\n`;
}

export function parseSseFrame(rawChunk: string): SseEventFrame | null {
  const lines = rawChunk.split(/\r?\n/);
  let id = '';
  let event = 'message';
  let dataStr = '';

  for (const line of lines) {
    if (line.startsWith('id:')) id = line.slice(3).trim();
    else if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) dataStr = line.slice(5).trim();
  }

  if (!id || !dataStr) return null;
  return { id, event, data: JSON.parse(dataStr) };
}
```

Perhatikan beberapa detail penting pada berkas di atas. `formatSseFrame` selalu menutup frame dengan `\n\n` sesuai spesifikasi SSE dan menserialisasi `data` menjadi JSON satu baris agar tidak ada karakter newline liar yang memutus frame. Pada `parseSseFrame`, regex `/\r?\n/` menangani line ending Windows (CRLF) maupun Unix (LF), lalu `event` jatuh ke nilai default `'message'` bila server tidak mengirimkan baris `event:`. Jika `id` atau `data` tidak ada (misalnya chunk komentar heartbeat `: keep-alive`), fungsi mengembalikan `null` dengan aman.

### Langkah 2 · Route Handler SSE berbasis ReadableStream

Selanjutnya kita membangun endpoint `GET /api/orders/[orderId]/stream` langsung di App Router. Di Next.js 16, `context.params` bertipe `Promise<{ orderId: string }>` sehingga wajib di-`await` sebelum digunakan.

```ts
// File: src/app/api/orders/[orderId]/stream/route.ts
import { formatSseFrame } from '../../../../../lib/sse-format';

const QRIS_STEPS = ['WAITING_PAYMENT', 'SCAN_DETECTED', 'PAID'] as const;

export async function GET(
  request: Request,
  context: { params: Promise<{ orderId: string }> },
): Promise<Response> {
  const { orderId } = await context.params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let stepIndex = 0;
      let closed = false;

      const closeStream = () => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        request.signal.removeEventListener('abort', closeStream);
        try {
          controller.close();
        } catch {
          // Stream sudah ditutup.
        }
      };

      const pushNext = () => {
        if (closed || stepIndex >= QRIS_STEPS.length) {
          closeStream();
          return;
        }
        const status = QRIS_STEPS[stepIndex];
        const frame = formatSseFrame({
          id: String(stepIndex + 1),
          event: 'qris-status',
          data: { orderId, status },
        });
        controller.enqueue(encoder.encode(frame));
        stepIndex += 1;
        if (stepIndex >= QRIS_STEPS.length) {
          closeStream();
        }
      };

      request.signal.addEventListener('abort', closeStream);
      pushNext();
      const timer = setInterval(pushNext, 25);
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
```

Perhatikan tiga hal penting: `request.signal` dipasang sebelum event pertama (`WAITING_PAYMENT`) dikirim lewat `pushNext()`; `closeStream()` memakai guard `closed` agar pembersihan `timer` dan listener idempoten saat mencapai `PAID` maupun saat client membatalkan koneksi; dan pada kode production yang berpotensi menutup stream secara sinkron di panggilan pertama, deklarasikan `let timer: ReturnType<typeof setInterval> | undefined;` di atas `closeStream` serta tambahkan callback `cancel()` sebagai pengaman ekstra.

### Langkah 3 · Coalescing buffer dan exponential backoff

Untuk melindungi UI dari banjir pesan stok saat promo flash-sale, kita mengimplementasikan `StockCoalescer` dan fungsi `computeBackoffDelayMs` di modul murni yang bebas ketergantungan React sehingga sangat mudah di-unit-test.

```ts
// File: src/lib/backpressure-buffer.ts
export interface StockTick {
  readonly productId: string;
  readonly stock: number;
}

export class StockCoalescer {
  private readonly maxCapacity: number;
  private readonly latestByProduct = new Map<string, StockTick>();

  constructor(maxCapacity = 50) {
    this.maxCapacity = Math.max(1, maxCapacity);
  }

  push(tick: StockTick): void {
    if (this.latestByProduct.has(tick.productId)) {
      this.latestByProduct.delete(tick.productId);
    } else if (this.latestByProduct.size >= this.maxCapacity) {
      const oldestKey = this.latestByProduct.keys().next().value;
      if (oldestKey !== undefined) {
        this.latestByProduct.delete(oldestKey);
      }
    }
    this.latestByProduct.set(tick.productId, tick);
  }

  flush(): readonly StockTick[] {
    const out = Array.from(this.latestByProduct.values());
    this.latestByProduct.clear();
    return out;
  }

  size(): number {
    return this.latestByProduct.size;
  }
}

export function computeBackoffDelayMs(attempt: number, baseMs = 500, capMs = 15_000): number {
  const safeAttempt = Math.max(0, attempt);
  return Math.min(capMs, baseMs * 2 ** safeAttempt);
}
```

Dengan kapasitas `2` dan urutan tick `NM-101: 10`, `NM-101: 7`, `NM-102: 4`, `NM-103: 9`, entri `NM-101` diperbarui lalu tergeser keluar saat `NM-103` masuk, menyisakan `NM-102: 4` dan `NM-103: 9` untuk di-flush dalam satu batch `setState`. Bila tick juga memuat harga promo, simpan sebagai integer Rupiah (misalnya `249000`) dan format hanya di lapisan UI via `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(priceIdr)`.

### Langkah 4 · Client island dan sinkronisasi status terminal

Sekarang kita menyambungkan endpoint SSE ke komponen antarmuka. Perhatikan bahwa hanya komponen pemantau status live yang diberi direktif `'use client'`; halaman `src/app/page.tsx` tetap merupakan Server Component biasa yang me-render judul dan shell utama tanpa menambah ukuran JavaScript di browser.

```tsx
// File: src/components/order-status-live.tsx
'use client';

import { useEffect, useState } from 'react';

export interface OrderStreamSubscription {
  close: () => void;
}

export type OrderStreamConnector = (
  orderId: string,
  onStatus: (status: string) => void,
) => OrderStreamSubscription;

const defaultConnector: OrderStreamConnector = (orderId, onStatus) => {
  const source = new EventSource(`/api/orders/${encodeURIComponent(orderId)}/stream`);
  source.addEventListener('qris-status', (ev) => {
    const parsed = JSON.parse((ev as MessageEvent<string>).data) as { status: string };
    onStatus(parsed.status);
  });
  return {
    close: () => source.close(),
  };
};

export function OrderStatusLive({
  orderId,
  connectStream = defaultConnector,
  onTerminalSync,
}: {
  orderId: string;
  connectStream?: OrderStreamConnector;
  onTerminalSync?: () => void;
}) {
  const [status, setStatus] = useState('WAITING_PAYMENT');

  useEffect(() => {
    const sub = connectStream(orderId, (nextStatus) => {
      setStatus(nextStatus);
      if (nextStatus === 'PAID') {
        onTerminalSync?.();
      }
    });
    return () => sub.close();
  }, [orderId, connectStream, onTerminalSync]);

  return (
    <section aria-live="polite" data-testid="live-qris-status">
      <p>Order {orderId} · Status QRIS: {status}</p>
    </section>
  );
}
```

Tiga detail rekayasa penting pada komponen ini:

- **Injeksi konektor (`connectStream`).** Secara default ia menggunakan `EventSource` bawaan browser dengan `encodeURIComponent(orderId)` guna mencegah path injection. Namun dengan membuka prop `connectStream`, pengujian unit di jsdom (yang tidak membawa implementasi penuh `EventSource`) tetap bersih tanpa monkey-patching global.
- **Aksesibilitas perubahan dinamis.** Atribut `aria-live="polite"` memberi tahu screen reader agar membacakan perubahan status pembayaran ketika pengguna sedang diam tanpa memotong pengumuman prioritas tinggi lain.
- **Sinkronisasi terminal saja.** Callback `onTerminalSync?.()` hanya dipanggil ketika `nextStatus === 'PAID'`. Di komponen induk aplikasi produksi, callback inilah yang memanggil `router.refresh()` atau memicu Server Action revalidasi. Di samping itu, fungsi cleanup `return () => sub.close()` memastikan koneksi ditutup otomatis saat komponen di-unmount atau `orderId` berganti.

Berikut halaman Server Component yang memasang island tersebut:

```tsx
// File: src/app/page.tsx
import { OrderStatusLive } from '../components/order-status-live';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Status Pembayaran QRIS Live (M11)</h1>
      <OrderStatusLive orderId="INV-NM-2026" />
    </main>
  );
}
```

### Langkah 5 · Menguji alur SSE, backpressure, dan UI secara deterministik

Pengujian streaming sering dianggap rapuh karena melibatkan timer dan koneksi jaringan. Dengan memanggil fungsi `GET` Route Handler secara langsung memakai objek `Request` dan `AbortController` standar, menguji `StockCoalescer` secara sinkron, serta menyuntikkan fake `connectStream` ke `OrderStatusLive`, seluruh alur dapat diverifikasi dalam hitungan milidetik tanpa server HTTP hidup.

```tsx
// File: test/realtime-sse.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../src/app/api/orders/[orderId]/stream/route';
import { OrderStatusLive } from '../src/components/order-status-live';
import { StockCoalescer, computeBackoffDelayMs } from '../src/lib/backpressure-buffer';

afterEach(() => {
  cleanup();
});

describe('Modul 11 Next.js — SSE ReadableStream & Backpressure', () => {
  it('mengirim event SSE QRIS melalui ReadableStream Route Handler', async () => {
    const controller = new AbortController();
    const res = await GET(
      new Request('https://nusamarket.test/api/orders/INV-1/stream', {
        signal: controller.signal,
      }),
      { params: Promise.resolve({ orderId: 'INV-1' }) },
    );

    expect(res.headers.get('Content-Type')).toContain('text/event-stream');
    const text = await res.text();
    expect(text).toContain('WAITING_PAYMENT');
    expect(text).toContain('PAID');
  });

  it('menggabungkan tick burst di StockCoalescer dan menghitung backoff eksponensial', () => {
    const buffer = new StockCoalescer(2);
    buffer.push({ productId: 'NM-101', stock: 10 });
    buffer.push({ productId: 'NM-101', stock: 7 });
    buffer.push({ productId: 'NM-102', stock: 4 });
    buffer.push({ productId: 'NM-103', stock: 9 });

    expect(buffer.size()).toBe(2);
    expect(buffer.flush()).toEqual([
      { productId: 'NM-102', stock: 4 },
      { productId: 'NM-103', stock: 9 },
    ]);
    expect(computeBackoffDelayMs(3, 500, 15_000)).toBe(4000);
  });

  it('memperbarui status UI dan memanggil onTerminalSync saat PAID', async () => {
    const onTerminalSync = vi.fn();
    let emitStatus: ((status: string) => void) | undefined;
    const closeSpy = vi.fn();

    const { unmount } = render(
      <OrderStatusLive
        orderId="INV-99"
        onTerminalSync={onTerminalSync}
        connectStream={(_id, cb) => {
          emitStatus = cb;
          return { close: closeSpy };
        }}
      />,
    );

    await act(async () => {
      emitStatus?.('PAID');
    });

    expect(screen.getByTestId('live-qris-status').textContent).toContain('PAID');
    expect(onTerminalSync).toHaveBeenCalledTimes(1);

    unmount();
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });
});
```

Pengujian pertama membuktikan header dan isi frame SSE bekerja melalui Web Fetch API standar. Pengujian kedua memverifikasi baik perilaku coalescing maupun pemangkasan item terlama serta eksponensial backoff `500 * 2^3 = 4000`. Pengujian ketiga memastikan tiga kontrak UI sekaligus: teks berubah ke `PAID`, `onTerminalSync` dipanggil tepat satu kali, dan `close()` dijalankan saat komponen di-unmount.

### Menjalankan dan menguji

Masuk ke folder `kode/` lalu jalankan instalasi dependensi, build produksi Next.js, pemeriksaan tipe, serta suite Vitest melalui PowerShell:

```powershell
cd kode
pnpm install --frozen-lockfile
pnpm test
```

Keluaran `pnpm test` yang diharapkan (terverifikasi pada Vitest 5.1.2 dan Node.js 26):

```text
> nusamarket-m11-realtime-sse-backpressure@1.0.0 test
> vitest run

 RUN  v5.1.2

 ✓ test/realtime-sse.test.tsx (3 tests) 117ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  10:57:02
   Duration  2.16s
```

Untuk menjalankan seluruh rangkaian validasi otomatis modul — termasuk `next build`, `tsc --noEmit`, seluruh tes `solusi/latihan-1..4`, pemeriksaan header `File:`, encoding bebas BOM/NUL, serta keberadaan `pnpm-lock.yaml` — jalankan skrip `uji.ps1`:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan ketika seluruh tujuh tahap berhasil:

```text
=== Menguji Modul 11 Next.js · Real-Time UI: SSE, WebSocket & Backpressure ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] SSE ReadableStream, request.signal & Backpressure terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 11 Next.js).
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah memicu `router.refresh()` atau memanggil Server Action revalidasi pada setiap event non-terminal (seperti perubahan stok kecil atau sinyal `SCAN_DETECTED`). Picu sinkronisasi server hanya pada transisi terminal (`PAID`, `EXPIRED`, `CANCELLED`) agar aplikasi Anda tidak membanjiri server RSC dengan render ulang penuh yang sebenarnya tidak dibutuhkan.

Selain aturan sinkronisasi terminal tersebut, terapkan konvensi berikut saat membawa arsitektur streaming ke environment production:

- **Otorisasi kepemilikan order:** verifikasi session cookie `HttpOnly` dan kepemilikan `orderId` sebelum membuka stream agar nomor invoice tidak dapat diintip pihak lain.
- **Heartbeat berkala:** kirim komentar `: keep-alive\n\n` setiap 15–20 detik agar reverse proxy dan firewall tidak memutus koneksi HTTP idle.
- **Matikan buffering proxy:** sertakan `Cache-Control: no-cache, no-transform` serta `X-Accel-Buffering: no` (Nginx), lalu verifikasi streaming langsung di staging CDN.
- **Hormati batas durasi hosting:** pada serverless/edge dengan timeout 60–300 detik, tutup stream secara terencana disertai `retry: 2000` agar klien menyambung ulang mulus memakai `Last-Event-ID`.
- **Observabilitas stream & eviction:** pantau jumlah koneksi aktif, rasio reconnect gagal, dan angka eviction `StockCoalescer`.
- **Stabilkan referensi callback:** bungkus `onTerminalSync` dengan `useCallback` atau `useRef` agar `useEffect` tidak membuka ulang `EventSource` setiap render induk.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membiarkan `setInterval` atau subscription broker pesan tetap berjalan di dalam `ReadableStream` setelah pengguna menutup tab browser akan menghabiskan memori serta koneksi worker Node.js secara perlahan hingga server mengalami out-of-memory (OOM). Selalu bersihkan timer dan listener di `request.signal` event `'abort'` maupun callback `cancel()`.

Berikut empat kesalahan yang paling sering muncul saat tim pertama kali membangun fitur real-time di Next.js App Router:

### 1. Lupa membersihkan `setInterval` dan listener saat koneksi ditutup

Kode salah berikut hanya memanggil `controller.enqueue` di dalam `setInterval` tanpa memasang cleanup pada `request.signal` atau `cancel()`:

```ts
// Salah: timer terus hidup di server walau tab sudah ditutup
const stream = new ReadableStream<Uint8Array>({
  start(controller) {
    setInterval(() => {
      controller.enqueue(encoder.encode('data: ping\n\n'));
    }, 1000);
  },
});
```

**Akibatnya:** Setiap kali pengunjung me-refresh halaman checkout lima kali, ada lima interval yatim yang terus mencoba menulis ke stream tertutup, melempar uncaught error di log server, dan menahan closure di memori.

**Kode benar:** Simpan referensi timer, pasang guard idempoten `closed`, dan bersihkan timer serta listener di `request.signal` (`abort`) maupun `cancel()`:

```ts
// Benar: cleanup idempoten saat client abort atau stream di-cancel
let timer: ReturnType<typeof setInterval> | undefined;
let closed = false;

const stop = () => {
  if (closed) return;
  closed = true;
  if (timer) clearInterval(timer);
  request.signal.removeEventListener('abort', stop);
  try {
    controller.close();
  } catch {
    // Stream sudah ditutup oleh runtime.
  }
};

request.signal.addEventListener('abort', stop);
timer = setInterval(() => {
  if (!closed) controller.enqueue(encoder.encode(': keep-alive\n\n'));
}, 15_000);
```

### 2. Memanggil `setState` langsung untuk setiap tick WebSocket berkecepatan tinggi

Kode salah berikut menghubungkan pesan WebSocket langsung ke state React:

```tsx
// Salah: setiap tick memicu re-render komponen penuh
socket.addEventListener('message', (ev) => {
  const tick = JSON.parse(ev.data) as StockTick;
  setStocks((prev) => ({ ...prev, [tick.productId]: tick.stock }));
});
```

**Akibatnya:** Saat flash-sale memuntahkan 200 pesan per detik, React melakukan ratusan siklus diffing dan alokasi objek baru per detik. Scroll tersendat, animasi patah-patah, dan interaksi tombol "Beli Sekarang" terasa lambat ratusan milidetik.

**Kode benar:** Masukkan tick ke `StockCoalescer`, lalu flush satu kali setiap jendela 150 ms atau `requestAnimationFrame`:

```tsx
// Benar: serap burst di StockCoalescer lalu batch commit ke React
const coalescer = new StockCoalescer(50);

socket.addEventListener('message', (ev) => {
  coalescer.push(JSON.parse(ev.data) as StockTick);
});

const flushTimer = window.setInterval(() => {
  const batch = coalescer.flush();
  if (batch.length === 0) return;
  setStocks((prev) => {
    const next = { ...prev };
    for (const tick of batch) next[tick.productId] = tick.stock;
    return next;
  });
}, 150);
```

### 3. Memicu `router.refresh()` pada setiap event non-terminal

```tsx
// Salah: setiap tick perubahan sementara me-render ulang seluruh halaman RSC
connectStream(orderId, (nextStatus) => {
  setStatus(nextStatus);
  router.refresh();
});
```

**Akibatnya:** Jika pesanan melewati lima status perantara atau seribu pengguna berada di halaman tracking kurir yang rutin mengirim lokasi, server RSC dibombardir ribuan render penuh dan query ulang yang tidak memberikan nilai tambah.

**Kode benar:** Perbarui state lokal untuk transisi perantara, dan batasi `router.refresh()` hanya saat mencapai status terminal (`PAID`, `EXPIRED`, atau `FAILED`).

### 4. Reconnect serentak dengan jeda tetap tanpa backoff dan jitter

```ts
// Salah: ribuan klien mengetuk server setiap tepat 1 detik saat gangguan
ws.addEventListener('close', () => {
  setTimeout(() => reconnect(), 1000);
});
```

**Akibatnya:** Begitu layanan `wss://ws.nusamarket.test` kembali menyala setelah deploy atau restart, seluruh klien yang terputus menghantam server pada gelombang 1 detik yang sama sehingga server kembali kelebihan beban.

**Kode benar:** Gunakan `computeBackoffDelayMs(attempt, 500, 15_000)` dengan tambahan variasi acak (jitter) agar gelombang reconnect tersebar merata dalam rentang waktu yang dapat diserap server, dan hentikan upaya reconnect bila `AbortSignal` dibatalkan.

## Di dunia nyata

Bayangkan skenario hari kampanye belanja bulanan NusaMarket di `*.nusamarket.test`. Pada saat bersamaan, dua fitur real-time berjalan dengan karakteristik beban yang berlawanan:

1. **Checkout QRIS sandbox (`checkout.nusamarket.test`).** Sekitar 4.000 pengguna sedang berada di halaman pembayaran menunggu konfirmasi dari gateway pembayaran. Setiap pesanan rata-rata hanya memancarkan tiga hingga empat event (`WAITING_PAYMENT`, `SCAN_DETECTED`, `PAID` atau `EXPIRED`) dalam rentang dua menit. Di sini, polling tiap 2 detik akan menghasilkan 2.000 request/detik yang 98 persen di antaranya kosong. Dengan memindahkan alur ini ke Route Handler SSE di origin yang sama, server cukup menahan koneksi HTTP/2 ringan dengan heartbeat 20 detik, mengirim tiga frame berukuran di bawah 150 byte, dan memicu `router.refresh()` tepat sekali ketika status `PAID` tiba agar rincian struk Server Component muncul bersama harga yang diformat lewat `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` — misalnya `Rp249.000`.
2. **Halaman promo flash-sale (`promo.nusamarket.test`).** Pada detik pertama pembukaan promo gawai dan aksesori audio, layanan inventori memancarkan lonjakan ratusan pembaruan stok per detik untuk 30 SKU teratas melalui gateway BFF WebSocket (`wss://ws.nusamarket.test`). Tanpa coalescing, pengguna ponsel kelas menengah mengalami freeze tepat saat menekan tombol keranjang. Dengan `StockCoalescer(50)` dan jadwal flush tiap 150 ms, 200 tick/detik dipadatkan menjadi paling banyak ~6 pembaruan UI per detik. Pengguna tetap melihat angka sisa stok yang akurat, sedangkan main thread browser tetap lapang untuk merespons sentuhan.

Sebagai pelapis ketahanan, NusaMarket juga memperhitungkan dua kendala lingkungan nyata yang kerap luput di staging lokal. Pertama, pada browser yang masih terhubung lewat proxy HTTP/1.1 lama, satu origin dibatasi enam koneksi TCP konkuren; jika pengguna membuka enam tab detail pesanan sekaligus dan masing-masing menahan satu stream SSE, tab ketujuh dapat tersangkut saat memuat aset atau memanggil API biasa. Migrasi edge/CDN ke HTTP/2 atau HTTP/3 menghilangkan batas ini melalui multiplexing, atau alternatifnya tim dapat menyatukan event lintas tab memakai `BroadcastChannel` maupun `SharedWorker`.

Kedua, jaringan korporat atau operator seluler yang agresif dapat memutus koneksi streaming panjang sewaktu-waktu. Jika koneksi SSE mengalami beberapa kali kegagalan berturut-turut dan melewati ambang backoff maksimum, klien dapat menampilkan status kecil "Menyambung ulang..." disertai tombol "Cek status sekarang" yang melakukan satu `fetch` manual ke endpoint status REST standar — sebuah strategi degradasi anggun yang menjaga pengalaman checkout tetap dapat dipercaya.

## Latihan

Seluruh latihan berikut terhubung langsung dengan subfolder solusi dan test otomatis di `./solusi/latihan-1` hingga `./solusi/latihan-4`. Kerjakan terlebih dahulu tanpa membuka folder solusi, lalu verifikasi hasil Anda dengan `pnpm run typecheck && pnpm test` di dalam masing-masing folder latihan (atau lewat `pwsh -NoProfile -File .\kode\uji.ps1`).

1. **`[Dasar]` Latihan 1 — Encoder & Decoder Frame SSE dengan `Last-Event-ID` (`solusi/latihan-1`)**
   Implementasikan `encodeSseEvent(id, event, data)` yang menghasilkan string frame SSE lengkap (`id`, `event`, `data`, dan penutup `\n\n`), serta `resumeEventsAfter(events, lastEventIdHeader)` untuk menyaring event yang belum diterima klien berdasarkan header `Last-Event-ID`. Tangani input `null`, bukan angka, atau angka negatif agar seluruh event tetap dikembalikan. Rujukan berkas: `solusi/latihan-1/src/sse-resume.ts` dan `solusi/latihan-1/test/sse-resume.test.ts`.
   - *Kriteria selesai:* `encodeSseEvent(3, 'qris', { status: 'PAID' })` memuat format `id: 3\nevent: qris` dan berakhir dengan `\n\n`; `resumeEventsAfter([{ id: 1 }, { id: 2 }, { id: 3 }], '2')` mengembalikan tepat `[{ id: 3 }]`; `tsc --noEmit` dan `vitest run` di `solusi/latihan-1` lulus tanpa error.

2. **`[Menengah]` Latihan 2 — Coalescing Backpressure Buffer Berbatas (`solusi/latihan-2`)**
   Implementasikan fungsi generik `coalesceLatestById(ticks, maxItems)` menggunakan `Map` yang menggabungkan pembaruan berulang untuk `id` yang sama (menyimpan nilai terbaru) serta memangkas item paling lama ketika jumlah kunci unik melampaui `maxItems`. Rujukan berkas: `solusi/latihan-2/src/coalescer.ts` dan `solusi/latihan-2/test/coalescer.test.ts`.
   - *Kriteria selesai:* Masukan `[{ id: 'A', stock: 9 }, { id: 'A', stock: 4 }, { id: 'B', stock: 3 }, { id: 'C', stock: 1 }]` dengan `maxItems = 2` menghasilkan tepat `[{ id: 'B', stock: 3 }, { id: 'C', stock: 1 }]`; panjang keluaran tidak pernah melebihi `maxItems`; `tsc --noEmit` dan `vitest run` di `solusi/latihan-2` lulus.

3. **`[Menengah]` Latihan 3 — Exponential Backoff Reconnect (`solusi/latihan-3`)**
   Implementasikan fungsi `getExponentialBackoffMs(attempt, baseMs, capMs)` yang menggandakan jeda reconnect secara eksponensial sejak `attempt = 0` dan membatasinya pada `capMs` (termasuk pengamanan nilai `attempt` negatif). Sebagai pengayaan opsional di proyek mandiri Anda, kombinasikan hasil fungsi ini dengan jitter dan pembatalan via `AbortSignal`. Rujukan berkas: `solusi/latihan-3/src/backoff.ts` dan `solusi/latihan-3/test/backoff.test.ts`.
   - *Kriteria selesai:* `getExponentialBackoffMs(0, 250, 2000)` mengembalikan `250`, `getExponentialBackoffMs(2, 250, 2000)` mengembalikan `1000`, dan `getExponentialBackoffMs(5, 250, 2000)` tertahan di `2000`; `tsc --noEmit` dan `vitest run` di `solusi/latihan-3` lulus.

4. **`[Tantangan]` Latihan 4 — Adapter Migrasi Express `res.write` ke Web `ReadableStream` (`solusi/latihan-4`)**
   Implementasikan adapter `createWebSseResponse(produce)` yang membungkus handler producer SSE bergaya legacy — menerima callback `emit(data)` dan `close()` — menjadi objek `Response` standar Web `ReadableStream` lengkap dengan `TextEncoder` serta header `Content-Type: text/event-stream; charset=utf-8` dan `Cache-Control: no-cache, no-transform`. Rujukan berkas: `solusi/latihan-4/src/legacy-express-sse-bridge.ts` dan `solusi/latihan-4/test/legacy-express-sse-bridge.test.ts`.
   - *Kriteria selesai:* Memanggil `emit('READY')` diikuti `close()` menghasilkan `Response` ber-header `text/event-stream` dengan isi teks tepat `'data: READY\n\n'`; `tsc --noEmit` dan `vitest run` di `solusi/latihan-4` lulus.

## Ringkasan

- Pilih **SSE** (`text/event-stream`) untuk push searah seperti status QRIS karena berjalan di atas HTTP standar dengan reconnect dan `Last-Event-ID` otomatis.
- Gunakan **WebSocket** (lewat BFF) hanya untuk komunikasi dua arah penuh atau tick berfrekuensi tinggi seperti stok flash-sale.
- Bangun Route Handler SSE dengan `ReadableStream` dan `TextEncoder`, header `no-cache, no-transform`, serta cleanup idempoten di `request.signal` (`abort`) dan `cancel()`.
- Terapkan **backpressure** via `StockCoalescer` berbasis `Map` agar pembaruan berulang dipadatkan menjadi nilai terbaru sebelum di-flush ke React.
- Gunakan **exponential backoff** plus **jitter** saat reconnect guna mencegah thundering herd.
- Pisahkan event non-terminal (state lokal) dari transisi terminal (`PAID` / `EXPIRED`) yang memicu `router.refresh()` atau `updateTag`.
- Migrasikan polling `setInterval` maupun server Express `res.write` bertahap ke Route Handler App Router origin tunggal.

## Referensi resmi

- [MDN Web Docs — Using Server-Sent Events & `EventSource`](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
- [WHATWG HTML Standard — Server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html)
- [MDN Web Docs — `ReadableStream` (Streams API)](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream)
- [MDN Web Docs — The WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
- [Next.js Docs — Route Handlers (App Router)](https://nextjs.org/docs/app/getting-started/route-handlers)
- [Next.js Docs — `useRouter` (`router.refresh()`)](https://nextjs.org/docs/app/api-reference/functions/use-router)
- [Vitest Guide — Getting Started](https://vitest.dev/guide/)

## Checkpoint capstone

- [x] Status pembayaran QRIS sandbox diperbarui secara live melalui SSE Route Handler (`ReadableStream`, `Content-Type: text/event-stream`, cleanup `request.signal`) tanpa polling agresif pada [Capstone NusaMarket Milestone M2](../../capstone-nusamarket/README.md).
- [ ] Seluruh tick stok flash-sale di UI promo dialirkan melalui coalescing buffer berbatas dan reconnect memakai exponential backoff dengan jitter.
- [ ] Endpoint stream produksi di belakang CDN/proxy sudah terverifikasi tidak mengalami buffering chunk dan hanya memicu `router.refresh()` pada status terminal.

---

← [10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [12 · Performa rendering & pengalaman pengguna](../12-performa-rendering-dan-pengalaman-pengguna/README.md) →
