# Modul 27 · RxJS & Reactive Architecture Mendalam untuk Finansial

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai Angular Signals, `toSignal`, serta dasar Observable & flattening operators dari Modul 03, 07, dan 11.

> **Ringkasan singkat:** Merancang arsitektur reaktif tingkat lanjut untuk ticker kurs valas, akumulasi order book, dan antrean mutasi FinCore dengan mengombinasikan `combineLatest`, `withLatestFrom`, `scan`, serta `shareReplay({ bufferSize: 1, refCount: true })` guna mencegah glitch maupun memory leak, mengendalikan [Backpressure](../../../05-lampiran/glosarium.md#backpressure), dan memisahkan peran murni [Signal](../../../05-lampiran/glosarium.md#signal) (derived UI sinkron) dari RxJS (orkestrasi event asinkron).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengorkestrasi stream multi-sumber finansial memakai `scan`, `withLatestFrom`, dan `combineLatest` tanpa race condition atau pembacaan nilai kurs basi.
2. Membagikan stream kurs mahal ke banyak komponen melalui `shareReplay({ bufferSize: 1, refCount: true })` sehingga koneksi upstream otomatis tertutup saat seluruh subscriber berhenti berlangganan.
3. Mengelola [Backpressure](../../../05-lampiran/glosarium.md#backpressure) pada burst harga pasar agar UI Zoneless tetap responsif.
4. Memilih batas tanggung jawab yang bersih antara RxJS (aliran event asinkron, pembatalan, window waktu) dan Angular [Signal](../../../05-lampiran/glosarium.md#signal) (`toSignal` + `computed` untuk state tampilan sinkron).

---

## Konsep

### 1. Orkestrasi Stream Finansial & `shareReplay` Aman

```mermaid
flowchart LR
    A["Subject Kurs Valas"] --> B["shareReplay(bufferSize: 1, refCount: true)"]
    B --> C["scan (Order Book Terakumulasi)"]
    D["Aksi Submit Transfer"] --> E["withLatestFrom (Ambil Kurs Terbaru Saat Klik)"]
    B --> E
    B --> F["toSignal + computed (Spread UI)"]
```

- **`withLatestFrom` vs `combineLatest`:** Untuk tombol konversi valas, gunakan `submit$.pipe(withLatestFrom(rate$))` agar mutasi hanya dieksekusi saat pengguna menekan submit, bukan terpicu ulang setiap kali kurs berubah seperti `combineLatest`.
- **`refCount: true` wajib untuk stream dinamis:** `shareReplay(1)` tanpa `refCount: true` menahan langganan upstream aktif selamanya meskipun seluruh komponen telah dihancurkan (`OnDestroy`).

### 2. Sinergi Signals vs RxJS

- **Gunakan Signals (`signal`, `computed`):** Untuk state sinkron di template (spread kurs, total nominal, flag disabled) karena bebas glitch dan langsung terintegrasi dengan [Zoneless](../../../05-lampiran/glosarium.md#zoneless) change detection.
- **Gunakan RxJS:** Untuk aliran waktu nyata (`auditTime`, `bufferTime`), pembatalan bertingkat ([RxJS flattening operators](../../../05-lampiran/glosarium.md#rxjs-flattening-operators)), serta penggabungan event stream.

### Legacy Bridge Note

Basis kode Angular lama sering penuh dengan nested `.subscribe()` di dalam `.subscribe()` ("callback hell RxJS") tanpa `takeUntilDestroyed()`, serta pemakaian `shareReplay(1)` tanpa `refCount: true` yang membocorkan koneksi WebSocket/SSE di background. Dengan `withLatestFrom`, `switchMap`, dan `toSignal`, kode menjadi deklaratif dan pembersihan langganan berjalan otomatis.

---

## Di dunia nyata

Pada meja treasury dan portal valas FinCore, puluhan pembaruan kurs `USD/IDR` masuk setiap detik:
- **Order book deterministik:** Operator `scan` mengakumulasi delta bid/ask di memori secara murni tanpa mutasi array eksternal.
- **Eksekusi atomik:** Operator `withLatestFrom` mengunci snapshot kurs tepat pada milidetik operator menekan tombol eksekusi transaksi.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan `aggregateOrderBook` memakai pola `scan` untuk mengakumulasi volume bid/ask per pasangan mata uang.
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun `createSafeMulticast` menggunakan `shareReplay({ bufferSize: 1, refCount: true })` dan buktikan upstream berhenti saat semua subscriber unsubscribe.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang `throttleMarketBurst` untuk menyaring lonjakan tick harga beruntun dalam jendela waktu tertentu.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan `classifyReactivePrimitive` untuk menentukan apakah sebuah kasus lebih tepat memakai `'signal'` atau `'rxjs'`.

---

## Bacaan lanjutan

- [Angular Docs: RxJS Interop (`toSignal` & `toObservable`)](https://angular.dev/ecosystem/rxjs-interop)
- [RxJS Docs: Higher-Order Mapping & Multicasting Operators](https://rxjs.dev/guide/operators)

---

## Checkpoint capstone

- [x] Arsitektur reaktif kurs & order book (`scan`, `withLatestFrom`, `shareReplay({ bufferSize: 1, refCount: true })`, `toSignal`) terpasang di [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 26: Integrasi AI/LLM, RAG UI & MCP](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Modul 28: Dynamic Forms, Approval Workflow & Enterprise Data Grid →](../28-dynamic-forms-approval-workflow-dan-enterprise-data-grid/README.md) · [Silabus](../../../SILABUS.md)
