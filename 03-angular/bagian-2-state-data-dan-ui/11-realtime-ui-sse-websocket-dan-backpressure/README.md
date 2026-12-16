# Modul 11 · Real-time UI: SSE, WebSocket & Backpressure

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, Data & UI  
**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai RxJS operators, Signals interop, dan SignalStore (Modul 07–09).

> **Ringkasan singkat:** Mengalirkan pembaruan mutasi rekening secara real-time di Angular 22 melalui [SSE](../../../05-lampiran/glosarium.md#sse) (`EventSource`) maupun [WebSocket](../../../05-lampiran/glosarium.md#websocket), meredam lonjakan event berfrekuensi tinggi memakai operator [Backpressure](../../../05-lampiran/glosarium.md#backpressure) (`bufferTime`, `auditTime`, `sampleTime`) sebelum memperbarui [NgRx SignalStore](../../../05-lampiran/glosarium.md#ngrx-signalstore), serta menyatukan snapshot awal dengan delta stream secara idempoten.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membungkus [SSE](../../../05-lampiran/glosarium.md#sse) (`EventSource`) dan [WebSocket](../../../05-lampiran/glosarium.md#websocket) ke dalam RxJS `Observable` yang membersihkan resource otomatis saat `unsubscribe`.
2. Meredam burst ratusan event per detik memakai `bufferTime` dan `auditTime` agar UI Zoneless tidak me-render ulang berlebihan.
3. Menggabungkan snapshot awal `httpResource()` dengan delta stream real-time ke dalam `SignalStore` secara idempoten berdasarkan `sequenceNo`.
4. Merancang strategi reconnect dengan [Exponential backoff](../../../05-lampiran/glosarium.md#exponential-backoff) dan jitter agar server FinCore tidak mengalami thundering herd.
5. Membaca wrapper WebSocket legacy berbasis `NgZone.run()`.

---

## Konsep

### 1. Stream SSE/WebSocket & Backpressure

Saat batch settlement akhir hari berjalan di Bank Nusantara Digital, feed mutasi bisa memuntahkan 50–200 event per detik. Jika setiap event langsung memanggil `patchState`, DOM akan terguncang. Solusinya adalah meredam stream dengan `bufferTime(windowMs)`:

```mermaid
flowchart LR
    A["SSE / WebSocket Burst (50 event/100ms)"] --> B["bufferTime(100) + filter(length > 0)"]
    B --> C["MutationFeedStore.ingestBatch (Dedup sequenceNo)"]
    C --> D["Computed Signal -> 1x DOM Update Zoneless"]
```

### 2. Rekonsiliasi Snapshot + Delta & Exponential Backoff

- **Idempotensi:** Setiap mutasi membawa `sequenceNo` monotonik. Event dengan `sequenceNo` yang sudah ada di store diabaikan agar reconnect tidak menggandakan saldo.
- **Reconnect aman:** Jeda reconnect dihitung bertahap (`baseMs * 2^attempt + jitter`) dan dibatasi `maxDelayMs`.

### Legacy Bridge Note

Pada codebase Angular lama, developer sering menyuntikkan `NgZone` ke service WebSocket lalu membungkus setiap `socket.onmessage` dengan `this.ngZone.run(() => ...)` supaya change detection berjalan. Di Angular 22 Zoneless, `NgZone.run()` tidak diperlukan lagi: cukup alirkan stream ke `SignalStore` atau `toSignal`, maka view `OnPush` langsung ter-update secara presisi.

---

## Contoh implementasi

1. **MutationStreamService** (`kode/src/app/core/mutation-stream.service.ts`): Menyediakan stream batch berbasis `bufferTime` + `filter` serta helper exponential backoff.
2. **MutationFeedStore** (`kode/src/app/store/mutation-feed.store.ts`): `signalStore` yang memuat snapshot awal (`loadSnapshot`) dan menggabungkan delta batch (`ingestBatch`) dengan deduplikasi `sequenceNo`.
3. **Verifikasi Fake Timers** (`kode/src/app/app.component.spec.ts`): Memakai `vi.useFakeTimers()` di Vitest 5 untuk membuktikan 50 event burst teredam menjadi 1 batch update ke SignalStore tanpa duplikasi.

---

## Di dunia nyata

Saat ribuan nasabah korporat membuka dashboard mutasi bersamaan setelah jam tutup kliring BI-FAST, koneksi WebSocket yang langsung menulis ke state tanpa [Backpressure](../../../05-lampiran/glosarium.md#backpressure) akan membuat tab browser hang dan [INP](../../../05-lampiran/glosarium.md#inp) melonjak di atas 500 ms. Mengelompokkan event dengan `bufferTime` dan deduplikasi `sequenceNo` menjaga UI tetap responsif sekaligus akurat.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan fungsi rekonsiliasi idempoten `mergeMutationSnapshotAndDeltas` berdasarkan `sequenceNo`.
2. **Latihan 2 (`solusi/latihan-2/`):** Uji pipeline `bufferTime` RxJS dengan `vi.useFakeTimers()` untuk menggabungkan burst event menjadi batch.
3. **Latihan 3 (`solusi/latihan-3/`):** Bangun kalkulator delay [Exponential backoff](../../../05-lampiran/glosarium.md#exponential-backoff) dengan batas atas (`computeReconnectDelayMs`).
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan parser frame teks SSE (`parseSseFrame`) untuk field `id:`, `event:`, dan `data:`.

---

## Bacaan lanjutan

- [RxJS Docs: bufferTime & auditTime](https://rxjs.dev/api/operators/bufferTime)
- [MDN: Using Server-Sent Events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)

---

## Checkpoint capstone

- [ ] Antrean mutasi live FinCore meredam burst event dengan `bufferTime`/`auditTime` sebelum memperbarui `SignalStore` pada [Capstone FinCore Portal Milestone M2](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 10: Styling Modern & Aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) · [Bagian II: State, Data & UI](../README.md) · [Modul 12: Performa Rendering & Pengalaman Pengguna →](../12-performa-rendering-dan-pengalaman-pengguna/README.md) · [Silabus](../../../SILABUS.md)
