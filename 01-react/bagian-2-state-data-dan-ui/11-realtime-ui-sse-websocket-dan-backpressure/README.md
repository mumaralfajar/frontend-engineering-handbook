# Modul 11 · Real-time UI: SSE, WebSocket & backpressure

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md), [SSE](../../../05-lampiran/glosarium.md#sse), [Backpressure](../../../05-lampiran/glosarium.md#backpressure), Node.js `>= 26`, dan pnpm `>= 10`

Papan antrean di meja depan **AntreRapi** (`PT Antre Rapi Nusantara`) perlu menampilkan perubahan status pelanggan secara langsung saat resepsionis lain melakukan check-in. Namun, membuka koneksi persisten tanpa batas punya dua jebakan besar: lonjakan puluhan event per detik dapat membekukan UI akibat re-render bertubi-tubi (**backpressure**), dan membiarkan stream terus aktif saat tab browser disembunyikan memboroskan baterai maupun kuota koneksi server.

Modul ini membandingkan **polling**, [Server-Sent Events (SSE)](../../../05-lampiran/glosarium.md#sse), dan [WebSocket](../../../05-lampiran/glosarium.md#websocket), membangun custom hook `useQueueSse` dengan **exponential reconnect backoff**, **batching** penahan backpressure, **Page Visibility API**, serta **React 19 [`useOptimistic`](../../../05-lampiran/glosarium.md#use-optimistic)** yang disinkronkan dengan **TanStack Query 5**.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Memilih **polling**, **SSE**, atau **WebSocket** berdasarkan arah komunikasi dan frekuensi perubahan data antrean.
2. Membangun custom hook SSE dengan **exponential backoff** (`computeBackoffMs`), isolasi perpindahan tenant (`BR-01`), serta penutupan otomatis saat tab tersembunyi via **Page Visibility API**.
3. Menahan lonjakan pesan (**backpressure**) memakai **batch flusher** (`createBatchFlusher`) sebelum menyuntikkan pembaruan ke cache **TanStack Query 5**.
4. Menggunakan **React 19 `useOptimistic`** di dalam `startTransition` untuk check-in instan yang otomatis rollback bila server menolak.
5. Mengenali kelemahan polling `setInterval` kasar pada codebase legacy dan memigrasikannya ke pola real-time modern.

---

## Konsep

```mermaid
flowchart LR
    A["Stream SSE Server"] -->|"Burst 20 event"| B["createBatchFlusher (200ms)"]
    B -->|"1 batch update"| C["TanStack Query Cache"]
    D["document.visibilityState"] -->|"hidden / visible"| E["useQueueSse (Pause / Reconnect Backoff)"]
    F["Klik Check-in"] --> G["React 19 useOptimistic"]
    G -->|"Sukses / Gagal"| C
```

### Masalah yang diselesaikan

Tanpa kendali koneksi dan backpressure, papan antrean real-time cepat mengalami dua kegagalan di lapangan: saat koneksi Wi-Fi outlet putus-sambung, seluruh tab yang terbuka menembak server bersamaan tanpa jeda (thundering herd); dan ketika puluhan tiket diperbarui bersamaan, memanggil `setQueryData` per event menyebabkan puluhan siklus render berurutan dalam satu frame.

### 1. Memilih Polling vs SSE vs WebSocket

| Protokol | Arah Data | Cocok Untuk | Catatan Operasional |
|---|---|---|---|
| **HTTP Polling** | Client tarik berkala | Pembaruan lambat (`>= 30` detik) | Boros header HTTP jika terlalu sering |
| **SSE (`EventSource`)** | Server → Client (searah) | Papan antrean, notifikasi, ticker harga | Berjalan di HTTP standar + reconnect bawaan |
| **WebSocket** | Dua arah (full-duplex) | Chat kolaboratif, game, kursor live | Butuh manajemen heartbeat dan proxy upgrade |

Untuk papan antrean AntreRapi, server hanya mendorong pembaruan tiket ke browser, sedangkan aksi resepsionis tetap dikirim lewat `POST` ber-`Idempotency-Key` (`BR-04`). Karena itu **SSE** paling tepat guna.

### 2. Reconnect Backoff, Batching Backpressure & Page Visibility API

Tiga lapisan pelindung menjaga hook `useQueueSse` tetap stabil di production:

1. **Exponential backoff (`computeBackoffMs`):** Saat `onerror` terjadi, koneksi ditutup dan penjadwalan reconnect memakai jeda `500ms → 1000ms → 2000ms` hingga batas `maxMs` (plus jitter di production).
2. **Batching (`createBatchFlusher`):** Event yang membanjir dalam rentang `200ms` dikumpulkan ke array buffer lalu digabung lewat `mergeQueueTickets` dalam satu kali pemanggilan `queryClient.setQueryData`.
3. **Page Visibility API:** Listener `visibilitychange` memutus koneksi saat `document.visibilityState === 'hidden'` dan menyambungkan ulang ketika user kembali ke tab (`visible`).

### 3. React 19 `useOptimistic` dengan `startTransition`

Hook **`useOptimistic(baseState, updater)`** memungkinkan UI menampilkan status `'CHECKIN'` seketika saat tombol diklik di dalam `startTransition(async () => { ... })`. Jika mutasi gagal atau dibatalkan sebelum `setQueryData` dijalankan, React otomatis me-rollback tampilan optimistis kembali ke `queueQuery.data` sumber kebenaran.

### Legacy Bridge Note

Kode pemantau antrean lama biasanya memakai `setInterval` kasar di dalam `useEffect`:

```typescript
// Pseudo-code, tidak untuk dijalankan
useEffect(() => {
  const id = setInterval(() => fetch('/api/queue').then((r) => r.json()).then(setTickets), 3000);
  return () => clearInterval(id);
}, []);
```

Timer `setInterval` tetap menembak endpoint setiap 3 detik bahkan ketika tab browser sedang diminimalkan berjam-jam, dan respons yang lambat dapat tumpang tindih dengan interval berikutnya. Menggantinya dengan SSE + `Page Visibility API` + `createBatchFlusher` memangkas request sia-sia sekaligus menjaga pembaruan antrean tetap instan.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m11-realtime-sse-backpressure`) mengimplementasikan utilitas backoff/batching, hook `useQueueSse`, dan komponen `LiveQueueBoard`.

### Langkah 1 · Backoff & Batch Flusher Penahan Backpressure

```typescript
// File: src/domain/realtime-queue.ts
// ...
export function computeBackoffMs(
  attempt: number,
  baseMs = 500,
  maxMs = 15000,
  jitterFactor = 0,
): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  const raw = Math.min(maxMs, baseMs * 2 ** safeAttempt);
  return Math.round(raw * (1 + jitterFactor));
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
// ...
```

### Langkah 2 · Hook `useQueueSse` dengan Page Visibility & Sinkronisasi TanStack Query

```typescript
// File: src/hooks/use-queue-sse.ts
// ...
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
```

```typescript
// File: src/hooks/use-queue-websocket.ts
// ...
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
```

### Langkah 3 · React 19 `useOptimistic` di `LiveQueueBoard`

```tsx
// File: src/components/live-queue-board.tsx
// ...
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
    });
  }
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-2-state-data-dan-ui/11-realtime-ui-sse-websocket-dan-backpressure/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 11 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu batasi koneksi SSE/WebSocket dengan `maxMs` backoff + jitter acak serta tutup koneksi pada cleanup `useEffect` maupun saat `visibilityState === 'hidden'`. Tanpa jitter dan batas atas, pemadaman singkat backend akan memicu ribuan tab melakukan reconnect serentak pada detik yang sama.

- **Filter event stream berdasarkan `tenantSlug` aktif (`BR-01`):** Pastikan pesan stream yang tersisa dari koneksi lama tidak pernah masuk ke cache tenant baru.
- **Gabungkan event burst lewat `createBatchFlusher`:** Jaga agar `queryClient.setQueryData` berjalan maksimal sekali per interval `150–250ms`.
- **Gunakan `vi.useFakeTimers()` lalu pulihkan `vi.useRealTimers()` di `afterEach`:** Uji timer backoff dan batching secara deterministik tanpa `sleep` nyata.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Memanggil `applyOptimisticCheckin(...)` di luar `startTransition` atau action React 19 akan memicu error runtime karena React mewajibkan pembaruan `useOptimistic` berada di dalam transisi aktif.

### 1. Memanggil `setQueryData` langsung untuk setiap pesan masuk

```typescript
// Pseudo-code, tidak untuk dijalankan
source.onmessage = (e) => queryClient.setQueryData(key, (prev) => [...prev, JSON.parse(e.data)]);
```

**Akibatnya:** Saat 50 event masuk dalam 100ms, React melakukan 50 siklus render beruntun dan membuat UI patah-patah. **Perbaikannya:**

```typescript
// Kode benar: kumpulkan pesan ke batch flusher sebelum menulis cache
source.onmessage = (e) => flusher.push(JSON.parse(e.data));
```

### 2. Lupa menutup `EventSource` saat `useEffect` cleanup atau saat error

```typescript
// Pseudo-code, tidak untuk dijalankan
source.onerror = () => setTimeout(connect, 1000); // source lama dibiarkan terbuka!
```

**Akibatnya:** Browser menumpuk koneksi paralel setiap kali jaringan goyah hingga kehabisan batas 6 koneksi HTTP/1.1 per domain. **Perbaikannya:**

```typescript
// Kode benar: tutup koneksi lama sebelum menjadwalkan reconnect backoff
source.onerror = () => {
  source.close();
  reconnectTimer = setTimeout(connect, computeBackoffMs(attempt, baseBackoffMs, 15000, jitterFactor));
};
```

---

## Di dunia nyata

Papan antrean klinik, bursa order, maupun notifikasi pembayaran QRIS sangat bergantung pada pembaruan real-time yang tahan terhadap jaringan mobile yang tidak stabil. Memadukan `EventSource`, exponential backoff, `createBatchFlusher`, Page Visibility API, dan React 19 `useOptimistic` menjaga konsol AntreRapi tetap responsif bahkan di jam sibuk akhir pekan.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Bangun fungsi `computeReconnectDelayMs` dengan exponential backoff dan batas `maxMs` (`solusi/latihan-1/`).
   - *Kriteria selesai:* Percobaan ke-0..10 berhenti naik pada `maxMs` (`4000`) dan lulus `pnpm test`.
2. **[Menengah]** Implementasikan `createEventBatcher` penahan backpressure yang diuji menggunakan `vi.useFakeTimers()` (`solusi/latihan-2/`).
   - *Kriteria selesai:* 10 event masuk ter-flush menjadi 1 batch tepat setelah `150ms` tanpa `setTimeout` nyata.
3. **[Menengah]** Bangun hook `useVisibilitySse` yang menutup stream saat `hidden` dan membuka ulang saat `visible` (`solusi/latihan-3/`).
   - *Kriteria selesai:* `closeSpy` terpanggil saat `hidden` dan `openSpy` terpanggil ulang saat `visible`.
4. **[Tantangan]** Implementasikan komponen `OptimisticQueueItem` memakai React 19 `useOptimistic` yang otomatis rollback ke `MENUNGGU` saat server menolak (`solusi/latihan-4/`).
   - *Kriteria selesai:* Status langsung menjadi `CHECKIN` setelah klik, lalu kembali ke `MENUNGGU` ketika Promise mengembalikan `false`.

---

## Ringkasan

- Pilih **SSE** (`EventSource`) untuk pembaruan satu arah dari server ke browser seperti papan antrean AntreRapi, dan pilih **WebSocket** (`useQueueWebSocket`) ketika membutuhkan komunikasi dua arah berlatensi rendah.
- Lindungi UI dari lonjakan pesan (**backpressure**) dengan **batch flusher** (`createBatchFlusher`), lalu bersihkan buffer saat tab disembunyikan.
- Lindungi server dari badai reconnect memakai **exponential backoff** dengan batas `maxMs` (tetap ter-cap meski memakai jitter) dan **Page Visibility API**.
- Gunakan **React 19 `useOptimistic`** di dalam `startTransition` untuk respons klik instan dengan rollback otomatis saat mutasi ditolak.

---

## Referensi resmi

- [React 19 `useOptimistic`](https://react.dev/reference/react/useOptimistic)
- [MDN Server-Sent Events (`EventSource`)](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
- [MDN Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)
- [TanStack Query `queryClient.setQueryData`](https://tanstack.com/query/latest/docs/reference/QueryClient#queryclientsetquerydata)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M2):

- [ ] Koneksi SSE memperbarui papan antrean hari ini secara real-time dengan throttling/batching dan jeda otomatis saat tab disembunyikan.
- [ ] Aksi check-in cepat di papan antrean memakai status optimistis dengan rollback aman bila ditolak server (`409 Conflict`).

---

← [10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [12 · Performa rendering & pengalaman pengguna](../12-performa-rendering-dan-pengalaman-pengguna/README.md) →
