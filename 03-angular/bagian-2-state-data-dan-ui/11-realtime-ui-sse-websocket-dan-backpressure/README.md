# Modul 11 · Real-time UI: SSE, WebSocket & Backpressure

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam
> **Prasyarat:** Menguasai RxJS operators, Signals interop, dan SignalStore (Modul 07–09).

Modul ini membahas cara mengalirkan pembaruan mutasi rekening secara real-time di Angular 22 melalui [SSE](../../../05-lampiran/glosarium.md#sse) (`EventSource`) maupun [WebSocket](../../../05-lampiran/glosarium.md#websocket) tanpa mengorbankan kestabilan tampilan. Anda akan merancang pipeline [Backpressure](../../../05-lampiran/glosarium.md#backpressure) menggunakan operator RxJS (`bufferTime`, `auditTime`, `sampleTime`, dan `throttleTime`) sebelum memperbarui [NgRx SignalStore](../../../05-lampiran/glosarium.md#ngrx-signalstore) dalam mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless), menyatukan snapshot awal dengan delta stream secara idempoten, serta menjaga reconnect tetap aman memakai [Exponential backoff](../../../05-lampiran/glosarium.md#exponential-backoff).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan karakter arsitektur, arah komunikasi, kebutuhan autentikasi, dan batasan jaringan antara polling HTTP, [SSE](../../../05-lampiran/glosarium.md#sse), dan [WebSocket](../../../05-lampiran/glosarium.md#websocket) untuk memilih transport yang paling tepat pada fitur operasional FinCore Portal.
2. Membungkus API browser `EventSource` dan `WebSocket` ke dalam RxJS `Observable` yang mengelola teardown resource secara deterministik saat subscriber melakukan `unsubscribe` atau komponen di-destroy melalui `DestroyRef`.
3. Merancang strategi [Backpressure](../../../05-lampiran/glosarium.md#backpressure) di main thread memakai `bufferTime`, `auditTime`, dan `sampleTime` sehingga lonjakan ratusan event per detik teredam menjadi batch update terjadwal pada mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless).
4. Mengimplementasikan rekonsiliasi snapshot awal dan delta stream secara idempoten di [NgRx SignalStore](../../../05-lampiran/glosarium.md#ngrx-signalstore) berdasarkan `sequenceNo` monotonik agar duplikasi paket maupun reconnect tidak merusak urutan atau saldo mutasi.
5. Mengonfigurasi mekanisme reconnect dengan [Exponential backoff](../../../05-lampiran/glosarium.md#exponential-backoff) dan jitter untuk mencegah beban serentak ke endpoint streaming FinCore saat gangguan jaringan pulih.
6. Menguji pipeline stream berbasis waktu secara deterministik di Vitest 5 menggunakan `vi.useFakeTimers()` dan `vi.advanceTimersByTime()`, sekaligus mengidentifikasi pola legacy berbasis `NgZone.run()` dan `BehaviorSubject` yang perlu dimigrasikan.

---

## Konsep

### Masalah yang diselesaikan

Pada aplikasi operasional perbankan internal seperti FinCore Portal milik Bank Nusantara Digital (`*.fincore.test`), keterlambatan informasi beberapa detik dapat memengaruhi keputusan teller, staf treasury, maupun supervisor checker. Bayangkan sebuah antrean persetujuan maker-checker (`BR-01`) atau layar pantau mutasi rekening giro korporat sesaat setelah proses batch settlement dan kliring akhir hari dimulai. Jika operator hanya mengandalkan tombol refresh manual, mereka sering bertindak atas saldo atau status persetujuan yang sudah basi. Sebaliknya, jika aplikasi melakukan short polling setiap satu detik dari ratusan tab browser aktif, server API menerima ratusan request kosong yang menghabiskan bandwidth, koneksi database, dan anggaran logging untuk audit trail PII (`BR-04`).

Masalah tidak berhenti ketika tim mengganti polling dengan koneksi persisten seperti SSE atau WebSocket. Begitu server mulai mendorong event secara langsung ke browser, arah tekanan data berubah drastis. Dalam skenario settlement massal, feed mutasi dapat mengirim 50 sampai 200 event per detik ke satu sesi operator. Apabila setiap event langsung memanggil `patchState()` di store atau memicu mutasi state lokal tanpa peredam, browser terpaksa menjalankan penjadwalan render, perhitungan ulang selector, dan mutasi DOM berulang kali di dalam satu rentang [Event loop](../../../05-lampiran/glosarium.md#event-loop). Akibatnya, klik tombol approve menjadi lambat, scrolling tabel mutasi patah-patah, dan metrik [INP](../../../05-lampiran/glosarium.md#inp) melonjak jauh di atas ambang 200 ms.

Tantangan kedua muncul dari sifat jaringan yang tidak pernah sempurna. Koneksi persisten bisa terputus karena restart gateway, rotasi token sesi, idle timeout reverse proxy, atau pergantian jaringan cabang. Ketika browser tersambung ulang, muncul dua risiko serius: **event ganda** (paket terakhir yang sudah diproses dikirim ulang oleh server) dan **celah data** (mutasi saat koneksi putus tidak pernah diterima). Bila ribuan tab browser langsung mencoba reconnect serentak saat gateway pulih, terjadi lonjakan trafik bernama thundering herd. Modul ini menyelesaikan persoalan tersebut secara terpadu: memilih protokol yang tepat, meredam laju event sebelum menyentuh state reaktif, menyatukan snapshot dan delta secara idempoten, serta menjadwalkan reconnect yang sopan.

### Memilih transport real-time: polling, SSE, atau WebSocket

Sebelum menulis kode `EventSource` atau `WebSocket`, arsitek frontend perlu menjawab satu pertanyaan: **apakah komunikasi satu arah (server ke browser) atau dua arah penuh (full-duplex)?** Kesalahan umum di proyek enterprise adalah mengadopsi WebSocket untuk semua fitur live, padahal sebagian besar layar dashboard hanya membutuhkan pembaruan satu arah.

**Short polling** mengirim request HTTP secara berkala. Infrastruktur cache, load balancer, interceptor retry, dan cookie `HttpOnly` langsung bekerja tanpa konfigurasi khusus, tetapi request kosong memboroskan beban server saat data tidak berubah. Untuk status job batch yang berubah tiap beberapa menit, polling tetap masuk akal.

**Server-Sent Events (SSE)** memakai koneksi HTTP standar (`Content-Type: text/event-stream`) satu arah dari server ke klien. SSE ramah terhadap proxy korporat, memanfaatkan HTTP/2 multiplexing, dan mengirim frame teks sederhana (`id:`, `event:`, `data:`). Objek `EventSource` juga menyediakan auto-reconnect dasar beserta header `Last-Event-ID`. Keterbatasan utamanya adalah tidak adanya dukungan header `Authorization` kustom pada constructor bawaan, sehingga autentikasi biasanya mengandalkan cookie sesi `HttpOnly` pada BFF atau streaming via `fetch()`.

**WebSocket** melakukan HTTP Upgrade menjadi koneksi TCP dua arah penuh (full-duplex) ber-framing ringan. WebSocket ideal untuk fitur interaktif berlatensi rendah seperti workspace negosiasi FX treasury atau lock baris kolaboratif, namun menuntut load balancer stateful serta manajemen reconnect dan cursor replay sendiri.

| Kriteria | HTTP Polling | SSE (`EventSource`) | WebSocket |
|---|---|---|---|
| Arah komunikasi | Request-response satu arah | Server → klien (satu arah) | Dua arah (full-duplex) |
| Protokol & proxy | HTTP standar, sangat ramah proxy | HTTP standar (`text/event-stream`) | Upgrade `ws://`/`wss://`, perlu konfigurasi proxy |
| Format payload | JSON / biner bebas | Teks UTF-8 terstruktur (`id`, `event`, `data`) | Teks atau biner (`ArrayBuffer`/`Blob`) |
| Auto-reconnect bawaan | Manual (`timer`/`interval`) | Ya, mendukung `Last-Event-ID` | Tidak, wajib bangun sendiri |
| Header `Authorization` kustom | Ya (`HttpClient`) | Tidak pada `EventSource` bawaan (pakai cookie BFF atau `fetch`) | Tidak pada constructor browser (umumnya cookie BFF atau tiket sekali pakai) |
| Cocok untuk FinCore Portal | Status job laporan terjadwal | Feed mutasi rekening, notifikasi maker-checker (`BR-01`) | Sesi kolaboratif real-time dua arah & order desk interaktif |

### Membungkus EventSource dan WebSocket dalam Observable RxJS

Di Angular 22, kita memisahkan **Signals** untuk state UI sinkron dan **RxJS** untuk orkestrasi event asinkron berbasis waktu. Membungkus `EventSource` atau `WebSocket` ke dalam service berbasis `Observable` mencegah koneksi ganda antar-komponen, menjamin cleanup `source.close()` saat `unsubscribe()` atau `takeUntilDestroyed(destroyRef)` berjalan, serta memudahkan pengujian unit Vitest dengan sumber stream tiruan (`Subject`).

Perhatikan perbedaan antara [Cold observable](../../../05-lampiran/glosarium.md#cold-observable) dan [Hot observable](../../../05-lampiran/glosarium.md#hot-observable). `new Observable()` yang membuat `new EventSource(...)` di dalam callback-nya bersifat cold (unicast): tiga subscriber akan membuka tiga koneksi terpisah. Untuk berbagi satu koneksi saja, gunakan `share()` atau kelola satu `Subject` internal yang di-broadcast seperti pada `MutationStreamService` di bagian Praktik.

Contoh berikut memperlihatkan pola pembungkusan `EventSource` ke dalam `Observable` dengan cleanup otomatis dan validasi JSON defensif (berfokus pada konsep; implementasi `kode/` memakai `Subject` agar dapat diuji deterministik tanpa server SSE nyata):

```ts
// Ilustrasi konsep: membungkus EventSource menjadi Observable yang aman lifecycle-nya
import { Observable } from 'rxjs';

export interface SseMutationMessage {
  readonly sequenceNo: number;
  readonly accountNo: string;
  readonly deltaIdr: number;
}

export function createMutationSse$(url: string): Observable<SseMutationMessage> {
  return new Observable<SseMutationMessage>((subscriber) => {
    const source = new EventSource(url, { withCredentials: true });

    const onMutation = (event: MessageEvent<string>): void => {
      try {
        const parsed = JSON.parse(event.data) as SseMutationMessage;
        subscriber.next(parsed);
      } catch (err) {
        // Payload korup dicatat/diarahkan ke telemetry tanpa memutus UI
        subscriber.error(err);
      }
    };

    const onError = (event: Event): void => {
      subscriber.error(event);
    };

    source.addEventListener('mutation', onMutation);
    source.addEventListener('error', onError);

    return () => {
      source.removeEventListener('mutation', onMutation);
      source.removeEventListener('error', onError);
      source.close();
    };
  });
}
```

Perhatikan bagaimana `withCredentials: true` mengirimkan cookie sesi `HttpOnly` dari BFF FinCore Portal (`https://api.fincore.test`) tanpa pernah menaruh token JWT di URL query string. Menaruh token akses di query string merupakan risiko keamanan serius karena URL sering tercatat utuh di log reverse proxy, riwayat browser, dan header `Referer`. Pada saat yang sama, fungsi cleanup melepas event listener sekaligus memanggil `source.close()` agar tidak terjadi kebocoran memori ketika subscriber berhenti mendengarkan.

### Backpressure di main thread: bufferTime, auditTime, sampleTime, dan throttleTime

Istilah [Backpressure](../../../05-lampiran/glosarium.md#backpressure) menggambarkan kondisi ketika produsen mengirim data lebih cepat daripada kemampuan konsumen memprosesnya. Karena `EventSource` dan `WebSocket` di browser bersifat push-based, backpressure di frontend diterapkan melalui peredaman dan pengelompokan di sisi konsumen sebelum data masuk ke store reaktif dan DOM.

Empat operator waktu RxJS melayani kebutuhan yang berbeda:

1. **`bufferTime(windowMs)` — lossless batching.** Mengumpulkan seluruh event dalam jendela `windowMs` ke dalam satu array lalu memancarkannya sekaligus tanpa membuang data. Wajib dipasangkan dengan `filter((batch) => batch.length > 0)` agar tidak memancarkan array kosong saat trafik sepi.
2. **`auditTime(windowMs)` — lossy, trailing edge.** Membuka jendela saat event pertama masuk dan hanya memancarkan event paling akhir ketika jendela berakhir. Tepat untuk snapshot pengganti nilai lama seperti kurs valas atau saldo agregat terbaru.
3. **`sampleTime(windowMs)` — lossy, periodic sampling.** Memancarkan nilai terbaru secara periodik tiap `windowMs` bila ada event baru. Cocok untuk grafik sparkline atau metrik telemetri.
4. **`throttleTime(windowMs)` — lossy, leading edge.** Memancarkan event pertama seketika lalu mengabaikan sisanya selama `windowMs`, sehingga berisiko kehilangan pembaruan terakhir bila `trailing: true` tidak diaktifkan.

Jendela 100 ms terasa instan bagi operator, namun memangkas 50 penulisan beruntun menjadi tepat satu `patchState()` di [NgRx SignalStore](../../../05-lampiran/glosarium.md#ngrx-signalstore) dan satu pembaruan DOM (turun 98 persen). Jangan memakai [Debounce](../../../05-lampiran/glosarium.md#debounce) (`debounceTime`) untuk feed kontinu karena timer akan terus di-reset selama event mengalir tanpa henti, menyebabkan tampilan membeku.

Diagram berikut merangkum alur backpressure dari burst event hingga satu pembaruan DOM presisi di Angular 22 Zoneless:

```mermaid
flowchart LR
    A["SSE / WebSocket Burst (50 event/100ms)"] --> B["bufferTime(100) + filter(length > 0)"]
    B --> C["MutationFeedStore.ingestBatch (Dedup sequenceNo)"]
    C --> D["Computed Signal -> 1x DOM Update Zoneless"]
```

### Rekonsiliasi snapshot awal dan delta stream secara idempoten

Backpressure saja belum menjamin kebenaran data. Saat teller membuka halaman mutasi rekening `101-01`, aplikasi memuat snapshot awal via HTTP lalu menyambungkan stream delta SSE/WebSocket. Tanpa koordinasi yang rapi pada celah waktu (race window) tersebut, mutasi di antara snapshot dan stream bisa hilang atau tercatat dua kali.

Solusi tangguhnya memakai kunci urutan monotonik (`sequenceNo`):

1. Setiap mutasi dari backend ledger membawa `sequenceNo` monotonik.
2. Klien menampung delta yang masuk selama snapshot awal di-fetch, atau menggabungkannya setelah snapshot tiba.
3. Setiap delta yang `sequenceNo`-nya sudah ada di store diabaikan secara idempoten.
4. Hasil penggabungan diurutkan naik berdasarkan `sequenceNo` sehingga paket yang datang tidak berurutan (out-of-order delivery) tetap tampil konsisten.

Diagram urutan berikut memperlihatkan bagaimana snapshot awal dan delta stream bertemu secara aman saat reconnect terjadi:

```mermaid
sequenceDiagram
    participant API as "FinCore API (Snapshot)"
    participant SSE as "SSE Stream (Delta)"
    participant Store as "MutationFeedStore (SignalStore)"

    SSE->>Store: "Delta masuk (seq 1..50, overlap seq 1)"
    API->>Store: "loadSnapshot (seq 1)"
    Note over Store: "BufferTime(100) menahan batch delta"
    Store->>Store: "ingestBatch: dedup seq=1, sort asc"
    Store->>Store: "items = seq 1..50, batchUpdateCount = 2"
```

Prinsip idempotensi ini juga melindungi aplikasi saat reconnect memakai `Last-Event-ID`. Sekalipun server menerapkan at-least-once delivery yang mengulang beberapa event terakhir, pengecekan `Set` atas `sequenceNo` memastikan saldo dan hitungan transaksi tidak pernah berlipat ganda, selaras dengan pola [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) (`BR-03`).

### Exponential backoff, jitter, dan pencegahan thundering herd

Ketika gateway streaming restart, seluruh tab browser FinCore yang sedang aktif mendeteksi putusnya koneksi hampir bersamaan. Fixed retry tiap 1 detik akan memicu thundering herd begitu gateway kembali hidup. Solusinya adalah [Exponential backoff](../../../05-lampiran/glosarium.md#exponential-backoff) berbatas atas (`maxDelayMs`) ditambah **jitter**: `raw = Math.min(maxDelayMs, baseMs * 2 ** Math.max(0, attempt))`. Dengan `baseMs = 500` dan `maxDelayMs = 30000`, deret jeda tumbuh 500 ms, 1.000 ms, 2.000 ms, hingga tertahan di 30.000 ms. Faktor acak `jitterRatio` menyebarkan percobaan reconnect antar-browser secara merata.

Reset `attempt` ke `0` hanya setelah koneksi terbukti stabil menerima frame, dan jeda retry agresif saat tab berada di latar belakang (`visibilitychange`) atau browser berstatus offline.

### Legacy Bridge Note

Saat bekerja di codebase Angular enterprise yang sudah berumur beberapa tahun, Anda hampir pasti akan menemukan empat pola legacy berikut pada fitur real-time:

1. **`NgZone.run()` di callback WebSocket/SSE:** pada Angular lama yang mengandalkan `Zone.js`, event `onmessage` yang datang dari library non-standar atau callback di luar monkey-patch Zone sering gagal memicu [Change detection](../../../05-lampiran/glosarium.md#change-detection). Developer akhirnya menyuntikkan [NgZone](../../../05-lampiran/glosarium.md#ngzone) ke service lalu membungkus setiap pesan dengan `this.ngZone.run(() => this.messages.push(data))`. Di sisi sebaliknya, untuk menghindari overhead Zone pada stream cepat, sebagian tim memakai `ngZone.runOutsideAngular()` lalu memanggil `ChangeDetectorRef.detectChanges()` manual di mana-mana. Di Angular 22 [Zoneless](../../../05-lampiran/glosarium.md#zoneless), kedua trik tersebut tidak lagi diperlukan: cukup alirkan batch hasil `bufferTime` ke `SignalStore` (`patchState`) atau `toSignal()`, maka scheduler Angular langsung menandai view `OnPush` yang membaca [Signal](../../../05-lampiran/glosarium.md#signal) terkait tanpa menyentuh `NgZone`.
2. **`BehaviorSubject` di setiap service dan langganan manual dengan `Subscription` array:** service lama menyimpan `private items$ = new BehaviorSubject<Mutation[]>([])` lalu melakukan `this.items$.next([...this.items$.value, item])` tiap pesan masuk. Komponen menempelkan `ngOnDestroy` panjang untuk memanggil `sub.unsubscribe()` atau `destroy$.next(); destroy$.complete()`. Gantikan state sinkronnya dengan `signalStore` dari `@ngrx/signals` dan pembersihan subscription dengan `takeUntilDestroyed(this.destroyRef)`.
3. **NgRx Store klasik (Action / Reducer / Effect) untuk feed cepat:** mendefinisikan `createAction`, `on(mutationReceived, ...)`, dan `createEffect` untuk setiap frame SSE berfrekuensi tinggi menambahkan banyak boilerplate sekaligus alokasi objek berulang. Dengan `SignalStore`, pembaruan batch dan state turunan seperti `totalCount` atau `lastSequenceNo` cukup dideklarasikan ringkas melalui `withComputed` dan `withMethods` dalam satu berkas yang mudah ditelusuri.
4. **`NgModule` dan `ChangeDetectionStrategy.Default`:** apabila aplikasi legacy masih berjalan dengan `Default` change detection, satu event stream yang lolos masuk ke Zone dapat memaksa Angular mengecek seluruh pohon komponen dari root sampai leaf. Saat melakukan migrasi bertahap, utamakan mengubah komponen pemantau real-time ke standalone `OnPush` yang membaca Signals terlebih dahulu, lalu isolasi service legacy di balik adapter `Observable` sebelum `provideZonelessChangeDetection()` diaktifkan penuh.

---

## Praktik

Pada bagian ini kita menelusuri proyek pendamping nyata di folder `./kode/`. Aplikasi mini ini mensimulasikan penerimaan burst 50 event mutasi rekening di FinCore Portal dengan Angular 22 Zoneless, `@ngrx/signals`, RxJS `bufferTime`, dan Vitest 5 (`vi.useFakeTimers()`).

### Langkah 1 · Mengaktifkan mode Zoneless pada konfigurasi aplikasi

Langkah fondasi adalah mematikan ketergantungan pada `Zone.js` dengan mendaftarkan `provideZonelessChangeDetection()` di `appConfig`. Dengan konfigurasi ini, Angular tidak lagi menjalankan monkey-patch global terhadap timer, promise, atau event `WebSocket`/`EventSource`; pembaruan DOM hanya terjadi ketika ada notifikasi dari Signals, event handler template, atau panggilan eksplisit API reaktif.

```ts
// File: src/app/app.config.ts
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection()],
};
```

Entrypoint aplikasi kemudian mem-bootstrap komponen standalone `AppComponent` menggunakan `appConfig` tersebut tanpa memerlukan `NgModule`:

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => {
  console.error('Gagal bootstrap FinCore M11:', err);
});
```

### Langkah 2 · Merancang `MutationStreamService` dengan `bufferTime` dan backoff

Service ini memisahkan sumber event mentah (`rawFeed$`) dari stream yang sudah diredam (`batchedStream(windowMs)`). Perhatikan dua detail penting: pertama, tipe `MutationEvent` menandai seluruh properti `readonly` dan menyimpan nominal dalam integer rupiah (`deltaIdr`) untuk mencegah kesalahan floating-point (`BR-02`); kedua, operator `filter((batch) => batch.length > 0)` mencegah emisi batch kosong ketika tidak ada transaksi baru selama jendela 100 ms. Selain itu, method `computeBackoffDelayMs` menyediakan perhitungan dasar jeda reconnect eksponensial dengan batas atas `maxMs = 30000`.

```ts
// File: src/app/core/mutation-stream.service.ts
import { Injectable } from '@angular/core';
import { Observable, Subject, bufferTime, filter } from 'rxjs';

export interface MutationEvent {
  readonly sequenceNo: number;
  readonly accountNo: string;
  readonly deltaIdr: number;
}

@Injectable({ providedIn: 'root' })
export class MutationStreamService {
  private readonly rawFeed$ = new Subject<MutationEvent>();

  emitEvent(event: MutationEvent): void {
    this.rawFeed$.next(event);
  }

  batchedStream(windowMs = 100): Observable<MutationEvent[]> {
    return this.rawFeed$.pipe(
      bufferTime(windowMs),
      filter((batch) => batch.length > 0)
    );
  }

  computeBackoffDelayMs(attempt: number, baseMs = 500, maxMs = 30000): number {
    return Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt));
  }
}
```

### Langkah 3 · Menyimpan dan merekonsiliasi state secara idempoten di `MutationFeedStore`

`MutationFeedStore` dibangun memakai `signalStore` dari `@ngrx/signals`. Store menyimpan daftar `items` dan penghitung `batchUpdateCount` agar kita bisa membuktikan secara kuantitatif berapa kali `patchState` benar-benar dipanggil. Properti turunan `totalCount` dan `lastSequenceNo` dihitung menggunakan `computed()` di dalam `withComputed` sehingga tidak pernah ada risiko state turunan tidak sinkron.

Perhatikan metode `ingestBatch`: sebelum memperbarui state, store membangun `Set` berisi `sequenceNo` yang sudah tersimpan, memfilter hanya item baru (`fresh`), lalu keluar lebih awal (`if (fresh.length === 0) return;`) jika seluruh batch berisi duplikat. Dengan cara ini, `batchUpdateCount` tidak bertambah sia-sia dan komponen `OnPush` tidak perlu di-render ulang untuk paket ulangan hasil reconnect.

```ts
// File: src/app/store/mutation-feed.store.ts
import { computed } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import type { MutationEvent } from '../core/mutation-stream.service';

export interface MutationFeedState {
  readonly items: readonly MutationEvent[];
  readonly batchUpdateCount: number;
}

const initialState: MutationFeedState = {
  items: [],
  batchUpdateCount: 0,
};

export const MutationFeedStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ items }) => ({
    totalCount: computed(() => items().length),
    lastSequenceNo: computed(() => {
      const list = items();
      return list.length === 0 ? 0 : list[list.length - 1]!.sequenceNo;
    }),
  })),
  withMethods((store) => ({
    loadSnapshot(snapshot: readonly MutationEvent[]): void {
      const sorted = [...snapshot].sort((a, b) => a.sequenceNo - b.sequenceNo);
      patchState(store, { items: sorted, batchUpdateCount: 1 });
    },

    ingestBatch(batch: readonly MutationEvent[]): void {
      if (batch.length === 0) return;
      const seen = new Set(store.items().map((m) => m.sequenceNo));
      const fresh = batch.filter((m) => !seen.has(m.sequenceNo));
      if (fresh.length === 0) return;
      const merged = [...store.items(), ...fresh].sort(
        (a, b) => a.sequenceNo - b.sequenceNo
      );
      patchState(store, {
        items: merged,
        batchUpdateCount: store.batchUpdateCount() + 1,
      });
    },
  }))
);
```

### Langkah 4 · Menghubungkan stream ter-batch ke komponen `OnPush` dengan `takeUntilDestroyed`

`AppComponent` memakai `ChangeDetectionStrategy.OnPush` dan menyuntikkan dependensi melalui fungsi `inject()`. Di dalam `constructor()`, kita berlangganan `batchedStream(100)` dan memasang `takeUntilDestroyed(this.destroyRef)` agar subscription terputus otomatis ketika komponen dihancurkan—tanpa boilerplate `ngOnDestroy` atau properti `Subscription`. Template hanya membaca Signal `feed.totalCount()`, `feed.batchUpdateCount()`, dan `feed.lastSequenceNo()`, sehingga pembaruan DOM berlangsung presisi pada level view.

```ts
// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MutationStreamService } from './core/mutation-stream.service';
import { MutationFeedStore } from './store/mutation-feed.store';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M11 · Real-time Mutasi &amp; Backpressure</h1>
      <p data-testid="total-count">Total mutasi: {{ feed.totalCount() }}</p>
      <p data-testid="batch-count">Batch update: {{ feed.batchUpdateCount() }}</p>
      <p data-testid="last-seq">Seq terakhir: {{ feed.lastSequenceNo() }}</p>
    </main>
  `,
})
export class AppComponent {
  private readonly stream = inject(MutationStreamService);
  private readonly destroyRef = inject(DestroyRef);
  readonly feed = inject(MutationFeedStore);

  constructor() {
    this.stream
      .batchedStream(100)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((batch) => {
        this.feed.ingestBatch(batch);
      });
  }
}
```

Jika Anda perlu menampilkan nilai nominal rupiah `deltaIdr` di tabel antarmuka, selalu format integer rupiah memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` di lapisan view/computed, bukan menyimpan string berformat di dalam `MutationEvent`.

### Langkah 5 · Menguji burst dan deduplikasi secara deterministik dengan `vi.useFakeTimers()`

Menguji operator berbasis waktu seperti `bufferTime` memakai timer sungguhan (`setTimeout`) membuat test lambat dan rapuh di pipeline CI. Sebagai gantinya, `app.component.spec.ts` mengaktifkan `vi.useFakeTimers()` pada `beforeEach` dan mengembalikannya ke `vi.useRealTimers()` pada `afterEach`. Pengujian memverifikasi tiga asersi kritis sekaligus: sebelum 100 ms terlewati, burst belum memutasi store (`totalCount() === 1`); tepat setelah waktu digeser 100 ms dengan `vi.advanceTimersByTime(100)`, event `sequenceNo: 1` dideduplikasi sehingga total menjadi 50; dan `batchUpdateCount()` tepat bernilai 2 (1 dari `loadSnapshot` ditambah tepat 1 kali dari seluruh burst 50 event).

```ts
// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppComponent } from './app.component';
import { MutationStreamService } from './core/mutation-stream.service';
import { MutationFeedStore } from './store/mutation-feed.store';

describe('Modul 11 · Real-time Backpressure & SignalStore Reconciliation', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('meredam burst 50 event dengan bufferTime menjadi 1 batch update idempoten ke SignalStore', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const stream = TestBed.inject(MutationStreamService);
    const feed = TestBed.inject(MutationFeedStore);

    feed.loadSnapshot([{ sequenceNo: 1, accountNo: '101-01', deltaIdr: 100000 }]);
    fixture.detectChanges();

    for (let seq = 1; seq <= 50; seq++) {
      stream.emitEvent({
        sequenceNo: seq,
        accountNo: '101-01',
        deltaIdr: 10000,
      });
    }

    // Sebelum jendela 100ms selesai, batch belum masuk ke store
    expect(feed.totalCount()).toBe(1);

    vi.advanceTimersByTime(100);
    fixture.detectChanges();

    // seq=1 dideduplikasi sehingga total menjadi 50, dan batchUpdateCount naik tepat 1x (1 snapshot + 1 batch)
    expect(feed.totalCount()).toBe(50);
    expect(feed.batchUpdateCount()).toBe(2);
    expect(feed.lastSequenceNo()).toBe(50);
    expect(
      fixture.nativeElement.querySelector('[data-testid="total-count"]')
        ?.textContent
    ).toContain('50');
  });
});
```

### Menjalankan dan menguji

Masuk ke folder `./kode/` lalu jalankan rangkaian perintah PowerShell berikut untuk memasang dependensi, membangun bundle produksi, memeriksa TypeScript 6 strict (`strictTemplates: true`), dan menjalankan unit test Vitest 5 serta skrip verifikasi menyeluruh `uji.ps1`:

```powershell
cd kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` akan memverifikasi versi Node.js dan pnpm, proyek utama `./kode/`, keempat solusi latihan di `./solusi/latihan-1` sampai `latihan-4`, keberadaan header `File:` pada setiap berkas kode, kebersihan dari UTF-8 BOM dan byte NUL, serta keberadaan operator `bufferTime`. Keluaran yang diharapkan bila seluruh pemeriksaan lulus terlihat seperti berikut:

```text
=== Menguji Modul 11 Angular (Real-time UI & Backpressure) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] Backpressure bufferTime & deduplikasi sequenceNo terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 11 Angular).
```

---

## Konvensi & best practice production

Membangun UI real-time yang lulus uji di localhost jauh lebih mudah dibanding mempertahankannya tetap stabil saat jam tutup kliring atau ketika jaringan antar-cabang sedang fluktuatif. Terapkan konvensi operasional berikut sebelum merilis fitur SSE atau WebSocket ke environment staging maupun production.

> [!IMPORTANT]
> **Di production:** Jangan pernah mengizinkan pesan SSE atau WebSocket menulis langsung ke state UI tanpa lapisan validasi payload, deduplikasi monotonik, batas panjang koleksi di memori browser, dan peredaman waktu (`bufferTime`/`auditTime`/`sampleTime`). Selalu autentikasikan stream lewat cookie sesi `HttpOnly` BFF (atau tiket berumur pendek sekali pakai) dan pastikan data PII yang mengalir tetap di-mask sesuai kebijakan `BR-04` sebelum di-render ke DOM.

1. **Tetapkan batas retensi memori (sliding window) di client store.** Feed mutasi yang dibiarkan terbuka seharian penuh pada monitor operasi cabang dapat menumpuk puluhan ribu objek di dalam array `store.items()`. Setelah melewati ambang aman (misalnya 500–1.000 baris terbaru untuk tampilan live), pangkas item terlama dari view memori dan arahkan operator ke tombol pencarian historis berbasis pagination server. Selain menjaga penggunaan RAM browser tetap rata, pemangkasan ini memastikan operasi penyortiran dan pembentukan `Set` di `ingestBatch` tetap konstan dan cepat.
2. **Gunakan skema validasi defensif pada batas jaringan.** Event JSON dari server dapat berubah saat backend di-deploy lebih awal daripada bundle frontend (version skew). Validasi minimal keberadaan `sequenceNo` bertipe integer, `accountNo` bertipe string, dan `deltaIdr` bertipe safe integer (`Number.isSafeInteger`). Bila frame tidak valid, catat telemetri error dengan correlation ID tanpa melempar exception yang membunuh seluruh stream.
3. **Pisahkan status koneksi dari data domain.** Tambahkan state eksplisit seperti `'connecting' | 'live' | 'reconnecting' | 'stale'` di store agar operator cabang selalu tahu apakah angka saldo di layar masih segar atau tertahan akibat putusnya koneksi. Tampilkan badge peringatan yang jelas dan tetap bisa diakses pembaca layar (`aria-live="polite"` tanpa spam pengumuman tiap mutasi).
4. **Hormatilah lifecycle tab dan resource bersama.** Untuk satu origin portal, idealnya buka satu koneksi SSE ter-share per sesi tab (atau pertimbangkan `BroadcastChannel` bila operator sering membuka lima tab portal sekaligus) agar tidak memicu batas koneksi browser maupun membebani gateway internal FinCore.
5. **Konfigurasi reverse proxy secara eksplisit.** Di Nginx atau gateway Kubernetes, matikan buffering respons (`proxy_buffering off;` dan header `X-Accel-Buffering: no`) khusus untuk rute `/stream/*` SSE; jika tidak, Nginx akan menahan frame kecil di buffer internal dan UI akan tampak membeku lalu memuntahkan puluhan event sekaligus secara acak.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan `bufferTime(100)` atau `debounceTime(100)` tanpa menguasai semantik waktunya serta lupa mengembalikan fungsi cleanup pada `new Observable()` adalah dua penyebab utama bug UI membeku dan kebocoran koneksi di aplikasi Angular real-time. Selalu sertakan uji unit dengan `vi.useFakeTimers()` untuk membuktikan perilaku batching sekaligus uji teardown saat komponen dihancurkan.

### 1. Memanggil `patchState` langsung pada setiap event tanpa backpressure

Kesalahan paling umum adalah mengalirkan `Subject` atau callback `onmessage` mentah langsung ke store tanpa operator peredam waktu.

```ts
// Salah: 200 event/detik = 200 kali patchState + 200 siklus render DOM
this.rawEvents$
  .pipe(takeUntilDestroyed(this.destroyRef))
  .subscribe((event) => this.feed.ingestBatch([event]));
```

**Akibatnya:** Saat settlement akhir hari mengirim burst 50–200 mutasi per detik, main thread habis dipakai mengalokasikan array baru, menyortir ulang seluruh daftar, dan memperbarui DOM berulang kali. Tombol persetujuan maker-checker terasa macet dan [INP](../../../05-lampiran/glosarium.md#inp) melonjak di atas 500 ms.

```ts
// Benar: redam burst dengan bufferTime dan buang jendela kosong
this.stream
  .batchedStream(100)
  .pipe(takeUntilDestroyed(this.destroyRef))
  .subscribe((batch) => this.feed.ingestBatch(batch));
```

### 2. Menggunakan `debounceTime` untuk feed transaksi kontinu

Sebagian developer menyamakan masalah burst dengan kotak pencarian teks lalu memasang `debounceTime(150)`.

```ts
// Salah: debounceTime menunggu aliran diam selama 150ms penuh
this.rawEvents$.pipe(debounceTime(150)).subscribe((latest) => {
  this.updateTicker(latest);
});
```

**Akibatnya:** Selama pasar atau kliring sibuk mengirim minimal satu event setiap 80 ms, timer `debounceTime` akan terus di-reset tanpa pernah memancarkan satu pun pembaruan. UI terlihat membeku dan tertinggal jauh dari kondisi server sesungguhnya—kondisi ini disebut starvation.

```ts
// Benar: untuk nilai terbaru gunakan auditTime; untuk semua baris gunakan bufferTime
this.rawEvents$.pipe(auditTime(150)).subscribe((latest) => {
  this.updateTicker(latest);
});
```

### 3. Mengabaikan deduplikasi dan mengasumsikan urutan kedatangan paket selalu benar

Developer sering langsung menyambung array baru di belakang array lama (`[...store.items(), ...batch]`) tanpa memeriksa `sequenceNo`.

```ts
// Salah: reconnect atau retry gateway langsung menggandakan mutasi
ingestBatch(batch: readonly MutationEvent[]): void {
  patchState(store, { items: [...store.items(), ...batch] });
}
```

**Akibatnya:** Ketika jaringan cabang tersendat dan SSE menyambung ulang memakai `Last-Event-ID`, lima mutasi terakhir bisa muncul dua kali di daftar dan mengacaukan total agregat di kartu ringkasan saldo.

```ts
// Benar: filter dengan Set sequenceNo dan urutkan secara deterministik
const seen = new Set(store.items().map((m) => m.sequenceNo));
const fresh = batch.filter((m) => !seen.has(m.sequenceNo));
if (fresh.length === 0) return;
const merged = [...store.items(), ...fresh].sort(
  (a, b) => a.sequenceNo - b.sequenceNo
);
patchState(store, {
  items: merged,
  batchUpdateCount: store.batchUpdateCount() + 1,
});
```

### 4. Membuka `EventSource` atau `WebSocket` tanpa teardown dan tanpa backoff jitter

Kesalahan berikutnya adalah memanggil `new EventSource(...)` di `ngOnInit` tanpa memanggil `close()` di teardown, lalu memasang `setTimeout(() => connect(), 1000)` statis ketika terjadi error.

```ts
// Salah: koneksi bocor tiap pindah halaman dan memicu thundering herd
ngOnInit(): void {
  const es = new EventSource('/api/stream');
  es.onerror = () => setTimeout(() => this.ngOnInit(), 1000);
}
```

**Akibatnya:** Setiap kali teller membuka dan menutup halaman detail rekening sepuluh kali, browser menyimpan sepuluh koneksi SSE yatim yang menghabiskan slot koneksi serta memori. Ketika server di-restart, seluruh browser di jaringan cabang serentak memukul endpoint setiap detik tepat.

```ts
// Benar: bungkus di Observable dengan cleanup source.close() + exponential backoff ber-jitter
// Gunakan DestroyRef / takeUntilDestroyed dan hitung delay dengan computeReconnectDelayMs
```

---

## Di dunia nyata

Pada skenario operasional **FinCore Portal** milik Bank Nusantara Digital (`ops.fincore.test`), modul real-time ini menjadi tulang punggung dua layar bertekanan tinggi: **Monitor Mutasi Giro Korporat** dan **Antrean Persetujuan Maker-Checker (`BR-01`)**. Setiap sore setelah jam tutup kliring BI-FAST dan saat batch settlement payroll korporat dieksekusi, ratusan transaksi dapat membukukan mutasi ke rekening penampungan hanya dalam hitungan detik. Di saat yang sama, puluhan supervisor checker di kantor pusat maupun cabang daerah membuka dashboard yang sama untuk meninjau anomali nominal besar dan memastikan tidak ada akun yang melanggar batas eksposur harian.

Tanpa strategi [Backpressure](../../../05-lampiran/glosarium.md#backpressure), pembaruan beruntun langsung ke state UI memicu lonjakan penggunaan CPU di laptop teller spesifikasi menengah, membuat dialog konfirmasi persetujuan lambat terbuka, dan mendorong [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) khususnya [INP](../../../05-lampiran/glosarium.md#inp) melewati ambang 500 ms. Dengan menggabungkan `bufferTime(100)` dan deduplikasi `sequenceNo` sebelum memanggil `patchState` di `MutationFeedStore`, setiap burst 50 sampai 200 event dipadatkan menjadi satu pembaruan DOM per 100 ms dalam mode Angular 22 [Zoneless](../../../05-lampiran/glosarium.md#zoneless). UI tetap lincah sehingga klik keyboard maupun mouse pada tombol approval langsung direspons.

Dari sisi keandalan dan kepatuhan, aliran event yang masuk juga tidak membawa data sensitif utuh seperti NIK nasabah. Field identitas sensitif sudah di-mask di backend BFF (`BR-04`), sementara nominal transaksi tetap ditransfer sebagai integer rupiah agar kalkulasi total batch di sisi klien akurat tanpa pembulatan biner. Apabila reverse proxy mengalami rolling restart selama beberapa detik, mekanisme [Exponential backoff](../../../05-lampiran/glosarium.md#exponential-backoff) dengan jitter menyebarkan upaya reconnect ribuan tab secara bertahap. Setelah koneksi pulih, rekonsiliasi idempoten berdasarkan `sequenceNo` menjamin seluruh supervisor melihat urutan transaksi identik tanpa satu baris pun ganda atau hilang.

---

## Latihan

Seluruh latihan berikut memiliki implementasi referensi dan unit test Vitest yang dapat dijalankan di subfolder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Kerjakan secara mandiri terlebih dahulu sebelum membandingkan dengan solusi.

1. **`[Dasar]` Latihan 1 · Rekonsiliasi snapshot & delta idempoten (`solusi/latihan-1/`)**
   Implementasikan fungsi murni `mergeSnapshotAndDeltas` di `src/reconcile-stream.ts` yang menerima `snapshot` dan `deltas` bertipe `readonly SeqMutation[]`. Fungsi harus mempertahankan versi snapshot bila terdapat `sequenceNo` bentrok, menambahkan delta yang belum ada, dan mengembalikan array terurut naik berdasarkan `sequenceNo`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-1/` lulus; ketika snapshot memiliki `sequenceNo: 2` (`amountIdr: 20000`) dan delta berisi `sequenceNo: 2` (`amountIdr: 99999`), `1`, dan `3`, hasil akhir tepat `[1, 2 (20000), 3]` tanpa duplikasi maupun mutasi terhadap array input.

2. **`[Menengah]` Latihan 2 · Batching burst dengan RxJS `bufferTime` (`solusi/latihan-2/`)**
   Bangun helper generik `batchBurstStream<T>(source$, windowMs)` di `src/burst-batcher.ts` menggunakan operator `bufferTime` dan `filter`, lalu tulis verifikasi berbasis `vi.useFakeTimers()` pada `test/burst-batcher.test.ts` yang membuktikan 20 event sinkron digabungkan menjadi tepat satu batch setelah 100 ms.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2/` lulus; sebelum `vi.advanceTimersByTime(100)` daftar batch masih kosong (`length === 0`), sesudahnya berjumlah tepat 1 batch berisi 20 item, dan jendela kosong berikutnya tidak memancarkan array kosong.

3. **`[Menengah]` Latihan 3 · Kalkulator exponential backoff & jitter (`solusi/latihan-3/`)**
   Implementasikan fungsi `computeReconnectDelayMs(attempt, baseMs, maxDelayMs, jitterRatio)` di `src/backoff.ts` untuk menghitung jeda reconnect yang bertumbuh eksponensial, berhenti di batas `maxDelayMs`, menangani nilai `attempt` negatif secara aman, serta menerapkan faktor `jitterRatio`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-3/` lulus; nilai default menghasilkan `500` ms (`attempt: 0`), `1000` ms (`attempt: 1`), `2000` ms (`attempt: 2`), dan tertahan di `30000` ms pada `attempt: 10`.

4. **`[Tantangan]` Latihan 4 · Parser frame teks SSE (`solusi/latihan-4/`)**
   Bangun fungsi `parseSseFrame(rawFrame)` di `src/sse-parser.ts` yang mengurai baris `id:`, `event:`, dan beberapa baris `data:` (mendukung newline `\n` maupun `\r\n`) menjadi objek `ParsedSseFrame` dengan nilai default `event: 'message'` dan menggabungkan multi-line `data:` memakai karakter `\n`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-4/` lulus; input `'id: 42\nevent: mutation\ndata: {"seq":42}\ndata: {"ok":true}'` menghasilkan `{ id: '42', event: 'mutation', data: '{"seq":42}\n{"ok":true}' }`.

---

## Ringkasan

- Pilih transport sesuai arah data: gunakan HTTP polling untuk pembaruan jarang, [SSE](../../../05-lampiran/glosarium.md#sse) (`EventSource`) untuk stream satu arah server-ke-klien seperti feed mutasi, dan [WebSocket](../../../05-lampiran/glosarium.md#websocket) hanya bila aplikasi sungguh membutuhkan komunikasi dua arah berlatensi rendah.
- Bungkus API browser `EventSource` dan `WebSocket` ke dalam `Observable` RxJS dengan fungsi teardown `close()` eksplisit, lalu ikat langganannya di komponen memakai `takeUntilDestroyed(destroyRef)` untuk mencegah kebocoran koneksi.
- Terapkan [Backpressure](../../../05-lampiran/glosarium.md#backpressure) di sisi konsumen sebelum menyentuh state reaktif: `bufferTime(100)` + `filter(batch => batch.length > 0)` untuk feed lossless seperti ledger mutasi, sedangkan `auditTime` atau `sampleTime` untuk snapshot terbaru yang boleh menimpa nilai lama.
- Hindari `debounceTime` pada stream kontinu karena berisiko menahan pembaruan tanpa batas (starvation) selama trafik tetap tinggi.
- Satukan snapshot awal dan delta stream secara idempoten di [NgRx SignalStore](../../../05-lampiran/glosarium.md#ngrx-signalstore) memakai `sequenceNo` monotonik (`Set`/`Map`) agar reconnect maupun paket tidak berurutan tidak pernah menggandakan transaksi.
- Kendalikan badai reconnect memakai [Exponential backoff](../../../05-lampiran/glosarium.md#exponential-backoff) berbatas atas (`maxDelayMs`) dan jitter guna mencegah thundering herd terhadap gateway FinCore.
- Di Angular 22 [Zoneless](../../../05-lampiran/glosarium.md#zoneless), pola legacy seperti `NgZone.run()` dan `BehaviorSubject` di setiap service tidak lagi diperlukan; cukup dorong batch teredam ke `SignalStore` (`patchState`) dan uji perilaku waktunya secara deterministik dengan `vi.useFakeTimers()`.

---

## Referensi resmi

- [Angular Docs · Zoneless change detection](https://angular.dev/guide/zoneless)
- [Angular Docs · RxJS Interop (`takeUntilDestroyed` & `toSignal`)](https://angular.dev/ecosystem/rxjs-interop)
- [NgRx Docs · SignalStore (`@ngrx/signals`)](https://ngrx.io/guide/signals/signal-store)
- [RxJS Docs · `bufferTime`](https://rxjs.dev/api/operators/bufferTime)
- [RxJS Docs · `auditTime`](https://rxjs.dev/api/operators/auditTime)
- [MDN Web Docs · Using Server-Sent Events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server_sent_events)
- [MDN Web Docs · WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
- [Vitest Docs · Fake Timers (`vi.useFakeTimers`)](https://vitest.dev/api/vi.html#vi-usefaketimers)

---

## Checkpoint capstone

- [x] Antrean mutasi live FinCore meredam burst event dengan `bufferTime`/`auditTime` sebelum memperbarui `SignalStore` secara idempoten berdasarkan `sequenceNo` pada [Capstone FinCore Portal Milestone M2](../../capstone-fincore-portal/README.md).
- [ ] Koneksi stream real-time ke BFF FinCore Portal (`*.fincore.test`) telah diuji bersama skenario reconnect exponential backoff dan masking PII (`BR-04`) saat integrasi Milestone M3.

---

**Navigasi:** [← Modul 10: Styling Modern & Aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) · [Bagian II: State, Data & UI](../README.md) · [Modul 12: Performa Rendering & Pengalaman Pengguna →](../12-performa-rendering-dan-pengalaman-pengguna/README.md) · [Silabus](../../../SILABUS.md)
