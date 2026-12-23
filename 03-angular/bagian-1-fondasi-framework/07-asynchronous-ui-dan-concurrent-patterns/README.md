# Modul 07 · Asynchronous UI & Concurrent Patterns

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
> **Prasyarat:** Memahami Signals, `DestroyRef`, dan Routing/Forms (Modul 01–06).

Modul ini membedah cara merancang alur asynchronous yang deterministik di Angular 22 menggunakan RxJS 7, [RxJS flattening operators](../../../05-lampiran/glosarium.md#rxjs-flattening-operators), pembersihan subscription otomatis lewat `takeUntilDestroyed()`, serta interoperabilitas Signals melalui `toSignal()` dan `toObservable()`. Pada domain operasional FinCore Portal (`*.fincore.test`), pola konkurensi ini menjadi garis pertahanan utama agar pencarian nasabah CIF bebas [race condition](../../../05-lampiran/glosarium.md#race-condition) dan mutasi transaksi perbankan mematuhi prinsip anti-double-submit (`BR-03`) bersama [idempotency key](../../../05-lampiran/glosarium.md#idempotency-key).

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan perilaku `Observable` terhadap `Promise`, membedakan [cold observable](../../../05-lampiran/glosarium.md#cold-observable) dari [hot observable](../../../05-lampiran/glosarium.md#hot-observable), serta menentukan kapan memakai `Subject`, `BehaviorSubject`, atau `ReplaySubject` pada alur event UI.
2. Memilih dan merangkai [RxJS flattening operators](../../../05-lampiran/glosarium.md#rxjs-flattening-operators) (`switchMap`, `exhaustMap`, `concatMap`, dan `mergeMap`) berdasarkan kontrak konkurensi domain FinCore Portal, mulai dari pencarian CIF real-time hingga persetujuan transaksi `BR-03`.
3. Mencegah memory leak dan eksekusi ganda pada aplikasi SPA Zoneless menggunakan `takeUntilDestroyed()`, `DestroyRef`, serta `AsyncPipe` sesuai aturan injection context Angular 22.
4. Mengintegrasikan stream RxJS dengan [Signals](../../../05-lampiran/glosarium.md#signal) secara bersih lewat `toSignal()` dan `toObservable()`, termasuk penempatan operator `catchError` agar stream luar tetap hidup setelah kegagalan HTTP.
5. Menguji perilaku pembatalan `switchMap`, pengabaian klik ganda `exhaustMap`, dan urutan antrean `concatMap` menggunakan Vitest 5 pada komponen Standalone Zoneless.
6. Mengaudit dan memigrasikan pola legacy Angular (`Subject` teardown manual di `ngOnDestroy()`, `Zone.js`, `@Input`/`@Output` lama, serta Karma/Jasmine) ke arsitektur reaktif modern Angular 22.

## Konsep

### Masalah yang diselesaikan

Pada aplikasi operasional perbankan seperti FinCore Portal, hampir setiap interaksi penting bersifat asynchronous. Teller mencari data nasabah berdasarkan nomor CIF lewat jaringan cabang yang latensinya fluktuatif. Petugas maker menekan tombol kirim transfer bernilai puluhan juta Rupiah saat jaringan melambat. Supervisor checker menyetujui antrean jurnal secara berurutan pada alur maker-checker (`BR-01`).

Tanpa orkestrasi konkurensi yang tepat, tiga kelas bug segera muncul di production:

1. **Race condition (out-of-order response).** Query `"SLOW"` memakan 80 ms sedangkan query `"FAST"` hanya 10 ms. Hasil `"FAST-NASABAH"` tampil lebih dulu, lalu 70 ms kemudian respons `"SLOW-NASABAH"` menimpanya sehingga operator melihat data nasabah yang keliru.
2. **Double submit pada mutasi finansial (`BR-03`).** Ketika tombol kirim ditekan dua kali karena layar belum berpindah, dua request POST meluncur bersamaan. Tanpa operator yang menahan pemicu in-flight dan tanpa header `Idempotency-Key`, saldo berpotensi terdebit ganda.
3. **Memory leak di SPA.** Saat operator berpindah rute, subscription hot stream (ticker WebSocket, SSE, atau `fromEvent`) yang tidak ditutup tetap aktif di latar belakang, menahan komponen di memori, dan mengotori log audit PII (`BR-04`).

Angular 22 membagi tanggung jawab secara tegas: **Signals** mengelola state sinkron di UI dan template Zoneless, sedangkan **RxJS** mengatur waktu, pembatalan, antrean event, dan konkurensi asynchronous.

### `Observable` vs `Promise`, serta Cold vs Hot Observable

`Promise` merepresentasikan satu nilai masa depan yang **eager**: pekerjaan langsung dimulai saat `new Promise(...)` atau `fetch()` dipanggil meski belum ada `.then()`. Selain hanya menghasilkan satu nilai, `Promise` tidak memiliki mekanisme pembatalan bawaan tanpa `AbortController` dan `AbortSignal`.

Sebaliknya, `Observable` adalah stream berbasis push yang memancarkan nol hingga banyak nilai sepanjang waktu, ditutup sinyal `complete` atau `error`. Keunggulan utamanya adalah sifat **lazy** pada [cold observable](../../../05-lampiran/glosarium.md#cold-observable) serta kontrak **teardown** bawaan: memanggil `.unsubscribe()` (atau otomatis lewat `switchMap` dan `takeUntilDestroyed()`) langsung membatalkan request `HttpClient` yang sedang berjalan.

| Aspek | `Promise` | `Observable` (RxJS 7) |
|---|---|---|
| Jumlah nilai | Tepat satu nilai atau error | Nol hingga banyak nilai |
| Eksekusi awal | Eager (langsung berjalan) | Lazy untuk cold observable |
| Pembatalan | Perlu `AbortController` | Bawaan via `unsubscribe()` |
| Komposisi waktu | Terbatas ([Promise combinator](../../../05-lampiran/glosarium.md#promise-combinator)) | Kaya (`debounceTime`, `switchMap`, `exhaustMap`, `retry`) |

Berdasarkan kepemilikan produser datanya, stream RxJS terbagi menjadi dua:

- **[Cold observable](../../../05-lampiran/glosarium.md#cold-observable):** Produser dibuat ulang tiap kali di-subscribe (contoh: `HttpClient.get()`, `of()`). Dua subscriber memicu dua request independen kecuali di-share dengan `shareReplay`.
- **[Hot observable](../../../05-lampiran/glosarium.md#hot-observable):** Produser hidup di luar subscriber dan memancarkan event ke semua pendengar aktif (contoh: `Subject`, `BehaviorSubject`, `ReplaySubject`, `fromEvent`, WebSocket).

Keluarga `Subject` menghubungkan event DOM ke pipeline RxJS: `Subject<T>` untuk trigger event murni seperti `query$` dan `submit$`; `BehaviorSubject<T>` bila nilai terakhir wajib tersedia bagi subscriber baru (di Angular 22, state lokal seperti ini biasanya cukup memakai `signal<T>()`); serta `ReplaySubject<T>(n)` untuk memutar ulang `n` emisi terakhir.

```ts
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

// Cold observable: belum berjalan sampai di-subscribe
const cifLookup$: Observable<string[]> = of(['CIF-001-NASABAH']).pipe(delay(50));

// Membatalkan sebelum 50 ms mencegah callback next dipanggil
const subscription = cifLookup$.subscribe((rows) => {
  console.log('Hasil CIF:', rows);
});
subscription.unsubscribe();
```

Membedakan cold dan hot mencegah dua jebakan klasik: memicu panggilan API ganda akibat dua subscription terpisah, serta mengharapkan event lama muncul kembali pada `Subject` baru.

### Event Loop, Scheduler, dan Eksekusi di Angular Zoneless

Berbeda dari `Promise`, **RxJS bersifat sinkron secara default**. Ekspresi `of('A', 'B').subscribe(...)` tanpa operator waktu (`delay()`, `debounceTime()`, atau `observeOn(asyncScheduler)`) langsung selesai di call stack yang sama.

Di aplikasi [Zoneless](../../../05-lampiran/glosarium.md#zoneless) (`provideZonelessChangeDetection()`), tidak ada lagi [NgZone](../../../05-lampiran/glosarium.md#ngzone) maupun monkey-patching `Zone.js`. Penjadwalan [change detection](../../../05-lampiran/glosarium.md#change-detection) hanya berjalan ketika salah satu pemberitahuan resmi terjadi: Signal di template berubah, `AsyncPipe` menerima emisi baru, event handler template dieksekusi, atau `ChangeDetectorRef.markForCheck()` dipanggil.

Karena itu, saat `delay(40)` pada macrotask queue [event loop](../../../05-lampiran/glosarium.md#event-loop) selesai dan `this.submittedIds.update(...)` dieksekusi, Angular 22 memperbarui node DOM terkait secara presisi tanpa memindai seluruh pohon komponen. Hasilnya adalah performa stabil dan stack trace yang bersih.

### RxJS Flattening Operators: Memilih Kontrak Konkurensi

Saat stream luar (ketikan atau klik) menghasilkan stream dalam (panggilan HTTP), operator `map()` biasa hanya membentuk `Observable<Observable<T>>`. Untuk meratakannya menjadi `Observable<T>`, RxJS menyediakan empat [RxJS flattening operators](../../../05-lampiran/glosarium.md#rxjs-flattening-operators) dengan kontrak konkurensi yang berbeda:

| Operator | Saat emisi baru tiba ketika inner masih aktif | Kasus FinCore | Risiko salah pakai |
|---|---|---|---|
| `switchMap` | Membatalkan inner lama, lalu menjalankan inner baru | Pencarian CIF real-time, filter mutasi | Memutus koneksi bayar saat server sudah mendebit |
| `exhaustMap` | Mengabaikan emisi baru sampai inner aktif selesai | Submit transfer (`BR-03`), approval (`BR-01`) | Menghilangkan ketikan terbaru di search bar |
| `concatMap` | Mengantrekan emisi baru (FIFO) satu per satu | Posting jurnal berurutan, log audit (`BR-04`) | Antrean menumpuk pada autocomplete cepat |
| `mergeMap` | Menjalankan inner paralel (bisa dibatasi `concurrency`) | Fetch metadata independen non-kritis | Klik ganda memicu transfer dobel |

Mari kita visualisasikan bagaimana empat strategi tersebut memperlakukan dua pemicu yang berdekatan di FinCore Portal:

```mermaid
flowchart LR
    Q["Query CIF: SLOW lalu FAST"] --> SM["switchMap"]
    SM -->|"Batalkan SLOW"| SR["Hanya hasil FAST-NASABAH"]

    T["Klik Submit: K1 lalu K2"] --> EM["exhaustMap"]
    EM -->|"Abaikan K2 saat K1 in-flight"| ER["Hanya TRX-K1 terkirim"]

    J["Job Jurnal: J1 lalu J2"] --> CM["concatMap"]
    CM -->|"Antrekan J2 tunggu J1"| CR["Urutan tetap J1 lalu J2"]

    P["Fetch Independen: A lalu B"] --> MM["mergeMap"]
    MM -->|"Jalankan paralel"| MR["Siapa cepat keluar dulu"]
```

Diagram alur di atas membantu menghafal perbedaan semantik masing-masing operator. Untuk melihat efek waktu nyatanya terhadap jaringan yang tidak stabil, perhatikan pula diagram urutan berikut yang membandingkan skenario `searchCif()` dengan `switchMap` dan `submitTransfer()` dengan `exhaustMap`:

```mermaid
sequenceDiagram
    participant UI as "UI Operator (Teller)"
    participant SW as "switchMap (Pencarian CIF)"
    participant EX as "exhaustMap (Transfer BR-03)"
    participant API as "Core API (api.fincore.test)"

    UI->>SW: onSearch("SLOW")
    SW->>API: GET /cif?q=SLOW (80 ms)
    UI->>SW: onSearch("FAST")
    SW--xAPI: Unsubscribe request SLOW
    SW->>API: GET /cif?q=FAST (10 ms)
    API-->>SW: ["FAST-NASABAH"]
    SW-->>UI: Signal searchResults = ["FAST-NASABAH"]

    UI->>EX: triggerSubmit("K1")
    EX->>API: POST /transfers (Idempotency-Key K1, 40 ms)
    UI->>EX: triggerSubmit("K2")
    Note over EX: K1 masih in-flight, K2 diabaikan
    API-->>EX: 200 OK TRX-K1
    EX-->>UI: Signal submittedIds = ["TRX-K1"]
```

Catatan penting mengenai `exhaustMap`: operator ini bekerja di sisi client selama request masih in-flight. Begitu respons `TRX-K1` kembali atau gagal, gerbang `exhaustMap` terbuka lagi. Oleh sebab itu, aturan `BR-03` **wajib memasangkan** `exhaustMap` dengan `Idempotency-Key` yang diverifikasi server. Bila jaringan terputus tepat setelah server menulis transaksi, retry dengan key yang sama memastikan server tidak membuat transfer kedua.

Untuk posting jurnal yang menuntut urutan efek samping ketat, `concatMap` menahan item kedua hingga item pertama selesai sehingga urutan keluaran selalu `['J1', 'J2']`. Sementara itu, `mergeMap` mendukung batas konkurensi (`mergeMap(fn, 3)`) agar pengambilan metadata paralel tidak membanjiri API gateway.

Pada pencarian CIF di aplikasi nyata, `switchMap` hampir selalu diawali penjaga lalu lintas:

```ts
import { debounceTime, distinctUntilChanged, filter, switchMap } from 'rxjs/operators';

const searchResults$ = query$.pipe(
  debounceTime(300),
  distinctUntilChanged(),
  filter((q) => q.trim().length >= 3),
  switchMap((q) => fetchCifFromApi(q))
);
```

`debounceTime(300)` menunggu jeda ketikan ([debounce](../../../05-lampiran/glosarium.md#debounce)), `distinctUntilChanged()` membuang nilai identik berurutan, `filter(...)` mencegah query terlalu pendek membebani log audit PII (`BR-04`), dan `switchMap(...)` membatalkan request usang.

### Manajemen Siklus Hidup Memory-Safe: `takeUntilDestroyed()`, `DestroyRef`, dan `AsyncPipe`

Setiap panggilan `.subscribe()` pada hot stream seperti `Subject` atau `fromEvent` wajib ditutup agar tidak bocor. Angular 22 menyediakan dua mekanisme bebas boilerplate:

1. **`AsyncPipe` di template.** Stream tampil via `items$ | async` tanpa `.subscribe()` di TypeScript; Angular otomatis subscribe, memicu update Zoneless, dan unsubscribe saat view dihancurkan.
2. **`takeUntilDestroyed()` dari `@angular/core/rxjs-interop`.** Bila Anda membutuhkan side effect imperatif (misalnya memperbarui `signal`), tutup pipeline dengan operator ini agar terikat pada `DestroyRef` komponen.

Perhatikan aturan **injection context**: `takeUntilDestroyed()` tanpa argumen memanggil `inject(DestroyRef)` secara internal sehingga hanya sah di `constructor()` atau field initializer. Jika Anda menyimpan `private readonly destroyRef = inject(DestroyRef)` lalu mengopernya sebagai `takeUntilDestroyed(this.destroyRef)`, operator tersebut aman dipakai di method mana pun setelah refactor.

### Interoperabilitas RxJS dan Signals: `toSignal()` dan `toObservable()`

Dua fungsi resmi di `@angular/core/rxjs-interop` menjembatani stream berbasis waktu (RxJS) dan grafik nilai sinkron (Signals):

- **`toSignal(source$, options)`** otomatis men-subscribe stream, menyimpan nilai terakhir sebagai read-only `Signal`, dan membersihkan subscription saat `DestroyRef` hancur. Opsi `{ initialValue: [] as string[] }` menghasilkan `Signal<string[]>` tanpa `undefined`; `{ requireSync: true }` mewajibkan emisi sinkron (cocok untuk `BehaviorSubject` atau `startWith`); tanpa keduanya bertipe `Signal<T | undefined>`. Bila stream memancarkan `error`, `toSignal()` akan melempar ulang error tersebut saat dibaca, sehingga tangani kegagalan lebih dulu lewat `catchError` di pipeline RxJS.
- **`toObservable(mySignal)`** mengubah `Signal` menjadi `Observable` lewat mekanisme [effect](../../../05-lampiran/glosarium.md#effect) asynchronous yang glitch-free: tiga `.set()` sinkron berurutan hanya memancarkan nilai stabil terakhir sehingga aman dirangkai dengan `debounceTime()` dan `switchMap()`.

Prinsip pemisahannya sederhana: [derived state](../../../05-lampiran/glosarium.md#derived-state) sinkron (seperti memformat integer Rupiah dengan `Intl.NumberFormat('id-ID', ...)` atau mengecek aturan `BR-01`) selalu berada di `computed()`. Sebaliknya, orkestrasi waktu, pembatalan, antrean, dan [backpressure](../../../05-lampiran/glosarium.md#backpressure) WebSocket tetap di RxJS.

### Trade-off: `toSignal()`, `AsyncPipe`, dan `resource()` di Angular 22

Saat membangun fitur baru di FinCore Portal, Anda akan berhadapan dengan tiga cara utama mengonsumsi data asynchronous di template: `toSignal()`, `AsyncPipe`, dan API berbasis Signal (`resource()`/`httpResource()`). Ketiganya memiliki trade-off arsitektur yang berbeda:

- **`toSignal()` unggul untuk state yang juga dibaca di TypeScript.** Begitu sebuah hasil pencarian CIF perlu digabungkan dengan state lain di dalam `computed()` — misalnya menghitung jumlah hasil, menampilkan badge kosong, atau melakukan cross-check dengan filter cabang — `toSignal()` menghindari kebutuhan mengoper `items$ | async` berulang kali di template. Konsekuensinya, Anda harus memperhatikan `initialValue`, penanganan `catchError` agar tidak melempar ulang error saat dibaca, serta konteks injeksi (`injector` jika dibuat di luar konstruktor).
- **`AsyncPipe` tetap praktis untuk stream murni tampilan.** Jika sebuah `Observable` hanya di-render satu kali di HTML tanpa diturunkan ke `computed()`, `AsyncPipe` mengurangi kode TypeScript dan otomatis menutup subscription saat blok `@if` bernilai `false`. Perlu diingat, menaruh dua `stream$ | async` terhadap cold observable HTTP yang sama tanpa `shareReplay({ bufferSize: 1, refCount: true })` akan menembakkan dua request jaringan identik; itulah mengapa pemakaian satu kali melalui `@if (stream$ | async; as data)` atau konversi ke `toSignal()` jauh lebih aman.
- **`resource()` / `httpResource()` menyederhanakan pembacaan data sederhana.** Untuk pembacaan `GET` yang parameternya langsung berasal dari `Signal` (seperti detail nasabah saat `cifId()` berubah) tanpa logika waktu kompleks, `resource()` menghilangkan kebutuhan membuat `Subject` maupun merangkai `switchMap` manual karena pembatalan request lama sudah ditangani otomatis lewat `AbortSignal`. Namun begitu Anda membutuhkan orkestrasi `debounceTime`, penolakan klik ganda `exhaustMap` (`BR-03`), antrean ketat `concatMap`, atau kendali [backpressure](../../../05-lampiran/glosarium.md#backpressure) pada stream event tinggi, RxJS tetap menjadi pilihan utama.

Keputusan praktis di tim biasanya mengikuti garis pemisah yang jelas: gunakan `resource()` untuk fetch deklaratif sederhana yang murni bergantung pada Signal, gunakan `toSignal()` sebagai gerbang akhir dari pipeline RxJS kompleks menuju template Zoneless, dan batasi `AsyncPipe` pada potongan view kecil yang tidak membutuhkan derivasi state lintas sinyal.

### Legacy Bridge Note

Pada codebase Angular 12–16, Anda akan sering menjumpai `NgModule`, `Zone.js`, `*ngIf`/`*ngFor`/`*ngSwitch`, `@Input`/`@Output`, injeksi lewat `constructor`, test runner Karma/Jasmine, serta pola manual `private destroy$ = new Subject<void>()` + `takeUntil(this.destroy$)` + `ngOnDestroy()`. Berikut peta migrasi ringkas ke Angular 22:

| Pola Legacy (Angular 12–16) | Padanan Modern (Angular 22) |
|---|---|
| `NgModule` | Standalone component (default) |
| `Zone.js` / `NgZone` | `provideZonelessChangeDetection()` + Signals |
| `*ngIf`, `*ngFor`, `*ngSwitch` | `@if`, `@for`, `@switch` |
| `@Input()` / `@Output()` | `input()` / `input.required()` / `output()` |
| `constructor(private svc: CifService)` | `private readonly svc = inject(CifService)` |
| `destroy$` + `takeUntil` + `ngOnDestroy()` | `takeUntilDestroyed(this.destroyRef)` / `toSignal()` |
| Karma + Jasmine | Vitest 5 (`@angular/build:unit-test`) |

Saat memigrasikan fitur legacy secara bertahap, ganti teardown `destroy$` dengan `takeUntilDestroyed(this.destroyRef)` lebih dulu, lalu konversi stream tampilan menjadi `toSignal()` agar komponen siap berjalan Zoneless tanpa merusak service RxJS yang ada.

## Praktik

Pada bagian praktik ini, kita membedah proyek lab nyata di dalam folder `kode/` yang menggunakan konfigurasi ter-pin: `@angular/core` `22.3.3`, `rxjs` `7.8.2`, `@angular/cli` dan `@angular/build` `22.3.1`, `typescript` `6.0.3` (`strict: true` dan `strictTemplates: true`), serta `vitest` `5.1.2`.

Struktur inti yang akan kita telusuri:

- `kode/src/main.ts` — titik masuk bootstrap aplikasi Standalone Angular 22.
- `kode/src/app/app.config.ts` — konfigurasi global aplikasi termasuk `provideZonelessChangeDetection()`.
- `kode/src/app/cif-search.service.ts` — service simulasi pencarian CIF dengan latensi asimetris (`SLOW` = 80 ms vs lainnya = 10 ms) dan mutasi transfer dengan latensi 40 ms.
- `kode/src/app/app.component.ts` — komponen utama yang menggabungkan `switchMap`, `exhaustMap`, `toSignal()`, `takeUntilDestroyed()`, dan `signal`.
- `kode/src/app/app.component.spec.ts` — pengujian Vitest 5 yang membuktikan pembatalan request usang dan pengabaian klik ganda secara otomatis.

### Langkah 1 · Bootstrap aplikasi dalam mode Zoneless

Buka berkas `main.ts` dan `app.config.ts`. Tidak ada lagi `AppModule` atau `platformBrowserDynamic().bootstrapModule(...)`. Seluruh konfigurasi aplikasi dikumpulkan sebagai array `providers` pada objek `ApplicationConfig` dan mengaktifkan Zoneless secara eksplisit sejak baris pertama.

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
```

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

Perhatikan penggunaan `type ApplicationConfig` (type-only import) yang selaras dengan TypeScript 6 modern dan `isolatedModules: true`. Dengan `provideZonelessChangeDetection()`, setiap perubahan UI pada proyek ini murni digerakkan oleh reaktivitas Signals dan event DOM tanpa bergantung pada `Zone.js`.

### Langkah 2 · Memodelkan latensi tidak seragam di `CifSearchService`

Untuk mereproduksi bug race condition di dunia nyata secara deterministik di dalam unit test lokal tanpa server eksternal, `CifSearchService` memberikan latensi 80 ms ketika menerima query `'SLOW'` dan 10 ms untuk query lainnya. Metode `submitTransfer()` mensimulasikan request mutasi in-flight selama 40 ms sambil membawa parameter `idempotencyKey`.

```ts
// File: src/app/cif-search.service.ts
import { Injectable } from '@angular/core';
import { type Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class CifSearchService {
  searchCif(query: string): Observable<string[]> {
    const q = query.trim().toUpperCase();
    const results = q ? [`${q}-NASABAH`] : [];
    const latency = q === 'SLOW' ? 80 : 10;
    return of(results).pipe(delay(latency));
  }

  submitTransfer(idempotencyKey: string): Observable<string> {
    return of(`TRX-${idempotencyKey}`).pipe(delay(40));
  }
}
```

Karena `of(...).pipe(delay(...))` adalah cold observable yang memiliki timer internal, ketika subscriber membatalkannya sebelum `delay` selesai (seperti yang dilakukan `switchMap`), timer tersebut langsung dibersihkan dan emisi tidak pernah terkirim. Ini meniru perilaku pembatalan `HttpClient` saat request jaringan di-abort di browser.

### Langkah 3 · Merangkai `switchMap`, `exhaustMap`, `toSignal()`, dan `takeUntilDestroyed()`

Di dalam `AppComponent`, kita memakai dua `Subject` terpisah agar kontrak konkurensi pencarian dan mutasi tidak pernah tercampur:

- `query$` diproses dengan `switchMap` lalu langsung diubah menjadi read-only Signal `searchResults` via `toSignal()` dengan nilai awal array kosong (`[] as string[]`). Tidak ada panggilan `.subscribe()` manual yang perlu kita bersihkan sendiri untuk pencarian.
- `submit$` diproses dengan `exhaustMap` lalu ditutup dengan `takeUntilDestroyed(this.destroyRef)` sebelum memperbarui Signal `submittedIds` secara immutable (`[...list, trxId]`).

```ts
// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Subject, exhaustMap, switchMap } from 'rxjs';
import { CifSearchService } from './cif-search.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Pencarian CIF &amp; Submit Anti-Double-Submit</h1>
      <p data-testid="search-results">Hasil: {{ searchResults().join(', ') || 'Kosong' }}</p>
      <p data-testid="submit-count">Total submit sukses: {{ submittedIds().length }}</p>
      <button type="button" (click)="triggerSubmit('IDEM-01')">Kirim Transfer</button>
    </main>
  `,
})
export class AppComponent {
  private readonly service = inject(CifSearchService);
  private readonly destroyRef = inject(DestroyRef);

  readonly query$ = new Subject<string>();
  readonly submit$ = new Subject<string>();
  readonly submittedIds = signal<string[]>([]);

  readonly searchResults = toSignal(
    this.query$.pipe(switchMap((q) => this.service.searchCif(q))),
    { initialValue: [] as string[] }
  );

  constructor() {
    this.submit$
      .pipe(
        exhaustMap((key) => this.service.submitTransfer(key)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((trxId) => {
        this.submittedIds.update((list) => [...list, trxId]);
      });
  }

  onSearch(query: string): void {
    this.query$.next(query);
  }

  triggerSubmit(idempotencyKey: string): void {
    this.submit$.next(idempotencyKey);
  }
}
```

Perhatikan beberapa detail penting pada berkas ini. Pertama, komponen memakai `ChangeDetectionStrategy.OnPush` yang selaras penuh dengan strategi Zoneless. Kedua, dependensi diperoleh melalui `inject()` modern alih-alih parameter constructor. Ketiga, tidak ada `ngOnDestroy()` maupun properti `Subscription` manual karena `toSignal()` dan `takeUntilDestroyed(this.destroyRef)` sama-sama menjamin pembersihan saat komponen dihancurkan.

### Langkah 4 · Membuktikan perilaku konkurensi dengan Vitest 5

Sekarang kita periksa pengujian otomatis pada `app.component.spec.ts`. Pengujian dijalankan menggunakan builder resmi `@angular/build:unit-test` yang memanfaatkan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 dan `jsdom`.

```ts
// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 07 — switchMap CIF Search & exhaustMap Anti-Double-Submit', () => {
  it('membatalkan query lama dengan switchMap dan mengabaikan klik ganda dengan exhaustMap', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    const cmp = fixture.componentInstance;

    cmp.onSearch('SLOW');
    cmp.onSearch('FAST');
    await new Promise((r) => setTimeout(r, 120));
    await fixture.whenStable();

    expect(cmp.searchResults()).toEqual(['FAST-NASABAH']);

    cmp.triggerSubmit('K1');
    cmp.triggerSubmit('K2');
    await new Promise((r) => setTimeout(r, 80));
    await fixture.whenStable();

    expect(cmp.submittedIds()).toEqual(['TRX-K1']);
  });
});
```

Lihat cara pengujian menunggu `120 ms` (melebihi latensi `SLOW` sebesar `80 ms`) dan tetap menegaskan `expect(cmp.searchResults()).toEqual(['FAST-NASABAH'])`. Seandainya `switchMap` diganti `mergeMap` atau `concatMap`, respons `'SLOW-NASABAH'` yang datang belakangan akan menimpa `'FAST-NASABAH'` dan pengujian langsung gagal. Demikian pula untuk transfer: dua pemicu `'K1'` dan `'K2'` dikirim seketika, tetapi setelah menunggu `80 ms` (melebihi durasi `40 ms`), array `submittedIds()` tetap hanya berisi `['TRX-K1']` karena `'K2'` diabaikan saat `'K1'` masih in-flight.

### Menjalankan dan menguji

Pastikan lingkungan lokal Anda memiliki Node.js `>= 26` dan pnpm `>= 10`. Buka PowerShell di folder modul `kode/`, lalu jalankan instalasi dependensi, unit test, serta skrip verifikasi menyeluruh `uji.ps1`:

```powershell
cd 03-angular/bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` tidak hanya menguji proyek Angular di `kode/` (`ng build`, `tsc --noEmit`, dan `ng test --no-watch --no-progress`), tetapi juga memverifikasi keempat solusi `solusi/latihan-1..4`, memeriksa keberadaan header `File:` pada setiap berkas kode, memastikan tidak ada UTF-8 BOM maupun byte NUL, memeriksa `pnpm-lock.yaml`, serta memastikan operator inti terpasang di `app.component.ts`. Keluaran yang diharapkan kurang lebih seperti berikut:

```text
=== Menguji Modul 07 Angular 22 · RxJS Flattening & Signals Interop ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] switchMap, exhaustMap, takeUntilDestroyed & toSignal terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 07 Angular).
```

Bila pengujian gagal pada langkah pertama karena versi Node.js atau pnpm terlalu lama, perbarui runtime Anda terlebih dahulu sebelum menjalankan `pnpm install --frozen-lockfile`. Anda juga dapat menambahkan perintah `pnpm run build` dan `pnpm run typecheck` secara terpisah ketika ingin memeriksa error kompilasi template (`strictTemplates: true`) tanpa menjalankan seluruh rangkaian `uji.ps1`.

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Wajibkan `exhaustMap` untuk seluruh aksi mutasi finansial (`approve`, `transfer`, `blockAccount`, `reverseJournal`) serta sertakan header `Idempotency-Key` unik per niat transaksi (`BR-03`). Operator frontend mencegah spam klik ganda selama request in-flight, sementara verifikasi `Idempotency-Key` di server menjadi jaminan kebenaran ketika koneksi jaringan putus lalu di-retry oleh pengguna atau reverse proxy.

Selain aturan inti tersebut, terapkan konvensi berikut di seluruh codebase Angular 22 FinCore Portal:

1. **Pisahkan kontrak stream berdasarkan sifat operasinya.** Jangan menggabungkan stream pencarian (`switchMap`) dan stream mutasi (`exhaustMap`) ke dalam satu event bus umum. Berikan nama stream yang jelas dengan akhiran `$` (misalnya `query$`, `submit$`, `journalQueue$`) agar pembaca PR langsung mengenali batas antara nilai Signal dan stream RxJS.
2. **Lindungi pencarian PII (`BR-04`) dengan filter dan debounce.** Selalu susun `debounceTime(300)`, `distinctUntilChanged()`, dan batas panjang minimum input sebelum memanggil `switchMap` pada endpoint nasabah di `api.fincore.test`. Setiap request pencarian ke data sensitif umumnya tercatat di audit trail PII; memotong permintaan mentah per ketikan menurunkan kebisingan log sekaligus meringankan beban database core banking.
3. **Tangani `catchError` di dalam inner observable.** Error yang lepas hingga outer observable akan mengakhiri stream secara permanen (terminated). Letakkan `catchError` di dalam fungsi yang di-pass ke `switchMap`, `exhaustMap`, atau `concatMap`, lalu kembalikan objek hasil terketik (discriminated union) agar tombol submit dan kotak pencarian tetap bisa digunakan setelah gangguan jaringan sementara.
4. **Hitung format tampilan di `computed()`, bukan di operator `map()` berulang.** Simpan nominal uang sebagai integer Rupiah murni (`amountIdr: number`, tanpa floating-point) dan ubah ke string tampilan hanya di lapisan presentasi memakai `computed()` dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`. Dengan demikian, komponen lain dapat menjumlahkan saldo secara presisi sebelum memformatnya.
5. **Kombinasikan `exhaustMap` dengan state aksesibilitas tombol dan aturan maker-checker (`BR-01`).** Saat transfer atau persetujuan sedang in-flight, tampilkan status pending yang jelas bagi pengguna maupun screen reader (`aria-busy="true"` atau teks status `"Memproses..."`) sambil tetap menjaga aturan otorisasi ganda sehingga maker tidak pernah bisa menyetujui transaksi buatannya sendiri.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan `mergeMap` untuk tombol submit transfer atau `switchMap` untuk tombol hapus/bayar. `mergeMap` membiarkan klik ganda mengirim transfer dua kali secara paralel, sedangkan `switchMap` hanya membatalkan koneksi di sisi browser padahal server mungkin sudah terlanjur memproses dan mendebit pembayaran! Untuk setiap mutasi yang tidak boleh dieksekusi ganda atau dibatalkan sembarangan di tengah jalan, selalu gunakan `exhaustMap`.

Berikut empat anti-pattern paling sering ditemui saat code review dan cara memperbaikinya:

### 1. Memakai `mergeMap` atau `switchMap` pada aksi submit transfer (`BR-03`)

Kode salah berikut menerima dua klik cepat pada tombol kirim dan membiarkan keduanya mencapai backend secara bersamaan:

```ts
// SALAH: klik ganda menghasilkan dua transfer paralel ke backend
this.submit$
  .pipe(
    mergeMap((payload) => this.http.post('https://api.fincore.test/transfers', payload)),
    takeUntilDestroyed(this.destroyRef)
  )
  .subscribe();
```

**Akibatnya:** Pada jaringan kantor cabang yang lambat, operator yang panik menekan tombol dua kali akan memicu dua mutasi terpisah. Bahkan jika dipakai `switchMap`, request pertama di-abort di client setelah server sempat mencatat debit, sehingga UI menampilkan hasil berbeda dari saldo asli buku besar.

```ts
// BENAR: klik kedua diabaikan selama request pertama masih in-flight
this.submit$
  .pipe(
    exhaustMap((req) =>
      this.http.post('https://api.fincore.test/transfers', req.body, {
        headers: { 'Idempotency-Key': req.idempotencyKey },
      })
    ),
    takeUntilDestroyed(this.destroyRef)
  )
  .subscribe((res) => this.lastReceipt.set(res));
```

### 2. Menempatkan `catchError` di luar operator flattening

Banyak developer membiasakan diri menaruh satu `catchError` di baris paling bawah `.pipe(...)` agar terlihat rapi:

```ts
// SALAH: satu error HTTP 500 mematikan submit$ selamanya
this.submit$
  .pipe(
    exhaustMap((key) => this.service.submitTransfer(key)),
    catchError(() => EMPTY),
    takeUntilDestroyed(this.destroyRef)
  )
  .subscribe((trxId) => this.submittedIds.update((list) => [...list, trxId]));
```

**Akibatnya:** Begitu server mengembalikan error `503 Service Unavailable` sekali saja, outer stream `this.submit$` langsung `complete` oleh `EMPTY`. Setelah itu, tombol `"Kirim Transfer"` menjadi mati total sampai operator memuat ulang seluruh halaman browser.

```ts
// BENAR: catchError diletakkan di inner observable agar outer stream tetap hidup
type SubmitOutcome = { ok: true; trxId: string } | { ok: false; message: string };

this.submit$
  .pipe(
    exhaustMap((key) =>
      this.service.submitTransfer(key).pipe(
        map((trxId): SubmitOutcome => ({ ok: true, trxId })),
        catchError((): Observable<SubmitOutcome> =>
          of({ ok: false, message: 'Gagal mengirim transfer. Silakan coba lagi.' })
        )
      )
    ),
    takeUntilDestroyed(this.destroyRef)
  )
  .subscribe((outcome) => {
    if (outcome.ok) {
      this.submittedIds.update((list) => [...list, outcome.trxId]);
    } else {
      this.errorMessage.set(outcome.message);
    }
  });
```

### 3. Nested `.subscribe()` tanpa pembatalan otomatis

Menumpuk `.subscribe()` di dalam `.subscribe()` mengembalikan seluruh masalah callback hell sekaligus menghilangkan jaminan pembatalan operator flattening:

```ts
// SALAH: inner subscription tidak dibatalkan saat query baru masuk maupun saat destroy
this.query$.subscribe((q) => {
  this.service.searchCif(q).subscribe((rows) => {
    this.results.set(rows);
  });
});
```

**Akibatnya:** Terjadi race condition persis seperti skenario `"SLOW"` vs `"FAST"`, ditambah kebocoran memori karena `this.query$` tidak pernah di-unsubscribe ketika komponen dihancurkan saat berpindah rute.

```ts
// BENAR: ratakan dengan switchMap dan serahkan lifecycle ke toSignal()
readonly results = toSignal(
  this.query$.pipe(switchMap((q) => this.service.searchCif(q))),
  { initialValue: [] as string[] }
);
```

### 4. Memanggil `takeUntilDestroyed()` atau `toSignal()` di luar injection context

Fungsi interop RxJS Angular membutuhkan akses ke injector aktif bila dipanggil tanpa argumen:

```ts
// SALAH: melempar error runtime NG0203 saat tombol diklik
onInitStream(): void {
  this.submit$
    .pipe(
      exhaustMap((key) => this.service.submitTransfer(key)),
      takeUntilDestroyed()
    )
    .subscribe();
}
```

**Akibatnya:** Aplikasi lolos kompilasi TypeScript tanpa peringatan, tetapi langsung crash di production dengan error `NG0203: takeUntilDestroyed() can only be used within an injection context` ketika pengguna menekan tombol yang memanggil `onInitStream()`.

```ts
// BENAR: simpan DestroyRef sebagai field class lalu oper secara eksplisit
private readonly destroyRef = inject(DestroyRef);

onInitStream(): void {
  this.submit$
    .pipe(
      exhaustMap((key) => this.service.submitTransfer(key)),
      takeUntilDestroyed(this.destroyRef)
    )
    .subscribe();
}
```

## Di dunia nyata

Bayangkan suasana akhir bulan di portal operasional internal seperti `portal.fincore.test`. Ratusan petugas customer service, teller cabang, dan supervisor checker bekerja serentak memproses pencairan tagihan, pencarian profil nasabah, serta otorisasi pemindahbukuan bernilai besar. Pada jam puncak tersebut, latensi gateway API tidak pernah rata: sebagian besar permintaan selesai di bawah 120 ms, namun lonjakan tertentu bisa melambat hingga lebih dari dua detik di beberapa cabang daerah.

Pada meja customer service, operator mengetik nomor CIF atau nama nasabah dengan cepat sambil menerima panggilan telepon. Tanpa kombinasi `debounceTime`, `distinctUntilChanged`, dan `switchMap`, hasil pencarian dari tiga ketikan sebelumnya bisa muncul terlambat lalu menimpa profil nasabah aktif di layar. Selain berpotensi memicu kesalahan operasional, panggilan pencarian berlebih juga membanjiri tabel audit trail PII (`BR-04`) sehingga menyulitkan tim keamanan melacak akses sah terhadap data sensitif nasabah.

Sementara itu, pada layar persetujuan maker-checker (`BR-01`), supervisor menekan tombol `"Setujui"` untuk transaksi senilai `Rp150.000.000` (disimpan sebagai integer `150_000_000` dan ditampilkan lewat `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`). Ketika indikator spinner baru muncul sepersekian detik terlambat, refleks manusia sering menekan tombol tersebut dua atau tiga kali. Di sinilah `exhaustMap` menjaga ketenangan: seluruh klik tambahan selama permintaan pertama masih in-flight diabaikan secara halus, sementara `Idempotency-Key` yang dihasilkan per niat transaksi menjamin backend hanya mencatat satu eksekusi walau jaringan tiba-tiba mengalami retry otomatis.

Terakhir, saat tim rekonsiliasi mengeksekusi penutupan harian yang melibatkan antrean puluhan penyesuaian jurnal berurutan, `concatMap` memastikan jurnal pertama tuntas sebelum jurnal kedua dimulai. Pola ini membuktikan bahwa pemilihan operator RxJS bukan soal hafalan sintaks belaka, melainkan keputusan arsitektur langsung yang melindungi integritas uang, kejelasan audit, dan keandalan UX operasional.

## Latihan

Seluruh latihan berikut terhubung langsung dengan paket pengujian mandiri di dalam subfolder [`solusi/`](solusi/). Setiap solusi memiliki `package.json`, `pnpm-lock.yaml`, `src/`, dan `test/` sendiri yang dapat dijalankan dengan `pnpm test`.

1. **`[Dasar]` Latihan 1 — Pencarian CIF dengan `switchMap` (`solusi/latihan-1/`):**
   Implementasikan fungsi generik `searchWithSwitchMap<T>(query$: Observable<string>, fetchFn: (q: string) => Observable<T>): Observable<T>` pada `src/switch-search.ts`. Gunakan operator `switchMap` agar ketika query `'LAMA'` (latensi 60 ms) langsung diikuti query `'BARU'` (latensi 5 ms), hasil yang keluar ke subscriber hanya `'BARU'`. Jalankan pengujian pada `test/switch-search.test.ts` untuk memverifikasi perilaku pembatalan tersebut.
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di dalam `solusi/latihan-1/` lulus 100%, fungsi tidak menggunakan `.subscribe()` manual di dalamnya, dan array hasil pengujian tepat bernilai `['BARU']`.

2. **`[Menengah]` Latihan 2 — Proteksi Double Submit dengan `exhaustMap` (`solusi/latihan-2/`):**
   Buat fungsi generik `submitWithExhaustMap<T>(click$: Observable<string>, postFn: (idempotencyKey: string) => Observable<T>): Observable<T>` pada `src/exhaust-submit.ts` yang mematuhi kontrak anti-double-submit `BR-03`. Saat pemicu `'FIRST'` dan `'SECOND'` dikirim berurutan selagi request pertama masih berjalan selama 40 ms, pemicu `'SECOND'` wajib diabaikan. Uji dengan `test/exhaust-submit.test.ts`.
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di dalam `solusi/latihan-2/` lulus 100%, pemicu kedua tidak dieksekusi selama inner pertama in-flight, dan hasil pengujian tepat bernilai `['FIRST']`.

3. **`[Menengah]` Latihan 3 — Antrean Jurnal Berurutan dengan `concatMap` (`solusi/latihan-3/`):**
   Tulis fungsi generik `queueWithConcatMap<T>(jobs$: Observable<string>, runFn: (id: string) => Observable<T>): Observable<T>` pada `src/concat-queue.ts` untuk memproses antrean jurnal secara berurutan (FIFO). Buktikan bahwa meskipun job pertama `'J1'` memerlukan 35 ms dan job kedua `'J2'` hanya 5 ms, urutan keluaran tetap `['J1', 'J2']` sebagaimana diverifikasi oleh `test/concat-queue.test.ts`.
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di dalam `solusi/latihan-3/` lulus 100%, kedua job tidak berjalan tumpang tindih, dan hasil pengujian tepat bernilai `['J1', 'J2']`.

4. **`[Tantangan]` Latihan 4 — Audit Subscription Aman Memori (`solusi/latihan-4/`):**
   Implementasikan fungsi `auditMemorySafeSubscription(source: string): boolean` pada `src/subscription-audit.ts` yang bertindak sebagai pemeriksa statis sederhana untuk meninjau potongan source code komponen. Fungsi harus mengembalikan `true` apabila tidak mengandung `.subscribe(`, atau bila mengandung `.subscribe(` sekaligus mencantumkan `takeUntilDestroyed` maupun `unsubscribe`; sebaliknya mengembalikan `false`. Verifikasi dengan `test/subscription-audit.test.ts`. Sebagai pengayaan mandiri, pikirkan keterbatasan analisis string biasa (seperti komentar kode atau `.subscribe()` di baris berbeda) dan mengapa aturan ESLint berbasis AST lebih kuat di CI production.
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di dalam `solusi/latihan-4/` lulus 100%, skenario `'stream$.subscribe(() => {});'` mengembalikan `false`, skenario dengan `takeUntilDestroyed()` mengembalikan `true`, dan seluruh skrip `pwsh -NoProfile -File .\uji.ps1` di `kode/` melaporkan `SEMUA LULUS (7/7 pemeriksaan Modul 07 Angular).`.

## Ringkasan

- Gunakan **Signals** untuk state sinkron dan derived state (`computed()`, termasuk format Rupiah via `Intl.NumberFormat('id-ID', ...)`), serta **RxJS** untuk orkestrasi waktu, pembatalan, antrean, dan konkurensi event asynchronous.
- `Observable` berbeda dari `Promise` karena mampu memancarkan banyak nilai, bersifat lazy pada cold observable (`HttpClient`), dan memiliki kontrak pembatalan bawaan lewat teardown/`unsubscribe()`.
- Pemilihan operator flattening menentukan kebenaran data: **`switchMap`** untuk pencarian CIF real-time (membatalkan request lama), **`exhaustMap`** untuk mutasi finansial `BR-03` (mengabaikan klik ganda in-flight bersama `Idempotency-Key`), **`concatMap`** untuk antrean berurutan ketat, dan **`mergeMap`** hanya untuk kerja paralel independen.
- Selalu letakkan `catchError` **di dalam** inner observable agar satu respons error HTTP tidak mematikan stream luar secara permanen.
- Tutup seluruh subscription panas secara otomatis menggunakan `takeUntilDestroyed(this.destroyRef)`, `toSignal()`, atau `AsyncPipe` sehingga tidak ada memory leak maupun pemanggilan di luar injection context (`NG0203`).
- `toSignal()` dan `toObservable()` menjadi jembatan resmi antara stream RxJS dan komponen Angular 22 Standalone Zoneless tanpa memerlukan `Zone.js` maupun boilerplate `ngOnDestroy()`.
- Pengujian Vitest 5 pada komponen Zoneless memudahkan pembuktian deterministik atas pembatalan `switchMap` dan penolakan double submit `exhaustMap`.

## Referensi resmi

- [Angular Docs: RxJS Interop (`toSignal`, `toObservable`, `takeUntilDestroyed`)](https://angular.dev/ecosystem/rxjs-interop)
- [RxJS Docs: `exhaustMap` Operator](https://rxjs.dev/api/operators/exhaustMap)
- [RxJS Docs: `switchMap` Operator](https://rxjs.dev/api/operators/switchMap)
- [Vitest Docs: Guide & Assertions](https://vitest.dev/guide/)
- [MDN Web Docs: Event Loop & Microtasks](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model)
- [TypeScript Docs: Strict Type Checking](https://www.typescriptlang.org/tsconfig/#strict)

## Checkpoint capstone

- [x] Pencarian CIF bebas race condition (`switchMap`) dan submit transfer anti-double-submit (`exhaustMap` + `Idempotency-Key`, `BR-03`) diterapkan pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).
- [ ] Seluruh stream pencarian CIF di portal telah dilindungi `debounceTime`, `distinctUntilChanged`, filter panjang minimum, dan `catchError` di dalam inner observable agar audit trail PII (`BR-04`) tetap bersih dan stream tidak mati saat API timeout.
- [ ] Semua komponen pada Milestone M1 bebas dari pola legacy `destroy$ = new Subject<void>()` dan seluruh `.subscribe()` eksplisit telah memakai `takeUntilDestroyed(this.destroyRef)`.

---

**Navigasi:** [← Modul 06: Forms & Validasi Kompleks](../06-forms-dan-validasi-kompleks/README.md) · [Bagian I: Fondasi Framework](../README.md) · [Silabus](../../../SILABUS.md)
