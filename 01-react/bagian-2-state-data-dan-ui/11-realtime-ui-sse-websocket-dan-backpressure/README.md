# Modul 11 · Real-time UI: SSE, WebSocket & backpressure

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md), [SSE](../../../05-lampiran/glosarium.md#sse), [Backpressure](../../../05-lampiran/glosarium.md#backpressure), Node.js `>= 26`, dan pnpm `>= 10`

Papan antrean di meja depan **AntreRapi** (`PT Antre Rapi Nusantara`) perlu menampilkan perubahan status pelanggan secara langsung saat resepsionis lain melakukan check-in, mengubah jadwal staf, atau menutup slot layanan. Namun, membuka koneksi persisten tanpa pengamanan memunculkan tiga kegagalan serius di production: lonjakan puluhan event per detik membekukan antarmuka karena re-render bertubi-tubi (**backpressure**), koneksi yang putus-sambung memicu badai reconnect serentak ke server, dan stream yang tetap menyala di tab latar belakang menguras baterai maupun kuota koneksi browser.

Modul ini membahas alasan arsitektural di balik pemilihan polling, [Server-Sent Events (SSE)](../../../05-lampiran/glosarium.md#sse), dan [WebSocket](../../../05-lampiran/glosarium.md#websocket), lalu memandu Anda membangun hook `useQueueSse` dan `useQueueWebSocket` dengan **exponential backoff**, **batch flusher** penahan backpressure, [Page Visibility API](../../../05-lampiran/glosarium.md#page-visibility-api), isolasi tenant (`BR-01`), serta **React 19 [`useOptimistic`](../../../05-lampiran/glosarium.md#use-optimistic)** yang disinkronkan dengan [TanStack Query 5](../../../05-lampiran/glosarium.md#tanstack-query).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membedakan trade-off teknis antara HTTP polling, Server-Sent Events (SSE), dan WebSocket berdasarkan arah komunikasi, protokol transport, beban server, serta karakteristik data antrean.
2. Merancang dan mengimplementasikan strategi ketahanan koneksi memakai exponential backoff berbatas atas (`maxMs`), jitter, serta penjadwalan jeda/sambung ulang otomatis berbasis Page Visibility API.
3. Membangun mekanisme penahan backpressure berupa fixed-window batch flusher (`createBatchFlusher`) dan deduplikasi tiket idempoten sebelum menulis pembaruan ke cache TanStack Query 5.
4. Menerapkan React 19 `useOptimistic` di dalam `startTransition` untuk aksi check-in instan yang melakukan rollback otomatis ketika server menolak permintaan, misalnya pada error `409 Conflict`.
5. Menguji hook dan alur real-time berbasis timer secara deterministik di Vitest 5 menggunakan dependency injection (`EventSourceFactory` dan `WebSocketFactory`) serta `vi.useFakeTimers()`.
6. Mengidentifikasi pola legacy seperti polling `setInterval`, manajemen `socket.io` manual tanpa cleanup, atau dispatch Redux per pesan, lalu merencanakan migrasi bertahap ke arsitektur stream modern.

---

## Konsep

### Masalah yang diselesaikan

Aplikasi operasional seperti **AntreRapi Console** tidak cukup memuat data sekali saat halaman dibuka. Pada akhir pekan, beberapa resepsionis membuka papan antrean yang sama dari desktop kasir, tablet meja depan, dan ponsel koordinator staf. Ketika satu staf menandai pelanggan sudah tiba (`CHECKIN`), layar lain harus ikut diperbarui dalam hitungan ratusan milidetik agar dua staf tidak memproses slot yang sama.

Pendekatan naif memicu tiga kegagalan utama:

1. **Backpressure di main thread:** Saat server mengirim puluhan hingga ratusan event per detik (misalnya sinkronisasi massal setelah jaringan pulih), menulis setiap event langsung ke state React memaksa puluhan siklus render berurutan. Karena [event loop](../../../05-lampiran/glosarium.md#event-loop) berbagi thread dengan interaksi pengguna, klik tombol check-in ikut tertunda dan frame budget 16,6 ms (60 fps) terlampaui.
2. **Badai reconnect (thundering herd):** Saat Wi-Fi outlet putus-sambung atau reverse proxy restart, ratusan tab mendeteksi error bersamaan. Tanpa penundaan bertingkat dan variasi acak (jitter), gelombang reconnect serentak dapat menjatuhkan server yang baru pulih.
3. **Koneksi hantu dan kebocoran lintas tenant:** Tanpa Page Visibility API, tab yang diminimalkan tetap menahan soket terbuka dan menguras baterai maupun kuota koneksi browser. Pada SaaS multi-tenant (`*.antrerapi.test`), berpindah tenant tanpa menutup stream lama, membuang buffer, dan memvalidasi `tenantSlug` berisiko membocorkan data klinik ke layar salon (`BR-01`).

Modul ini memisahkan **transport** (SSE/WebSocket), **stabilisasi aliran** (backoff, visibility, batching), **cache kebenaran** (TanStack Query 5), dan **umpan balik optimistis** (React 19 `useOptimistic`).

### Spektrum komunikasi real-time: polling, SSE, dan WebSocket

Sebelum menulis hook, pilih protokol transport paling sederhana yang memadai bagi kebutuhan bisnis. Memakai WebSocket untuk segala hal hanya memperumit proxy, autentikasi, dan pemeliharaan koneksi tanpa nilai tambah.

| Dimensi | HTTP Polling | Server-Sent Events (SSE) | WebSocket |
|---|---|---|---|
| Arah komunikasi | Client tarik berkala (`GET`) | Searah: server ke client | Dua arah (full-duplex) |
| Protokol transport | HTTP standar | HTTP (`text/event-stream`) | Upgrade ke `ws://` / `wss://` |
| Overhead header | Tinggi (tiap interval) | Rendah (1 koneksi panjang) | Sangat rendah |
| Reconnect bawaan | Tidak ada (manual) | Ada (`Last-Event-ID`) | Tidak ada (manual) |
| Cocok untuk | Data lambat (`>= 30` detik) | Papan antrean, notifikasi | Chat, kursor live, game |

**SSE** berjalan di atas HTTP normal dengan header `Content-Type: text/event-stream` dan pemisah pesan `\n\n`. Browser otomatis mem-parsing baris `data:` menjadi `onmessage`, sementara `id:` mendukung kelanjutan event lewat `Last-Event-ID`. Di atas HTTP/2, banyak stream berbagi satu koneksi TCP sehingga terhindar dari batas enam koneksi HTTP/1.1 per origin dan tetap kompatibel dengan cookie `HttpOnly`.

**WebSocket** membuka soket TCP full-duplex via `101 Switching Protocols`. Ia unggul saat client dan server sama-sama mengirim frame berlatensi rendah (misalnya kolaborasi jadwal atau chat), tetapi menuntut manajemen heartbeat ping/pong, reconnect manual, dan penyaringan duplikat sendiri.

Di **AntreRapi Console**, alur datanya asimetris: server mendorong perubahan tiket ke seluruh layar tenant, sedangkan aksi resepsionis dikirim via `POST` ber-[`Idempotency-Key`](../../../05-lampiran/glosarium.md#idempotency-key) (`BR-04`) agar tetap memperoleh status HTTP tegas (`200`, `409`, `422`). Karena itu, **SSE** menjadi pilihan utama untuk papan antrean.

### Arsitektur stream SSE, deduplikasi, dan isolasi tenant

Agar aliran event dari server menuju DOM tetap dapat diprediksi, kita memodelkan jalur data satu arah dengan batas tanggung jawab yang tegas di setiap tahap. Diagram berikut menggambarkan arsitektur lengkap di `kode/`:

```mermaid
flowchart LR
    A["Stream SSE Server (text/event-stream)"] -->|"JSON event"| B["Filter tenantSlug (BR-01)"]
    B -->|"Valid & cocok"| C["createBatchFlusher (200ms)"]
    C -->|"1 batch array"| D["mergeQueueTickets (Map dedup)"]
    D -->|"1x setQueryData"| E["TanStack Query Cache"]
    F["document.visibilityState"] -->|"hidden / visible"| G["useQueueSse (Pause / Reconnect)"]
    G -->|"Buka / tutup"| A
    H["Klik Check-in"] --> I["React 19 useOptimistic"]
    I -->|"Overlay sementara"| J["UI LiveQueueBoard"]
    E -->|"Sumber kebenaran"| J
    I -->|"Sukses: setQueryData / Gagal: rollback"| E
```

Tiga keputusan arsitektur menjaga alur tersebut tetap aman:

1. **Validasi `tenantSlug` di tepi transport:** Kecocokan `parsed.ticket.tenantSlug === tenantSlug` diperiksa tepat setelah `JSON.parse` (di dalam `try/catch`) sebelum event masuk buffer. Data tenant lain maupun payload malformed tidak pernah menyentuh cache TanStack Query.
2. **Isolasi `queryKey` per tenant:** `queueQueryKey(tenantSlug)` mengembalikan `['antrerapi', 'tenant', tenantSlug, 'live-queue'] as const`. Saat berpindah tenant, `App` memanggil `queryClient.removeQueries` untuk tenant lama, sementara cleanup `useQueueSse` menetapkan `disposed = true`, memanggil `flusher.dispose()`, dan menutup `activeSource` untuk mencegah [race condition](../../../05-lampiran/glosarium.md#race-condition).
3. **Deduplikasi idempoten via `Map`:** Pengiriman ulang event (at-least-once delivery) lazim terjadi saat proxy retry. `mergeQueueTickets` memetakan tiket lama dan batch baru ke `Map<string, QueueTicket>` sehingga beberapa update untuk `ticket.id` yang sama dalam satu batch tergabung menjadi entri terbaru dengan kompleksitas rata-rata `O(1)` tanpa duplikasi baris.

### Backpressure: batching, frame budget, dan batas buffer

**Backpressure** terjadi ketika laju pesan server melampaui kapasitas browser memproses state dan me-render DOM. Automatic batching React 19 memang menggabungkan update dalam satu event handler atau microtask, tetapi **tidak menggabungkan pesan SSE di macrotask berbeda** — dua puluh event `onmessage` yang tiba tiap 5 ms tetap memicu dua puluh siklus render terpisah.

Ada tiga strategi pengendalian laju:

- **[Debounce](../../../05-lampiran/glosarium.md#debounce):** Menunggu jeda hening sebelum eksekusi. Cocok untuk input pencarian, tetapi buruk bagi stream sibuk karena timer terus ter-reset sehingga UI mengalami starvation (tidak pernah di-render).
- **[Throttle](../../../05-lampiran/glosarium.md#throttle) sederhana:** Membatasi pemanggilan per interval dengan membuang event di tengah. Berbahaya untuk antrean karena tiket yang terlewat membuat data layar tidak konsisten.
- **Fixed-window batching (`createBatchFlusher`):** Event pertama saat `timerId === null` menyalakan timer `flushIntervalMs` (`200ms`). Event berikutnya selama jendela itu ditampung di `buffer` tanpa mereset timer, lalu seluruhnya di-flush sekaligus ke `setQueryData`. Tidak ada event hilang, dan render dibatasi maksimal lima kali per detik.

Di dalam `createBatchFlusher`, referensi `buffer` selalu ditukar ke array baru (`const batch = buffer; buffer = []; onFlush(batch);`) sebelum `onFlush` dipanggil agar push re-entrant di dalam callback tidak terhapus. Jendela `150–250ms` memberi keseimbangan optimal antara responsivitas visual dan beban CPU di tablet kasir. Pada traffic ekstrem production, tambahkan pula batas atas buffer (high-water mark) untuk memicu flush dini atau resync snapshot REST bila ukuran antrean melonjak tak wajar.

### Reconnect resilient: exponential backoff, jitter, dan Page Visibility API

Secara default, `EventSource` browser akan melakukan reconnect otomatis dengan jeda tetap sekitar 3 detik (atau mengikuti instruksi `retry:` dari server). Jeda tetap tersebut kurang tangguh ketika menghadapi gangguan berkepanjangan maupun pemadaman singkat yang menimpa ribuan pengguna sekaligus. Oleh karena itu, di dalam `useQueueSse`, handler `source.onerror` secara sengaja memanggil `source.close()` untuk mengambil alih kendali reconnect sepenuhnya dari browser.

Diagram state berikut menjelaskan siklus hidup koneksi pada `useQueueSse` dan `useQueueWebSocket`:

```mermaid
stateDiagram-v2
    [*] --> reconnecting: Mount hook & panggil connect()
    reconnecting --> connected: Event onopen (reset attempt = 0)
    connected --> reconnecting: onerror / onclose (tutup & jadwalkan backoff)
    reconnecting --> reconnecting: Timer habis & visibilityState visible
    connected --> paused: visibilityState menjadi hidden
    reconnecting --> paused: visibilityState menjadi hidden (batal timer & buffer)
    paused --> reconnecting: visibilityState kembali visible
    connected --> [*]: Unmount / ganti tenantSlug (dispose & close)
    reconnecting --> [*]: Unmount / ganti tenantSlug (dispose & close)
    paused --> [*]: Unmount / ganti tenantSlug (dispose & close)
```

Fungsi `computeBackoffMs` menghitung jeda pertumbuhan eksponensial berdasarkan jumlah kegagalan berurutan (`attempt`):

```typescript
const safeAttempt = Math.max(0, Math.floor(attempt));
const cappedBase = Math.min(maxMs, baseMs * 2 ** safeAttempt);
return Math.min(maxMs, Math.round(cappedBase * (1 + Math.max(0, jitterFactor))));
```

Dengan `baseMs = 500` dan `maxMs = 15000`, jeda berkembang `500 → 1000 → 2000 → 4000 → 8000 → 15000` ms. Nilai `attempt` hanya di-reset ke `0` di dalam `onopen` agar kegagalan beruntun tetap memperlebar interval retry. Clamp `Math.min(maxMs, ...)` di luar pengalian jitter menjamin batas atas tidak pernah ditembus. Di skala besar, Anda juga dapat memakai full jitter (`[0, cappedBase]`) untuk menyebarkan reconnect secara merata.

**Page Visibility API** (`document.visibilityState`) menutup koneksi saat tab menjadi `'hidden'`, membatalkan `reconnectTimer`, memanggil `flusher.dispose()`, dan mengubah status menjadi `'paused'`. Saat tab kembali `'visible'`, `connect()` dibuka ulang. Karena event selama `'paused'` dapat terlewat, production sebaiknya melengkapi reconnect pasca-jeda panjang dengan header `Last-Event-ID` atau resync snapshot REST (`invalidateQueries`).

### WebSocket dua arah untuk kolaborasi aktif

Hook `useQueueWebSocket` mendemonstrasikan kanal dua arah dengan memanfaatkan ulang `computeBackoffMs`, `createBatchFlusher`, `mergeQueueTickets`, dan `queueQueryKey`. Tiga detail penting membedakannya dari SSE:

1. **Guard `scheduleReconnect()`:** Browser sering memicu `onerror` dan `onclose` sekaligus untuk satu kali putus koneksi. Pemeriksaan `if (disposed || reconnectTimer !== null || document.visibilityState === 'hidden') return;` mencegah timer ganda dan kenaikan `attempt` dua kali lipat.
2. **Stabilitas via `useRef`:** `socketRef` menyimpan koneksi aktif untuk perintah keluar (`sendCheckin`), sedangkan `createWebSocketRef` menjaga agar factory inline dari parent tidak me-reset koneksi setiap render.
3. **Nilai balik eksplisit:** `sendCheckin` mengembalikan `boolean` (`false` bila belum `'connected'`) supaya UI dapat memberi umpan balik jelas alih-alih menghilangkan perintah diam-diam.

### React 19 `useOptimistic` dan sinkronisasi dengan TanStack Query 5

React 19 [`useOptimistic`](../../../05-lampiran/glosarium.md#use-optimistic) memisahkan **sumber kebenaran terkonfirmasi** (`queueQuery.data`) dari **proyeksi optimistis sementara** (`optimisticTickets`). Saat tidak ada transisi aktif, keduanya identik. Ketika resepsionis mengklik check-in di dalam `startTransition(async () => { ... })`, `applyOptimisticCheckin(ticket.id)` menampilkan `'CHECKIN'` seketika tanpa menyentuh cache TanStack Query.

Jika event SSE memperbarui tiket lain (`Q-02`) selama request check-in `Q-01` masih berlangsung, pembaruan tersebut tetap tergabung mulus karena updater `useOptimistic` diterapkan di atas `queueQuery.data` terbaru. Saat server menyetujui (`res.ok`), `queryClient.setQueryData` meng-commit status ke cache kebenaran; saat server menolak (misalnya `409 Conflict`) atau melempar error, transisi berakhir dan React otomatis **me-rollback** tampilan kembali ke `queueQuery.data` tanpa risiko [stale closure](../../../05-lampiran/glosarium.md#stale-closure). Sementara itu, opsi `staleTime: Infinity` pada `useQuery` menjadikan cache sebagai proyeksi push-updated agar fokus tab tidak memicu refetch yang tidak perlu.

### Pengujian deterministik untuk alur asinkron berbasis waktu

Test real-time yang bergantung pada `sleep` nyata berjalan lambat dan mudah flaky di CI. Proyek ini mengatasinya lewat dua prinsip: **dependency injection transport** (`EventSourceFactory` dan `WebSocketFactory` ber-interface ramping) agar test bisa menyuntikkan stream palsu tanpa menimpa global browser, serta **fake timers** (`vi.useFakeTimers()` + `vi.advanceTimersByTimeAsync(ms)`) yang selalu dipulihkan di `afterEach` bersama `vi.restoreAllMocks()`, reset `document.visibilityState` ke `'visible'`, dan `cleanup()`.

### Legacy Bridge Note

Saat bekerja di codebase React produksi yang sudah berumur beberapa tahun, Anda hampir pasti akan menemui tiga pola real-time legacy berikut:

**1. Polling `setInterval` kasar di dalam `useEffect`:**

```typescript
// Pseudo-code, tidak untuk dijalankan
useEffect(() => {
  const id = setInterval(() => {
    fetch('/api/queue')
      .then((res) => res.json())
      .then(setTickets);
  }, 3000);
  return () => clearInterval(id);
}, []);
```

Pola ini memboroskan request HTTP ketika tidak ada perubahan data, tetap berjalan saat tab disembunyikan, dan rentan terhadap race condition ketika respons lambat dari detik ke-3 tiba belakangan menimpa respons cepat dari detik ke-6.

**2. `socket.io` manual dan Redux Toolkit/thunk klasik per pesan:**
Banyak aplikasi lama membuka koneksi `socket.io` sebagai singleton modul lalu memasang `socket.on('ticket_updated', (dto) => store.dispatch(queueSlice.actions.upsertTicket(dto)))` di berbagai komponen tanpa membersihkan listener saat unmount. Lebih buruk lagi, setiap pesan tunggal langsung memicu dispatch Redux atau memaksa `useReducer` raksasa yang menggabungkan status soket, filter pencarian, daftar tiket, modal aktif, serta status loading dalam satu objek raksasa. Setiap satu tiket berubah, selector yang kurang sempit atau komponen yang dibungkus `React.memo` membabi buta tetap memicu re-render besar dan menyulitkan penelusuran bug.

| Pola Legacy | Risiko Utama | Migrasi Bertahap |
|---|---|---|
| `setInterval` polling | Request konstan, tab background aktif, response overlap | Ganti dengan `useQueueSse` + `Page Visibility API` |
| `socket.io` listener global tanpa `off()` | Listener duplikat, bocor lintas tenant | Bungkus di hook ber-cleanup dengan isolasi `tenantSlug` |
| Dispatch Redux / `useReducer` raksasa per pesan | Re-render masif saat burst, `React.memo` membabi buta | Kumpulkan via `createBatchFlusher`, lalu tulis 1 batch ke TanStack Query 5 |
| Rollback manual dengan snapshot `prevState` | Stale closure, menimpa update SSE lain | Gunakan React 19 `useOptimistic` di dalam `startTransition` |

Migrasikan satu fitur papan antrean paling sibuk terlebih dahulu, lalu ukur penurunan jumlah render dan request latar belakang sebelum memperluas ke modul lain.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m11-realtime-sse-backpressure`) dibangun memakai **React 19.3.1**, **TanStack Query 5.108.7**, **TypeScript 7.0.2** (strict), **Vite 8.4.2**, dan **Vitest 5.1.2** dengan environment `happy-dom`. Pada bagian praktik ini, kita menelusuri seluruh file inti secara berurutan dari lapisan domain murni hingga komponen UI dan pengujian.

### Langkah 1 · Logika domain: backoff, batch flusher, dan deduplikasi

File `src/domain/realtime-queue.ts` sengaja ditulis sebagai TypeScript murni tanpa ketergantungan pada React maupun API DOM. Pemisahan ini memudahkan penalaran, penggunaan ulang lintas hook SSE dan WebSocket, serta pengujian unit yang cepat.

```typescript
// File: src/domain/realtime-queue.ts
export type TenantSlug = 'salon-melati.antrerapi.test' | 'klinik-sehat.antrerapi.test';

export interface QueueTicket {
  id: string;
  tenantSlug: TenantSlug;
  customerName: string;
  status: 'MENUNGGU' | 'CHECKIN';
  updatedAtIso: string;
}

export interface QueueEvent {
  type: 'ticket_updated';
  ticket: QueueTicket;
}

export function computeBackoffMs(
  attempt: number,
  baseMs = 500,
  maxMs = 15000,
  jitterFactor = 0,
): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  const cappedBase = Math.min(maxMs, baseMs * 2 ** safeAttempt);
  return Math.min(maxMs, Math.round(cappedBase * (1 + Math.max(0, jitterFactor))));
}

export function createBatchFlusher<T>(
  flushIntervalMs: number,
  onFlush: (items: readonly T[]) => void,
) {
  let buffer: T[] = [];
  let timerId: ReturnType<typeof setTimeout> | null = null;

  function flushNow() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (buffer.length === 0) {
      return;
    }
    const batch = buffer;
    buffer = [];
    onFlush(batch);
  }

  function push(item: T) {
    buffer.push(item);
    if (timerId === null) {
      timerId = setTimeout(flushNow, flushIntervalMs);
    }
  }

  function dispose() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    buffer = [];
  }

  return { push, flushNow, dispose };
}

export function mergeQueueTickets(
  current: readonly QueueTicket[],
  events: readonly QueueEvent[],
): QueueTicket[] {
  const byId = new Map<string, QueueTicket>();
  for (const ticket of current) {
    byId.set(ticket.id, ticket);
  }
  for (const event of events) {
    byId.set(event.ticket.id, event.ticket);
  }
  return Array.from(byId.values());
}
```

Perhatikan bagaimana `computeBackoffMs` selalu menormalkan `attempt` negatif atau pecahan menggunakan `Math.max(0, Math.floor(attempt))`, menolak `jitterFactor` negatif, dan mem-clamp hasil akhir kembali ke `maxMs`. Pada `createBatchFlusher`, `flushNow()` juga diekspos agar pemanggil dapat mengosongkan sisa buffer secara manual ketika dibutuhkan (misalnya sebelum navigasi kritis), sedangkan `dispose()` membatalkan timer sekaligus membuang buffer agar tidak menulis data basi setelah unmount atau pergantian tenant.

### Langkah 2 · Hook `useQueueSse` dengan backoff, batching, dan Page Visibility API

File `src/hooks/use-queue-sse.ts` menyatukan utilitas domain ke siklus hidup komponen React. Kita mendefinisikan adapter tipis `EventSourceLike` dan `defaultEventSourceFactory` agar hook tetap berjalan mulus baik di browser asli, saat evaluasi SSR tanpa global `EventSource`, maupun ketika menerima stub palsu di Vitest.

```typescript
// File: src/hooks/use-queue-sse.ts
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  computeBackoffMs,
  createBatchFlusher,
  mergeQueueTickets,
  type QueueEvent,
  type QueueTicket,
  type TenantSlug,
} from '../domain/realtime-queue.ts';

export type ConnectionState = 'connected' | 'reconnecting' | 'paused';

export interface EventSourceLike {
  onopen: (() => void) | null;
  onmessage: ((event: { data: string }) => void) | null;
  onerror: (() => void) | null;
  close: () => void;
}

export type EventSourceFactory = (url: string) => EventSourceLike;

export function queueQueryKey(tenantSlug: TenantSlug) {
  return ['antrerapi', 'tenant', tenantSlug, 'live-queue'] as const;
}

function defaultEventSourceFactory(url: string): EventSourceLike {
  if (typeof EventSource === 'undefined') {
    return {
      onopen: null,
      onmessage: null,
      onerror: null,
      close: () => {},
    };
  }
  const es = new EventSource(url);
  return {
    set onopen(fn: (() => void) | null) {
      es.onopen = fn ? () => fn() : null;
    },
    get onopen() {
      return null;
    },
    set onmessage(fn: ((event: { data: string }) => void) | null) {
      es.onmessage = fn ? (ev) => fn({ data: String(ev.data) }) : null;
    },
    get onmessage() {
      return null;
    },
    set onerror(fn: (() => void) | null) {
      es.onerror = fn ? () => fn() : null;
    },
    get onerror() {
      return null;
    },
    close: () => es.close(),
  };
}

export function useQueueSse({
  tenantSlug,
  flushIntervalMs = 200,
  baseBackoffMs = 500,
  jitterFactor = 0,
  createEventSource = defaultEventSourceFactory,
}: {
  tenantSlug: TenantSlug;
  flushIntervalMs?: number;
  baseBackoffMs?: number;
  jitterFactor?: number;
  createEventSource?: EventSourceFactory;
}): ConnectionState {
  const queryClient = useQueryClient();
  const [connectionState, setConnectionState] = useState<ConnectionState>('reconnecting');

  useEffect(() => {
    let activeSource: EventSourceLike | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let disposed = false;

    const flusher = createBatchFlusher<QueueEvent>(flushIntervalMs, (batch) => {
      queryClient.setQueryData<readonly QueueTicket[]>(queueQueryKey(tenantSlug), (prev = []) =>
        mergeQueueTickets(prev, batch),
      );
    });

    function clearReconnectTimer() {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    }

    function connect() {
      if (disposed || document.visibilityState === 'hidden') {
        setConnectionState('paused');
        return;
      }
      clearReconnectTimer();
      activeSource?.close();

      const source = createEventSource(
        `https://api.antrerapi.test/v1/tenants/${tenantSlug}/queue/stream`,
      );
      activeSource = source;

      source.onopen = () => {
        if (!disposed) {
          attempt = 0;
          setConnectionState('connected');
        }
      };

      source.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as QueueEvent;
          if (parsed.ticket.tenantSlug === tenantSlug) {
            flusher.push(parsed);
          }
        } catch {
          // Abaikan payload malformed dari stream.
        }
      };

      source.onerror = () => {
        if (disposed) {
          return;
        }
        source.close();
        setConnectionState('reconnecting');
        const delayMs = computeBackoffMs(attempt, baseBackoffMs, 15000, jitterFactor);
        attempt += 1;
        reconnectTimer = setTimeout(connect, delayMs);
      };
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        clearReconnectTimer();
        flusher.dispose();
        activeSource?.close();
        activeSource = null;
        setConnectionState('paused');
      } else {
        connect();
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    connect();

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearReconnectTimer();
      flusher.dispose();
      activeSource?.close();
    };
  }, [tenantSlug, flushIntervalMs, baseBackoffMs, jitterFactor, createEventSource, queryClient]);

  return connectionState;
}
```

Cermati dua poin teknis pada `useQueueSse`. Pertama, `source.onmessage` melakukan pemeriksaan `parsed.ticket.tenantSlug === tenantSlug` sebelum meneruskan event ke `flusher.push`. Kedua, `createEventSource` tercantum di dependency array `useEffect`, sehingga konsumen di luar test harus meneruskan fungsi stabil (didefinisikan di level modul atau dibungkus `useCallback`) agar stream tidak tertutup dan terbuka ulang pada setiap render.

### Langkah 3 · Pembanding dua arah: hook `useQueueWebSocket`

Ketika Anda membutuhkan kanal dua arah, `src/hooks/use-queue-websocket.ts` menunjukkan pola padanan untuk WebSocket. Perhatikan penggunaan `createWebSocketRef` untuk menjaga stabilitas koneksi, fungsi `scheduleReconnect` untuk mencegah timer ganda ketika `onerror` dan `onclose` beruntun, serta pengembalian nilai `boolean` pada `sendCheckin`.

```typescript
// File: src/hooks/use-queue-websocket.ts
// ...
export function useQueueWebSocket({
  tenantSlug,
  flushIntervalMs = 200,
  baseBackoffMs = 500,
  jitterFactor = 0,
  createWebSocket = defaultWebSocketFactory,
}: {
  tenantSlug: TenantSlug;
  flushIntervalMs?: number;
  baseBackoffMs?: number;
  jitterFactor?: number;
  createWebSocket?: WebSocketFactory;
}): {
  connectionState: ConnectionState;
  sendCheckin: (ticketId: string) => boolean;
} {
  const queryClient = useQueryClient();
  const [connectionState, setConnectionState] = useState<ConnectionState>('reconnecting');
  const socketRef = useRef<WebSocketLike | null>(null);
  const createWebSocketRef = useRef(createWebSocket);
  createWebSocketRef.current = createWebSocket;

  useEffect(() => {
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let disposed = false;

    const flusher = createBatchFlusher<QueueEvent>(flushIntervalMs, (batch) => {
      queryClient.setQueryData<readonly QueueTicket[]>(queueQueryKey(tenantSlug), (prev = []) =>
        mergeQueueTickets(prev, batch),
      );
    });

    function clearReconnectTimer() {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    }

    function scheduleReconnect() {
      if (disposed || reconnectTimer !== null || document.visibilityState === 'hidden') {
        return;
      }
      setConnectionState('reconnecting');
      const delayMs = computeBackoffMs(attempt, baseBackoffMs, 15000, jitterFactor);
      attempt += 1;
      reconnectTimer = setTimeout(connect, delayMs);
    }

    function connect() {
      if (disposed || document.visibilityState === 'hidden') {
        setConnectionState('paused');
        return;
      }
      clearReconnectTimer();
      socketRef.current?.close();

      const socket = createWebSocketRef.current(
        `wss://api.antrerapi.test/v1/tenants/${tenantSlug}/queue/ws`,
      );
      socketRef.current = socket;

      socket.onopen = () => {
        if (!disposed) {
          attempt = 0;
          setConnectionState('connected');
        }
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as QueueEvent;
          if (parsed.ticket.tenantSlug === tenantSlug) {
            flusher.push(parsed);
          }
        } catch {
          // Abaikan frame JSON malformed.
        }
      };

      socket.onerror = () => {
        socket.close();
        scheduleReconnect();
      };

      socket.onclose = () => {
        scheduleReconnect();
      };
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        clearReconnectTimer();
        flusher.dispose();
        socketRef.current?.close();
        socketRef.current = null;
        setConnectionState('paused');
      } else {
        connect();
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    connect();

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearReconnectTimer();
      flusher.dispose();
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [tenantSlug, flushIntervalMs, baseBackoffMs, jitterFactor, queryClient]);

  const sendCheckin = useCallback(
    (ticketId: string): boolean => {
      const socket = socketRef.current;
      if (!socket || connectionState !== 'connected') {
        return false;
      }
      socket.send(
        JSON.stringify({
          type: 'checkin_request',
          tenantSlug,
          ticketId,
        }),
      );
      return true;
    },
    [connectionState, tenantSlug],
  );

  return { connectionState, sendCheckin };
}
```

Perhatikan kesamaan struktur yang sengaja dijaga antara `useQueueSse` dan `useQueueWebSocket`: keduanya berbagi `ConnectionState`, `queueQueryKey`, `computeBackoffMs`, `createBatchFlusher`, serta `mergeQueueTickets`. Di tim besar, keseragaman kontrak seperti ini memudahkan engineer berpindah fitur tanpa mempelajari ulang mekanisme cache maupun backoff yang berbeda-beda.

### Langkah 4 · UI papan antrean dengan React 19 `useOptimistic` dan isolasi tenant di `App`

Komponen `src/components/live-queue-board.tsx` menghubungkan `useQueueSse`, `useQuery`, dan `useOptimistic`. Sementara itu, `src/app.tsx` bertanggung jawab membersihkan seluruh cache TanStack Query tenant sebelumnya ketika resepsionis mengganti cabang aktif (`BR-01`).

```tsx
// File: src/components/live-queue-board.tsx
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { startTransition, useOptimistic, useState } from 'react';
import {
  mergeQueueTickets,
  type QueueTicket,
  type TenantSlug,
} from '../domain/realtime-queue.ts';
import {
  type EventSourceFactory,
  queueQueryKey,
  useQueueSse,
} from '../hooks/use-queue-sse.ts';

export const INITIAL_TICKETS: readonly QueueTicket[] = [
  {
    id: 'Q-01',
    tenantSlug: 'salon-melati.antrerapi.test',
    customerName: 'Ayu Lestari',
    status: 'MENUNGGU',
    updatedAtIso: '2026-12-16T03:00:00.000Z',
  },
];

export function LiveQueueBoard({
  tenantSlug,
  createEventSource,
  onCheckinTicket = async (ticketId) => ({ ok: true as const, ticketId }),
  flushIntervalMs = 200,
  baseBackoffMs = 500,
}: {
  tenantSlug: TenantSlug;
  createEventSource?: EventSourceFactory;
  onCheckinTicket?: (
    ticketId: string,
  ) => Promise<{ ok: true; ticketId: string } | { ok: false; message: string }>;
  flushIntervalMs?: number;
  baseBackoffMs?: number;
}) {
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const connectionState = useQueueSse({
    tenantSlug,
    flushIntervalMs,
    baseBackoffMs,
    ...(createEventSource ? { createEventSource } : {}),
  });

  const queueQuery = useQuery({
    queryKey: queueQueryKey(tenantSlug),
    queryFn: async () =>
      INITIAL_TICKETS.filter((item) => item.tenantSlug === tenantSlug),
    initialData: () =>
      INITIAL_TICKETS.filter((item) => item.tenantSlug === tenantSlug),
    staleTime: Infinity,
  });

  const [optimisticTickets, applyOptimisticCheckin] = useOptimistic(
    queueQuery.data,
    (current, ticketId: string) =>
      current.map((item) =>
        item.id === ticketId ? { ...item, status: 'CHECKIN' as const } : item,
      ),
  );

  function handleCheckin(ticket: QueueTicket) {
    setErrorMessage(null);
    startTransition(async () => {
      applyOptimisticCheckin(ticket.id);
      try {
        const res = await onCheckinTicket(ticket.id);
        if (!res.ok) {
          setErrorMessage(res.message);
          return;
        }
        queryClient.setQueryData<readonly QueueTicket[]>(queueQueryKey(tenantSlug), (prev = []) =>
          mergeQueueTickets(prev, [
            {
              type: 'ticket_updated',
              ticket: { ...ticket, status: 'CHECKIN' },
            },
          ]),
        );
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Check-in gagal.');
      }
    });
  }

  return (
    <section className="panel" aria-labelledby="live-queue-heading">
      <h2 id="live-queue-heading">Papan antrean live ({tenantSlug})</h2>
      <p aria-live="polite">
        Status stream SSE: <strong data-testid="sse-status">{connectionState}</strong>
      </p>

      {errorMessage ? (
        <p role="alert" className="error-banner">
          {errorMessage}
        </p>
      ) : null}

      <ul>
        {optimisticTickets.map((ticket) => (
          <li key={ticket.id}>
            <strong>{ticket.id}</strong> — {ticket.customerName} ·{' '}
            <span data-testid={`ticket-status-${ticket.id}`}>{ticket.status}</span>{' '}
            {ticket.status === 'MENUNGGU' ? (
              <button type="button" onClick={() => handleCheckin(ticket)}>
                Check-in {ticket.id}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
```

Perhatikan penggunaan `aria-live="polite"` pada status stream agar screen reader mengumumkan perubahan koneksi tanpa memotong ucapan aktif, serta `role="alert"` khusus untuk banner kegagalan check-in yang memang mendesak. Pada `src/app.tsx`, pembersihan cache dilakukan sebelum `setTenantSlug` dijalankan agar tidak ada satu frame pun tempat daftar tiket tenant lama tampil di bawah header tenant baru.

```tsx
// File: src/app.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { LiveQueueBoard } from './components/live-queue-board.tsx';
import type { TenantSlug } from './domain/realtime-queue.ts';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

export function App() {
  const [tenantSlug, setTenantSlug] = useState<TenantSlug>('salon-melati.antrerapi.test');

  function handleSwitchTenant(nextTenant: TenantSlug) {
    // BR-01: Bersihkan seluruh cache TanStack Query tenant sebelumnya saat berpindah tenant.
    queryClient.removeQueries({ queryKey: ['antrerapi', 'tenant', tenantSlug] });
    setTenantSlug(nextTenant);
  }

  return (
    <QueryClientProvider client={queryClient}>
      <div className="app-shell">
        <header className="toolbar">
          <h1>AntreRapi Console · Modul 11 Real-time SSE &amp; Backpressure</h1>
          <select
            aria-label="Pilih tenant"
            value={tenantSlug}
            onChange={(e) => handleSwitchTenant(e.target.value as TenantSlug)}
          >
            <option value="salon-melati.antrerapi.test">salon-melati.antrerapi.test</option>
            <option value="klinik-sehat.antrerapi.test">klinik-sehat.antrerapi.test</option>
          </select>
        </header>
        <main>
          <LiveQueueBoard tenantSlug={tenantSlug} />
        </main>
      </div>
    </QueryClientProvider>
  );
}
```

### Langkah 5 · Verifikasi burst 20 event, rollback `useOptimistic`, dan isolasi tenant

Cuplikan utama dari `test/realtime-backpressure.test.tsx` memperlihatkan bagaimana 20 event burst untuk 10 tiket digabung bersama 1 pesan bocor dari tenant lain (`klinik-sehat.antrerapi.test`). Test memastikan pesan tenant lain diabaikan, `setQueryData` belum berjalan sebelum interval `200ms`, lalu berjalan tepat 1 kali setelah jam palsu digeser `205ms`.

```tsx
// File: test/realtime-backpressure.test.tsx
// ...
    // Burst 20 pesan untuk 10 tiket + 1 pesan tenant lain yang harus diabaikan (BR-01)
    await act(async () => {
      firstStream.onmessage?.({
        data: JSON.stringify({
          type: 'ticket_updated',
          ticket: {
            id: 'Q-999',
            tenantSlug: 'klinik-sehat.antrerapi.test',
            customerName: 'Tenant Bocor',
            status: 'MENUNGGU',
            updatedAtIso: '2026-12-16T03:00:00.000Z',
          },
        }),
      });
      for (let i = 1; i <= 20; i += 1) {
        const ticketId = `Q-${String((i % 10) + 10)}`;
        firstStream.onmessage?.({
          data: JSON.stringify({
            type: 'ticket_updated',
            ticket: {
              id: ticketId,
              tenantSlug: 'salon-melati.antrerapi.test',
              customerName: `Pelanggan ${ticketId}`,
              status: 'MENUNGGU',
              updatedAtIso: '2026-12-16T03:00:00.000Z',
            },
          }),
        });
      }
    });
    expect(screen.queryByText(/Pelanggan Q-10/)).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(205);
    });
    expect(setQueryDataSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Pelanggan Q-10/)).toBeTruthy();
    expect(screen.queryByText(/Tenant Bocor/)).toBeNull();
// ...
```

### Menjalankan dan menguji

Jalankan perintah berikut dari direktori `kode/` untuk memasang dependency, menjalankan typecheck strict TypeScript 7, build production Vite 8, suite Vitest 5, serta skrip verifikasi lengkap modul:

```powershell
cd 01-react/bagian-2-state-data-dan-ui/11-realtime-ui-sse-websocket-dan-backpressure/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 11 React · Real-time UI, SSE & Backpressure ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production Vite 8 + SSE + useOptimistic terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 11 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu batasi koneksi SSE dan WebSocket dengan `maxMs` exponential backoff ditambah jitter acak, tutup stream pada cleanup `useEffect` maupun saat `document.visibilityState === 'hidden'`, dan lakukan sinkronisasi ulang snapshot REST setelah reconnect panjang. Tanpa batas atas, jitter, dan resync, gangguan jaringan singkat berpotensi memicu badai reconnect serentak sekaligus meninggalkan data antrean yang tertinggal diam-diam.

Berikut standar teknis yang perlu Anda terapkan ketika membawa pola modul ini ke environment production:

- **Sertakan jitter acak dan jaga agar hasil akhir tetap ter-cap `maxMs`:** Di `kode/`, nilai default `jitterFactor = 0` dipakai agar test unit deterministik. Saat dipakai di production, berikan faktor acak seperti `Math.random() * 0.25` (atau varian full jitter di server-orchestrated client) supaya ribuan tab kasir tidak menembak endpoint stream pada milidetik yang sama.
- **Prioritaskan HTTP/2 untuk SSE:** Pada HTTP/1.1, browser membatasi sekitar enam koneksi simultan per origin sehingga membuka beberapa tab AntreRapi sekaligus dapat menyumbat request API `POST`/`GET` normal. Mengaktifkan HTTP/2 di CDN atau reverse proxy memungkinkan seluruh stream SSE dan request API di origin tersebut berbagi satu koneksi TCP.
- **Terapkan isolasi multi-tenant ganda (`BR-01`):** Jangan hanya mengandalkan filter URL. Tetap periksa `tenantSlug` di setiap payload event masuk, pisahkan `queryKey` berdasarkan `tenantSlug`, dan panggil `queryClient.removeQueries` saat pergantian cabang maupun logout agar tidak ada sisa data dalam memori.
- **Gunakan cookie `HttpOnly` alih-alih token di query string:** API native `EventSource` tidak mendukung header kustom seperti `Authorization: Bearer ...`. Hindari menaruh access token di URL (`?token=...`) karena rawan tercatat di log reverse proxy dan riwayat browser. Manfaatkan session cookie `HttpOnly; Secure; SameSite=Lax` lewat BFF pada domain yang sama.
- **Tetapkan batas tinggi buffer (bounded buffer) dan strategi resync:** Jika sebuah bug backend membanjiri client dengan ribuan pesan per detik, jangan biarkan array `buffer` tumbuh tanpa batas hingga memicu out-of-memory di tab mobile. Terapkan flush dini atau invalidate snapshot REST saat ukuran batch melewati ambang aman.
- **Lindungi aksesibilitas dari spam screen reader:** Pasang `aria-live="polite"` hanya pada indikator status koneksi atau ringkasan agregat (bukan pada seluruh baris tiket yang berubah tiap 200 ms), supaya pengguna screen reader tidak tenggelam dalam pengumuman beruntun saat jam sibuk.
- **Format nominal uang dari payload stream dengan benar:** Apabila event tiket menyertakan nilai deposit atau biaya layanan (misalnya `150000` dalam integer Rupiah), selalu format di lapisan presentasi memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 })` — jangan pernah mengirim atau menghitung string harga berformat di payload stream.
- **Kirim metrik observability client-side:** Catat counter reconnect, alasan terputus (`onerror`, `hidden`, `unmount`), durasi jeda hingga `connected`, dan distribusi ukuran batch flush. Metrik tersebut mempermudah tim mendeteksi lonjakan latency atau konfigurasi proxy timeout (`proxy_read_timeout`) yang terlalu pendek.
- **Gunakan `vi.useFakeTimers()` dan pulihkan di `afterEach`:** Pastikan semua test berbasis waktu mengembalikan timer asli dan `document.visibilityState` agar suite Vitest tetap cepat dan bebas efek samping lintas test.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Memanggil fungsi updater `useOptimistic` (seperti `applyOptimisticCheckin(...)`) di luar `startTransition` atau Form/Server Action React 19 akan memicu peringatan dan error runtime. React mewajibkan pembaruan optimistis terikat pada sebuah transisi aktif agar ia mengetahui kapan status sementara tersebut harus dipertahankan dan kapan harus di-commit atau di-rollback.

### 1. Memanggil `setQueryData` langsung untuk setiap event SSE

Salah:

```typescript
// Pseudo-code, tidak untuk dijalankan
source.onmessage = (event) => {
  const parsed = JSON.parse(event.data) as QueueEvent;
  queryClient.setQueryData(key, (prev = []) => [...prev, parsed.ticket]);
};
```

**Akibatnya:** Ketika 50 event tiba dalam rentang 100 ms pada awal jam operasional, TanStack Query memicu 50 siklus pemberitahuan subscriber dan React menjalankan 50 siklus render beruntun di main thread. Selain itu, spread `[...prev, parsed.ticket]` menciptakan duplikasi baris setiap kali event tiket yang sama dikirim ulang.

Benar:

```typescript
// Kumpulkan event ke batch flusher dan deduplikasi lewat mergeQueueTickets
source.onmessage = (event) => {
  try {
    const parsed = JSON.parse(event.data) as QueueEvent;
    if (parsed.ticket.tenantSlug === tenantSlug) {
      flusher.push(parsed);
    }
  } catch {
    // Abaikan payload malformed dari stream.
  }
};
```

### 2. Lupa menutup `EventSource` lama saat error atau cleanup

Salah:

```typescript
// Pseudo-code, tidak untuk dijalankan
source.onerror = () => {
  setTimeout(connect, 1000);
};
```

**Akibatnya:** Koneksi lama yang gagal tidak ditutup sehingga browser menumpuk koneksi paralel setiap kali jaringan goyah. Pada origin HTTP/1.1, batas enam koneksi per domain segera habis dan permintaan penting seperti `POST /checkin` ikut macet tanpa batas waktu. Di React 19 Strict Mode saat development (yang menjalankan mount–cleanup–mount dua kali), kekurangan cleanup bahkan langsung menggandakan stream sejak detik pertama halaman dibuka.

Benar:

```typescript
// Tutup koneksi lama dan jadwalkan ulang memakai backoff bertingkat + batas maxMs
source.onerror = () => {
  if (disposed) {
    return;
  }
  source.close();
  setConnectionState('reconnecting');
  const delayMs = computeBackoffMs(attempt, baseBackoffMs, 15000, jitterFactor);
  attempt += 1;
  reconnectTimer = setTimeout(connect, delayMs);
};
```

### 3. Menggandakan status optimistis secara manual di `useState`

Salah:

```typescript
// Pseudo-code, tidak untuk dijalankan
async function handleCheckin(ticket: QueueTicket) {
  setTickets((prev) => prev.map((t) => (t.id === ticket.id ? { ...t, status: 'CHECKIN' } : t)));
  const res = await onCheckinTicket(ticket.id);
  if (!res.ok) {
    // Rawan stale closure dan menimpa event SSE tiket lain yang masuk saat menunggu!
    setTickets(snapshotBeforeClick);
  }
}
```

**Akibatnya:** Jika selama request check-in `Q-01` berjalan terdapat event SSE baru yang memperbarui tiket `Q-02`, mengembalikan `snapshotBeforeClick` akan secara tidak sengaja menghapus pembaruan `Q-02`. Selain itu, jika pengguna mengklik dua tiket berbeda secara beruntun, state rollback bisa saling menimpa.

Benar:

```typescript
// Gunakan useOptimistic di dalam startTransition di atas cache TanStack Query
function handleCheckin(ticket: QueueTicket) {
  setErrorMessage(null);
  startTransition(async () => {
    applyOptimisticCheckin(ticket.id);
    const res = await onCheckinTicket(ticket.id);
    if (!res.ok) {
      setErrorMessage(res.message);
      return;
    }
    queryClient.setQueryData<readonly QueueTicket[]>(queueQueryKey(tenantSlug), (prev = []) =>
      mergeQueueTickets(prev, [{ type: 'ticket_updated', ticket: { ...ticket, status: 'CHECKIN' } }]),
    );
  });
}
```

### 4. Meneruskan factory inline tanpa `useRef` atau membiarkan `onerror` + `onclose` menggandakan timer WebSocket

Salah:

```typescript
// Pseudo-code, tidak untuk dijalankan
socket.onerror = () => {
  attempt += 1;
  setTimeout(connect, computeBackoffMs(attempt));
};
socket.onclose = () => {
  attempt += 1;
  setTimeout(connect, computeBackoffMs(attempt));
};
```

**Akibatnya:** Satu kegagalan koneksi WebSocket kerap memicu `onerror` lalu `onclose` berurutan. Tanpa guard `reconnectTimer !== null`, dua timer reconnect berjalan paralel dan `attempt` melonjak dua kali lebih cepat dari semestinya. Hal yang sama juga terjadi bila komponen induk meneruskan `createEventSource={() => new EventSource(...)}` inline pada hook yang menempatkan factory di dependency array `useEffect`.

Benar:

```typescript
// Satukan penjadwalan retry dalam satu guard agar tidak ada timer ganda
function scheduleReconnect() {
  if (disposed || reconnectTimer !== null || document.visibilityState === 'hidden') {
    return;
  }
  setConnectionState('reconnecting');
  const delayMs = computeBackoffMs(attempt, baseBackoffMs, 15000, jitterFactor);
  attempt += 1;
  reconnectTimer = setTimeout(connect, delayMs);
}
```

---

## Di dunia nyata

Bayangkan operasional Sabtu pagi di sebuah cabang `salon-melati.antrerapi.test` yang menggunakan **AntreRapi Console** pada tiga perangkat sekaligus: monitor desktop di kasir utama, tablet resepsionis di pintu masuk, dan ponsel manajer cabang. Menjelang pukul 10.00 WIB, belasan pelanggan dengan booking terjadwal maupun walk-in datang bersamaan, termasuk transaksi deposit layanan perawatan sebesar Rp150.000 (diformat di UI memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 })`).

Di jaringan seluler atau Wi-Fi outlet yang sesekali melemah, skenario lapangan berikut terjadi setiap minggu:

1. **Koneksi goyah lima detik:** Router outlet mengalami micro-disconnect ketika resepsionis memindahkan status lima pelanggan. Tanpa `source.close()` dan exponential backoff ber-jitter, ketiga perangkat dan ratusan tab tenant lain yang terhubung ke cluster backend yang sama akan menembak ulang endpoint SSE secara bersamaan begitu gateway pulih. Dengan `computeBackoffMs` berbatas `15000` ms dan jitter acak, reconnect tersebar halus dan indikator `Status stream SSE: reconnecting` memberi tahu staf dengan tenang tanpa memunculkan popup error yang mengganggu.
2. **Lonjakan sinkronisasi setelah jaringan kembali:** Begitu koneksi pulih, server mengirim ulang 25 event perubahan status dalam 80 ms. `createBatchFlusher` berjendela `200ms` dan `mergeQueueTickets` meredam seluruh lonjakan tersebut menjadi satu kali pembaruan cache TanStack Query sehingga daftar antrean di tablet kasir tidak berkedip dan tombol check-in tetap merespons sentuhan dalam sekejap.
3. **Konflik check-in dua staf (`409 Conflict`):** Dua resepsionis mengetuk check-in tiket `Q-01` hampir bersamaan. Pada tablet kedua, React 19 `useOptimistic` segera menampilkan `CHECKIN` agar pengguna mendapat umpan balik instan, tetapi ketika endpoint `POST` mengembalikan `409 Slot sedang dipakai.`, UI otomatis melakukan rollback ke `MENUNGGU` sambil menampilkan banner `role="alert"` yang jelas dan menunggu konfirmasi event SSE terbaru dari perangkat pertama.
4. **Pergantian cabang oleh manajer multi-outlet:** Manajer operasional yang mengawasi `salon-melati.antrerapi.test` sekaligus `klinik-sehat.antrerapi.test` berpindah tenant di toolbar. Cleanup `useQueueSse` memutus stream lama, membuang sisa buffer `flusher`, dan `App` menghapus seluruh cache tenant sebelumnya sehingga jadwal pasien klinik tidak pernah tercampur dengan daftar pelanggan salon (`BR-01`).

Pola yang sama juga langsung dapat diadaptasi ke kebutuhan industri serupa di Indonesia, mulai dari papan antrean poliklinik, status pengiriman logistik, hingga notifikasi settlement pembayaran QRIS secara real-time.

---

## Latihan

Seluruh latihan mandiri beserta kunci jawaban dan suite Vitest berada di direktori `solusi/latihan-1` sampai `solusi/latihan-4`. Kerjakan terlebih dahulu dari deskripsi sebelum membuka implementasi di folder `src/`:

1. **[Dasar]** Kalkulator exponential reconnect backoff (`solusi/latihan-1/`).
   Buat fungsi `computeReconnectDelayMs(attempt, baseMs, maxMs, jitterRatio)` di `src/reconnect-backoff.ts` yang menaikkan jeda reconnect secara eksponensial untuk melindungi server dari thundering herd. Verifikasi menggunakan `test/reconnect-backoff.test.ts`.
   - *Kriteria selesai:* Percobaan ke-0 menghasilkan `500`, ke-1 menghasilkan `1000`, ke-3 berhenti naik pada `maxMs` (`4000`), percobaan ke-10 dengan `jitterRatio = 0.25` tetap `<= 4000`, serta `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-1/`.
2. **[Menengah]** Batch buffer backpressure dengan fake timer (`solusi/latihan-2/`).
   Implementasikan `createEventBatcher<T>(intervalMs, onFlush)` di `src/event-batcher.ts` dengan metode `enqueue(item)` dan `dispose()`. Uji perilaku fixed-window batching menggunakan `vi.useFakeTimers()` pada `test/event-batcher.test.ts` tanpa memakai `setTimeout` nyata.
   - *Kriteria selesai:* 10 event yang di-enqueue berturut-turut belum ter-flush sebelum interval berakhir, ter-flush tepat menjadi 1 batch berisi `[1..10]` setelah `150ms`, pemanggilan `dispose()` membatalkan flush terjadwal berikutnya sehingga jumlah batch tetap 1, serta `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-2/`.
3. **[Menengah]** Hook SSE peka Page Visibility API (`solusi/latihan-3/`).
   Bangun hook `useVisibilitySse(openStream)` di `src/use-visibility-sse.ts` yang mengembalikan `'active' | 'paused'`, menutup stream ketika `document.visibilityState === 'hidden'`, membuka ulang saat kembali `'visible'`, dan membersihkan listener maupun stream saat unmount.
   - *Kriteria selesai:* Pada `test/use-visibility-sse.test.tsx`, `openSpy` terpanggil 1 kali saat mount (`active`), `closeSpy` terpanggil saat `visibilityState` berubah menjadi `hidden` (`paused`), `openSpy` terpanggil ke-2 kalinya saat kembali `visible` (`active`), serta `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-3/`.
4. **[Tantangan]** Komponen `OptimisticQueueItem` dengan React 19 `useOptimistic` (`solusi/latihan-4/`).
   Implementasikan `OptimisticQueueItem` di `src/optimistic-queue-item.tsx` yang menerima prop `onCheckin: () => Promise<boolean>`, menerapkan perubahan status instan ke `'CHECKIN'` di dalam `startTransition`, menyimpan `'CHECKIN'` saat Promise bernilai `true`, dan otomatis rollback ke `'MENUNGGU'` saat Promise bernilai `false`.
   - *Kriteria selesai:* Pada `test/optimistic-queue-item.test.tsx`, teks `data-testid="opt-status"` segera berubah ke `'CHECKIN'` setelah klik tombol `Check-in cepat`, lalu otomatis kembali ke `'MENUNGGU'` ketika Promise diselesaikan dengan `false`, serta `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-4/`.

---

## Ringkasan

- Pilih **SSE** (`EventSource`) untuk pembaruan satu arah seperti papan antrean AntreRapi yang mutasinya dikirim lewat `POST` ber-`Idempotency-Key`, dan gunakan **WebSocket** hanya saat komunikasi dua arah berlatensi rendah benar-benar dibutuhkan.
- **Backpressure** harus diredam memakai fixed-window batching (`createBatchFlusher`), bukan debounce yang dapat memicu starvation pada stream sibuk, dan diakhiri deduplikasi idempoten (`mergeQueueTickets`) sebelum satu kali panggilan `queryClient.setQueryData`.
- Tukar referensi buffer sebelum memanggil callback `onFlush` dan selalu sediakan `dispose()` untuk membatalkan timer serta mencegah kebocoran event saat unmount atau tab disembunyikan.
- Lindungi server dari badai reconnect (thundering herd) dengan **exponential backoff** berbatas `maxMs` (tetap di-clamp meski memakai jitter), reset `attempt` hanya di `onopen`, dan satukan retry WebSocket dalam satu guard `scheduleReconnect()`.
- Integrasikan **Page Visibility API** untuk menjeda stream saat tab `hidden` dan pertimbangkan resync snapshot REST ketika koneksi kembali `visible` setelah jeda panjang.
- Jaga isolasi multi-tenant (`BR-01`) pada tiga lapisan: filter `tenantSlug` sebelum masuk buffer, `queryKey` per tenant, dan `queryClient.removeQueries` saat pergantian tenant.
- Gunakan **React 19 `useOptimistic`** di dalam `startTransition` agar UI merespons instan dan otomatis rollback ke `queueQuery.data` saat server menolak aksi (misalnya `409 Conflict`).
- Suntikkan adapter transport (`EventSourceFactory` / `WebSocketFactory`) dan gunakan `vi.useFakeTimers()` beserta cleanup `afterEach` supaya suite pengujian real-time berjalan cepat dan deterministik.

---

## Referensi resmi

- [React 19 `useOptimistic`](https://react.dev/reference/react/useOptimistic)
- [React 19 `startTransition`](https://react.dev/reference/react/startTransition)
- [MDN Server-Sent Events (`EventSource`)](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server_sent_events)
- [MDN WebSockets API](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
- [MDN Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)
- [TanStack Query `queryClient.setQueryData`](https://tanstack.com/query/latest/docs/reference/QueryClient#queryclientsetquerydata)
- [Vitest Fake Timers (`vi.useFakeTimers`)](https://vitest.dev/api/vi.html#vi-usefaketimers)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M2):

- [ ] Koneksi SSE memperbarui papan antrean hari ini secara real-time dengan throttling/batching dan jeda otomatis saat tab disembunyikan.
- [ ] Aksi check-in cepat di papan antrean memakai status optimistis dengan rollback aman bila ditolak server (`409 Conflict`).
- [ ] Pergantian tenant membersihkan cache TanStack Query lama, menutup stream aktif, dan membuang sisa buffer agar tidak ada kebocoran event lintas tenant (`BR-01`).

---

← [10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [12 · Performa rendering & pengalaman pengguna](../12-performa-rendering-dan-pengalaman-pengguna/README.md) →
