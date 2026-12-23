# Modul 27 · RxJS & Reactive Architecture Mendalam untuk Finansial

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±5 jam
> **Prasyarat:** Menguasai Angular Signals, `toSignal`, serta dasar Observable & flattening operators dari Modul 03, 07, dan 11.

Modul ini membedah perancangan arsitektur reaktif tingkat lanjut untuk aliran data finansial real-time di FinCore Portal—mulai dari ticker kurs valas, akumulasi order book yang deterministik, hingga eksekusi konversi nominal Rupiah yang bebas race condition. Anda akan mengombinasikan operator `scan`, `withLatestFrom`, `combineLatest`, dan `shareReplay({ bufferSize: 1, refCount: true })` guna mencegah memory leak serta glitch, mengendalikan [Backpressure](../../../05-lampiran/glosarium.md#backpressure) pada burst harga pasar, dan menetapkan batas tanggung jawab tegas antara RxJS dan Angular [Signal](../../../05-lampiran/glosarium.md#signal) pada arsitektur [Zoneless](../../../05-lampiran/glosarium.md#zoneless).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Membedakan** semantik [Cold observable](../../../05-lampiran/glosarium.md#cold-observable) dan [Hot observable](../../../05-lampiran/glosarium.md#hot-observable), serta merancang multicasting aman memakai `shareReplay({ bufferSize: 1, refCount: true })` agar koneksi upstream otomatis tertutup saat seluruh subscriber berhenti berlangganan.
2. **Merancang** akumulasi state order book yang murni dan deterministik menggunakan operator `scan` berbasis [Immutability](../../../05-lampiran/glosarium.md#immutability) tanpa mutasi objek akumulator eksternal.
3. **Menjelaskan** perbedaan pemicu emisi antara `withLatestFrom` dan `combineLatest`, lalu menerapkan penguncian snapshot kurs saat aksi submit transaksi guna mencegah [Race condition](../../../05-lampiran/glosarium.md#race-condition) maupun double-submission finansial.
4. **Mengonfigurasi** strategi pengendalian [Backpressure](../../../05-lampiran/glosarium.md#backpressure) (`auditTime`, `throttleTime`, `bufferTime`, `sampleTime`) pada burst tick harga pasar sehingga budget frame UI [Zoneless](../../../05-lampiran/glosarium.md#zoneless) tetap terjaga.
5. **Membuat** pemisahan arsitektur yang bersih antara RxJS (orkestrasi event asinkron, jendela waktu, pembatalan) dan Angular [Signal](../../../05-lampiran/glosarium.md#signal) (`toSignal`, `computed` untuk [Derived state](../../../05-lampiran/glosarium.md#derived-state) sinkron di template).
6. **Menguji** alur akumulasi order book, penguncian kurs, dan pelepasan langganan (teardown) di [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 dengan `TestBed` Zoneless.

---

## Konsep

### Masalah yang diselesaikan

Aplikasi web operasional perbankan memiliki profil beban yang sangat berbeda dari portal CRUD biasa. Pada meja treasury FinCore (`treasury.fincore.test`), satu layar monitoring dapat menampilkan puluhan pasangan mata uang sekaligus, menerima puluhan hingga ratusan pembaruan harga bid/ask per detik melalui [WebSocket](../../../05-lampiran/glosarium.md#websocket) atau [SSE](../../../05-lampiran/glosarium.md#sse), menghitung spread secara langsung, mengakumulasi volume order book, dan membiarkan operator mengeksekusi transaksi konversi valas bernilai besar kapan saja.

Tanpa disiplin arsitektur reaktif yang ketat, ada empat kegagalan klasik yang nyaris pasti muncul di production. Pertama, **duplikasi koneksi dan zombie subscription**: setiap widget grafik, panel spread, dan form transaksi membuka koneksi upstream sendiri-sendiri, atau lebih buruk, menahan koneksi tetap hidup selamanya setelah pengguna menutup tab fitur karena konfigurasi multicasting yang keliru. Kedua, **pembacaan snapshot kurs basi atau eksekusi ulang tak disengaja**: menggabungkan aliran klik tombol submit dengan aliran kurs memakai operator yang salah dapat membuat satu klik submit tereksekusi berulang kali setiap kali tick harga baru masuk. Ketiga, **lonjakan CPU dan UI freeze**: setiap pesan tick yang langsung memicu pembaruan DOM tanpa pengendalian backpressure akan menggerus budget 16,6 ms per frame dan memperburuk metrik INP. Keempat, **pencampuran peran state sinkron dan event asinkron**: memaksa perhitungan tampilan sederhana ke dalam rangkaian pipa Observable bertingkat menyebabkan boilerplate `async` pipe berlebihan, sementara memaksa orkestrasi pembatalan waktu ke dalam `effect()` memicu siklus tak terkendali serta bug sinkronisasi.

Karena itulah modul ini memulai dari prinsip **kenapa sebelum bagaimana**: sebelum menempelkan operator RxJS ke komponen Angular 22, kita perlu melihat bagaimana data mengalir, siapa pemilik siklus hidup koneksi, kapan emisi boleh memicu efek samping transaksi, dan di titik mana aliran push-based RxJS harus diserahkan ke graf push-pull Angular Signals.

### Hot vs Cold Observable dan arsitektur multicasting aman

Sebelum memilih operator pembagi stream, Anda perlu memahami dua kategori sumber di RxJS. Sebuah [Cold observable](../../../05-lampiran/glosarium.md#cold-observable) bersifat unicast dan malas (lazy): setiap kali ada pemanggil `.subscribe()`, fungsi produser di dalam `new Observable(...)` dijalankan ulang dari awal. Contoh paling umum adalah `HttpClient.get(...)`—bila tiga komponen memanggil `.subscribe()` pada Observable HTTP yang sama tanpa multicasting, browser mengirim tiga request jaringan terpisah. Sebaliknya, sebuah [Hot observable](../../../05-lampiran/glosarium.md#hot-observable) memancarkan data secara independen dari jumlah subscriber—misalnya `Subject`, event DOM, atau koneksi WebSocket tunggal—dan membagikan emisi yang sama ke seluruh pendengar aktif.

Masalah di aplikasi finansial muncul ketika sebuah Cold observable yang mahal (seperti koneksi WebSocket kurs valas `wss://ws.fincore.test/fx-rates`) harus di-broadcast ke banyak komponen sekaligus **dan** komponen yang terlambat masuk (late subscriber) langsung membutuhkan kurs terakhir agar UI tidak kosong. Di sinilah developer sering langsung menulis `shareReplay(1)` tanpa memahami perilakunya di balik layar.

Secara internal, `shareReplay(config)` menggunakan `ReplaySubject` untuk menyimpan `bufferSize` emisi terakhir dan meneruskannya ke subscriber baru. Namun, pada bentuk pintasan `shareReplay(1)`, nilai default `refCount` adalah **`false`**. Artinya, begitu subscriber pertama terhubung, `shareReplay(1)` berlangganan ke sumber upstream dan **tidak pernah me-unsubscribe sumber upstream tersebut** meskipun seluruh komponen pemakai telah dihancurkan (`DestroyRef` / `OnDestroy`). Pada aplikasi SPA yang dipakai teller dan analis treasury selama delapan jam kerja penuh, setiap perpindahan rute yang membawa parameter pasangan mata uang berbeda (`USD/IDR`, `EUR/IDR`, `JPY/IDR`, `SGD/IDR`) akan meninggalkan koneksi WebSocket yatim (zombie subscription) yang terus menelan bandwidth dan memori browser.

Sebaliknya, bentuk eksplisit `shareReplay({ bufferSize: 1, refCount: true })` menambahkan penghitung referensi (reference counter) yang ketat:

- Ketika jumlah subscriber naik dari `0` ke `1`, operator ini membuka koneksi ke sumber upstream tepat satu kali.
- Ketika subscriber ke-2, ke-3, dan seterusnya masuk, mereka tidak membuka koneksi baru; mereka langsung menerima satu nilai terakhir dari buffer replay lalu berbagi emisi berikutnya secara multicast.
- Ketika jumlah subscriber turun dari `2` ke `1`, koneksi upstream tetap bertahan hidup karena masih ada pendengar aktif.
- Ketika jumlah subscriber turun dari `1` ke `0`, operator ini **seketika memutus langganan upstream** (menjalankan fungsi teardown `return () => ...`) dan membersihkan buffer internalnya sehingga nilai kurs basi dari sesi lama tidak pernah ditampilkan ulang saat fitur dibuka kembali nanti.

```mermaid
flowchart TD
    S0["Subscriber count: 0 (Idle, upstream tertutup)"] -->|"Subscriber A subscribe()"| S1["Subscriber count: 1 (Upstream connect sekali)"]
    S1 -->|"Emit kurs USD/IDR"| B1["Buffer replay = 1 nilai terbaru"]
    B1 -->|"Subscriber B subscribe()"| S2["Subscriber count: 2 (Terima replay + live)"]
    S2 -->|"Subscriber A unsubscribe()"| S1B["Subscriber count: 1 (Upstream tetap aktif)"]
    S1B -->|"Subscriber B unsubscribe()"| S0R["Subscriber count: 0 (Teardown dipanggil, buffer bersih)"]
```

Pola `refCount: true` juga penting dipasangkan dengan strategi pemulihan ketika koneksi jaringan terputus di tengah jam perdagangan. Jangan pernah membiarkan `shareReplay` membungkus koneksi WebSocket tanpa batas percobaan ulang atau jeda. Gunakan [Exponential backoff & Jitter](../../../05-lampiran/glosarium.md#exponential-backoff) di dalam operator `retry` (misalnya `delay` bertumbuh dari 1.000 ms hingga batas maksimal 30.000 ms dengan variasi acak) agar ribuan terminal cabang tidak membanjiri gateway secara serentak ([Thundering herd](../../../05-lampiran/glosarium.md#thundering-herd)) saat server pulih.

Ada satu nuansa halus pada `shareReplay({ bufferSize: 1, refCount: true })` yang wajib diketahui engineer senior: bagaimana bila sumber upstream sudah mengirim sinyal `complete` atau `error`? Pada versi RxJS 7+, `shareReplay` dengan `refCount: true` tidak menyimpan error lama untuk subscriber baru setelah reference count kembali ke nol—ia akan me-reset dan mencoba berlangganan ulang saat subscriber baru hadir. Jika Anda menginginkan kontrol lebih granular (misalnya mengatur `resetOnError: true`, `resetOnComplete: false`, dan `resetOnRefCountZero: true`), Anda dapat memanfaatkan operator primitif `share({ connector: () => new ReplaySubject(1), resetOnRefCountZero: true, resetOnError: true })` yang menjadi fondasi implementasi modern di RxJS 7.8.2.

### Akumulasi state deterministik dengan `scan` dan immutability

Order book, running balance sementara, statistik high/low intraday, dan jumlah tick yang diterima adalah contoh klasik state yang bergantung pada sejarah emisi sebelumnya. Operator RxJS yang paling mirip dengan `Array.prototype.reduce` untuk kebutuhan ini adalah `scan`, tetapi keduanya memiliki perbedaan kontrak yang fundamental:

- `reduce` menunggu sumber upstream memanggil `complete()` sebelum memancarkan satu nilai akhir saja. Untuk stream tak terbatas seperti ticker kurs valas atau antrean mutasi real-time, `reduce` tidak akan pernah memancarkan apa pun sampai koneksi ditutup.
- `scan` memancarkan nilai akumulator terbaru **pada setiap emisi** yang masuk dari upstream. Inilah yang membuat `scan` ideal sebagai mesin reduksi (state reducer) berbasis aliran data real-time.

Mengapa fungsi akumulator di dalam `scan` wajib murni dan menerapkan [Immutability](../../../05-lampiran/glosarium.md#immutability)? Karena seluruh mekanisme deteksi perubahan modern di Angular—mulai dari `OnPush`, Signal equality check (`Object.is`), hingga perbandingan [Referential equality](../../../05-lampiran/glosarium.md#referential-equality) pada `computed()` dan `distinctUntilChanged()`—mengandalkan perubahan referensi objek di memori untuk mengetahui bahwa state telah berubah dalam waktu `O(1)`. Apabila di dalam `scan` Anda memodifikasi properti `acc.tickCount++` lalu mengembalikan referensi `acc` yang sama, `toSignal()` maupun `computed()` dapat menganggap nilai baru identik dengan nilai sebelumnya sehingga template tidak pernah di-render ulang.

Selain itu, pengembalian objek baru dengan [Structural sharing](../../../05-lampiran/glosarium.md#structural-sharing) menjaga agar Anda tetap dapat menulis pengujian unit yang deterministik, menyimpan snapshot historis untuk audit tanpa khawatir nilainya berubah diam-diam di tempat lain, serta mendukung komparasi state sebelum-dan-sesudah.

Berikut contoh pola akumulator order book immutable di TypeScript 6:

```ts
// File: contoh-konsep-scan.ts
import { scan, type Observable } from 'rxjs';

export interface OrderDelta {
  readonly pair: string;
  readonly bidVolume: number;
  readonly askVolume: number;
}

export type OrderBookMap = Readonly<
  Record<string, { readonly bidVolume: number; readonly askVolume: number }>
>;

export function buildOrderBook$(deltas$: Observable<OrderDelta>): Observable<OrderBookMap> {
  return deltas$.pipe(
    scan<OrderDelta, OrderBookMap>((acc, delta) => {
      const prev = acc[delta.pair] ?? { bidVolume: 0, askVolume: 0 };
      return {
        ...acc,
        [delta.pair]: {
          bidVolume: prev.bidVolume + delta.bidVolume,
          askVolume: prev.askVolume + delta.askVolume,
        },
      };
    }, {})
  );
}
```

Perhatikan pula batas memori pada `scan`. Di FinCore, menyimpan hanya angka agregasi terkini per pasangan mata uang (`tickCount`, `latest`, total `bidVolume`, total `askVolume`) memiliki kompleksitas memori `O(k)` di mana `k` adalah jumlah pasangan mata uang (stabil dan kecil). Sebaliknya, jika Anda menyimpan seluruh riwayat tick dalam array `history: [...acc.history, tick]` tanpa pemangkasan, memori tab browser akan membengkak tanpa batas dalam hitungan jam. Jika kebutuhan produk memerlukan grafik sparkline atau jejak N tick terakhir, selalu terapkan bounded window seperti `history.slice(-(MAX_POINTS - 1))`.

### Mengunci snapshot lintas stream: `withLatestFrom` vs `combineLatest`

Dalam sistem transaksi finansial, kesalahan memilih operator penggabung (combination operator) jarang menghasilkan error TypeScript—tetapi dapat langsung menghasilkan bug bisnis yang mahal. Dua operator yang paling sering tertukar adalah `combineLatest` dan `withLatestFrom`.

Perbedaan mendasarnya terletak pada **siapa yang berhak memicu emisi keluar**:

| Aspek | `combineLatest([a$, b$])` | `a$.pipe(withLatestFrom(b$))` | `sample(notifier$)` | `forkJoin([a$, b$])` |
|---|---|---|---|---|
| **Pemicu emisi** | Salah satu dari `a$` atau `b$` berubah (setelah keduanya pernah emit sekali) | **Hanya** `a$` (sumber utama); perubahan `b$` hanya memperbarui cache internal | `notifier$` memicu emisi nilai terakhir dari sumber | Saat seluruh sumber memanggil `complete()` |
| **Perilaku sebelum semua emit** | Menunggu semua sumber emit minimal 1 kali | Mengabaikan emisi `a$` bila `b$` belum pernah emit minimal 1 kali | Tidak emit bila belum ada nilai baru | Menunggu semuanya selesai |
| **Cocok untuk di FinCore** | Menampilkan kalkulasi preview dinamis (`nominal` × `kurs` di layar) | Mengunci snapshot kurs tepat saat pengguna klik tombol submit konversi | Sampling harga penutupan per interval laporan | Mengambil beberapa referensi awal (profil, batas limit, saldo) sekali jalan |
| **Risiko bila salah pakai** | Satu klik submit memicu eksekusi order ulang tiap kali kurs bergerak | Preview tampilan tidak ikut berubah saat kurs bergerak | Melewatkan perubahan kurs ekstrem yang terjadi di antara dua interval | Menggantung selamanya jika dipasang ke stream WebSocket tak terbatas |

Bayangkan operator treasury mengetik nominal `100` USD lalu menekan tombol **Eksekusi Konversi**. Jika Anda menggunakan `combineLatest([submit$, rate$])`, maka 2 detik kemudian ketika kurs `USD/IDR` bergerak dari `16.075` menjadi `16.082`, `combineLatest` akan **memancarkan ulang pasangan `[100, 16082]`** dan memicu mutasi transfer kedua tanpa pernah disentuh operator! Sebaliknya, dengan `submit$.pipe(withLatestFrom(rate$))`, kurs `rate$` hanya berfungsi sebagai konteks pasif: ia terus diperbarui secara diam-diam di latar belakang, dan hanya "dikunci" tepat pada milidetik `submit$` memancarkan event klik.

Hal penting lainnya adalah perilaku awal `withLatestFrom`: bila operator menekan submit sebelum `rate$` pernah memancarkan satu pun kurs (misalnya koneksi WebSocket masih handshake), `withLatestFrom` tidak akan memancarkan apa pun. Di UI produksi, kombinasikan ini dengan indikator status koneksi atau nilai awal yang jelas (atau `startWith` hanya jika memang memiliki snapshot valid dari HTTP awal—jangan pernah mengunci kurs fiktif untuk eksekusi uang nyata!).

Diagram berikut memperlihatkan bagaimana `FxTickerService` di modul ini menyatukan `shareReplay`, `scan`, `withLatestFrom`, dan interop `toSignal` + `computed` dalam satu graf data searah:

```mermaid
flowchart LR
    A["tickSubject (Sumber Kurs Valas)"] --> B["rate$ shareReplay(bufferSize: 1, refCount: true)"]
    B --> C["orderBook$ scan (Akumulasi Tick & Latest)"]
    B --> E["withLatestFrom (Kunci Kurs Saat Klik)"]
    D["submitSubject (Aksi Konversi USD)"] --> E
    E --> G["conversionResult$ (Nominal IDR Terkunci)"]
    B --> F["latestRate via toSignal (Initial Value)"]
    F --> H["spreadIdr via computed (Ask - Bid)"]
```

Diagram di atas menyoroti alasan mengapa `rate$` wajib berada di belakang `shareReplay({ bufferSize: 1, refCount: true })`. Ada tiga konsumen sekaligus yang membaca `rate$`: `orderBook$`, `conversionResult$`, dan `latestRate` (`toSignal`). Tanpa `shareReplay`, jika `tickSubject` diganti dengan Cold observable WebSocket, ketiga cabang tersebut akan membuka tiga koneksi WebSocket terpisah dan berpotensi menerima urutan harga yang sedikit berbeda (**skew/glitch** antar-panel pada layar yang sama!).

### Mengendalikan backpressure pada burst harga pasar

Ketika terjadi rilis berita makroekonomi atau gejolak pasar valas, feed harga di meja treasury dapat melonjak dari 2 pesan per detik menjadi 200 pesan per detik. Jika setiap pesan langsung mendorong pembaruan Signal dan me-render ulang tabel berisi 50 baris pasangan mata uang, main thread browser akan tersedak oleh siklus layout dan paint berulang. Inilah inti masalah [Backpressure](../../../05-lampiran/glosarium.md#backpressure): laju kedatangan event dari produser melampaui kapasitas konsumen (main thread browser) untuk memproses dan menggambar frame secara nyaman.

Untuk menjaga interaksi pengguna tetap responsif (target INP `<= 200 ms`, frame budget `16,6 ms` pada monitor 60 Hz), RxJS menyediakan beberapa operator pengendali waktu dengan semantik berbeda. Memilih operator yang keliru dapat menghilangkan harga terbaru yang krusial atau justru tetap membebani UI:

| Operator | Mekanisme jendela waktu | Mengambil nilai leading atau trailing? | Risiko starvation? | Kasus ideal di FinCore |
|---|---|---|---|---|
| `throttleTime(ms)` | Emit nilai pertama, lalu abaikan nilai berikutnya selama `ms` | Default leading (opsi `{ trailing: true }` tersedia) | Tidak (selalu emit berkala) | Membatasi klik atau sinyal refresh manual agar tidak spamming |
| `auditTime(ms)` | Saat nilai masuk, mulai timer `ms`; saat timer selesai, emit nilai **paling akhir** | Trailing (selalu nilai mutakhir dalam jendela) | Tidak | Pembaruan tampilan ticker harga valas (`USD/IDR`) yang selalu wajib menampilkan harga terbaru |
| `sampleTime(ms)` | Timer tetap setiap `ms`; emit nilai terbaru bila ada yang masuk | Periodik berbasis detak tetap | Tidak | Pembaruan panel statistik ringkasan atau sparkline per 250 ms |
| `debounceTime(ms)` | Reset timer setiap event baru; emit hanya setelah sunyi selama `ms` | Trailing setelah jeda sunyi | **Ya** (bila feed tidak pernah berhenti) | Pencarian CIF nasabah (`switchMap`), filter teks—**bukan** ticker harga kontinu |
| `bufferTime(ms)` | Kumpulkan seluruh emisi selama `ms` ke dalam satu array | Batch penuh | Tidak | Mengakumulasi delta antrean mutasi sebelum di-commit satu kali ke `SignalStore` |

Perhatikan jebakan klasik `debounceTime` pada ticker harga: selama pasar aktif, tick baru terus datang setiap 20 ms sehingga timer `debounceTime(100)` akan selalu di-reset. Hasilnya, layar dealer akan **membeku** menampilkan harga lama dari 15 detik lalu sampai pasar sepi. Untuk ticker harga kontinu, `auditTime(100)` atau `bufferTime(100)` jauh lebih tepat karena keduanya menjamin layar selalu menerima pembaruan maksimal 10 kali per detik dengan data paling mutakhir.

Pada implementasi batching antrean mutasi, kombinasikan `bufferTime(100)` dengan `filter((batch) => batch.length > 0)` agar Anda tidak memicu siklus change detection kosong ketika tidak ada pesan baru masuk selama jendela 100 ms tersebut:

```ts
// File: contoh-konsep-backpressure.ts
import { auditTime, bufferTime, filter, map, type Observable } from 'rxjs';

export interface PriceTick {
  readonly pair: string;
  readonly bid: number;
  readonly ask: number;
  readonly timestampUtc: string;
}

// Untuk display kurs: pastikan selalu menampilkan harga terbaru maksimal tiap 100 ms
export function smoothPriceFeed$(raw$: Observable<PriceTick>): Observable<PriceTick> {
  return raw$.pipe(auditTime(100));
}

// Untuk mutasi log/order book: kumpulkan batch agar pembaruan Signal terjadi sekali per jendela
export function batchTicks$(raw$: Observable<PriceTick>): Observable<readonly PriceTick[]> {
  return raw$.pipe(
    bufferTime(100),
    filter((batch) => batch.length > 0),
    map((batch) => batch as readonly PriceTick[])
  );
}
```

### Batas arsitektur antara RxJS dan Angular Signals

Di Angular 22, kita tidak lagi dipaksa memilih "semuanya RxJS" atau "semuanya Signals". Kedua primitif ini dirancang saling melengkapi karena memiliki model komputasi yang berbeda:

- **Angular Signals (`signal`, `computed`, `linkedSignal`)** adalah graf reaktif **sinkron dan push-pull** yang selalu memiliki nilai saat ini (always has a current value) dan dievaluasi secara malas (lazy) dengan jaminan bebas glitch. Jika Signal `ask` dan `bid` berubah bersamaan sebelum `spread` dibaca, `computed(() => ask() - bid())` hanya dihitung satu kali saat benar-benar dibutuhkan oleh template. Integrasi bawaannya dengan mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) membuat Angular langsung menandai komponen yang membaca Signal terkait untuk di-render ulang secara presisi.
- **RxJS Observable** adalah aliran event **asinkron berbasis waktu dan push-based** yang tidak wajib punya nilai awal, dapat berakhir (`complete`) atau gagal (`error`), serta memiliki puluhan operator untuk pembatalan bertingkat ([RxJS flattening operators](../../../05-lampiran/glosarium.md#rxjs-flattening-operators)), retry, backoff, buffering, dan throttling.

Gunakan matriks keputusan berikut saat merancang fitur baru di FinCore Portal:

| Kebutuhan / karakteristik kasus | Primitif yang tepat | Alasan arsitektural |
|---|---|---|
| Perhitungan spread (`ask - bid`), total nominal IDR, status tombol `disabled` | **Signal** (`computed`) | Derived state sinkron, bebas glitch, dievaluasi lazy, terintegrasi langsung dengan Zoneless |
| Status filter aktif di UI yang di-reset saat pasangan mata uang berganti | **Signal** (`linkedSignal`) | Sinkron dan writable namun otomatis terhitung ulang saat source berubah |
| Stream kurs WebSocket, polling berkala, jendela `auditTime` / `bufferTime` | **RxJS** | Membutuhkan konsep waktu, backpressure, teardown `refCount`, dan retry backoff |
| Aksi pencarian CIF dengan pembatalan request lama | **RxJS** (`switchMap`) | Membutuhkan pembatalan operasi in-flight untuk mencegah race condition |
| Aksi submit transfer / persetujuan maker-checker (`BR-01`) | **RxJS** (`exhaustMap`) | Mengabaikan klik ganda selama request mutasi masih berjalan |
| Jembatan akhir stream ke template Angular 22 | `toSignal()` | Menangani subscribe/unsubscribe otomatis sesuai `DestroyRef` komponen tanpa `async` pipe |

Satu aturan praktis yang menjaga kode tetap bersih adalah **pola sandwich reaktif**: terima input UI sebagai Signal atau event Subject, jalankan orkestrasi waktu/jaringan/pembatalan di lapisan RxJS dalam service, lalu konversi keluaran akhir menjadi Signal melalui `toSignal(stream$, { initialValue })` agar lapisan template tetap deklaratif, sinkron, dan terketik ketat (`strictTemplates: true`). Hindari menulis `effect()` untuk menyalin nilai dari satu Signal ke Signal lain—gunakan `computed()` atau `linkedSignal()` sesuai prinsip [Derived state](../../../05-lampiran/glosarium.md#derived-state). Dan bila Anda memformat nilai uang atau waktu untuk ditampilkan di template, lakukan di dalam `computed()` menggunakan `Intl.NumberFormat('id-ID', ...)` untuk integer Rupiah serta `Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura' })` untuk timestamp UTC ISO-8601 dari server.

### Legacy Bridge Note

Dalam codebase Angular legacy (v12–v16) yang masih banyak ditemui di tim operasional perbankan, arsitektur reaktif biasanya terikat erat dengan pola lama:

- Modul dideklarasikan di `NgModule` dengan deteksi perubahan global berbasis [NgZone / Zone.js](../../../05-lampiran/glosarium.md#ngzone) serta direktif `*ngIf`/`*ngFor` yang sering memanggil method berulang di template.
- Stream RxJS dirangkai dengan **nested `.subscribe()` di dalam `.subscribe()`** ("callback hell RxJS") tanpa mekanisme pembatalan terstruktur, sehingga request lama menimpa state terbaru dan memory leak muncul tiap kali komponen berpindah rute.
- Form transaksi menggunakan `FormGroup` tidak bertipe (untyped) dan komponen lama memakai `shareReplay(1)` tanpa `refCount: true` maupun pola manual `private readonly destroy$ = new Subject<void>()` yang rawan lupa dipanggil `.next()` di `ngOnDestroy`.
- Komponen Angular Material/CDK v14 legacy sering memicu subscription manual pada `dialogRef.afterClosed().subscribe(...)` atau `valueChanges.subscribe(...)` yang menyebar langsung di dalam file `.component.ts`.

Anda tidak perlu menulis ulang seluruh aplikasi dalam satu sprint. Gunakan strategi migrasi bertahap berikut:

1. **Ganti nested `.subscribe()`** dengan flattening operator yang sesuai (`switchMap` untuk query pencarian, `exhaustMap` untuk submit transaksi, `concatMap` untuk antrean mutasi berurutan, atau `withLatestFrom` untuk mengambil snapshot kurs).
2. **Audit seluruh pemanggilan `shareReplay(1)`** dan ubah menjadi `shareReplay({ bufferSize: 1, refCount: true })` (uji teardown-nya dengan unit test).
3. **Ganti boilerplate `destroy$` + `takeUntil(this.destroy$)`** dengan `takeUntilDestroyed()` dari `@angular/core/rxjs-interop` (untuk efek samping wajib di component/service) atau `toSignal()` (untuk data yang hanya dibaca di template).
4. **Migrasikan template dan deteksi perubahan** menuju standalone component, `OnPush`, control flow `@if`/`@for`, serta Typed Reactive Forms atau Signal Forms sebelum melepas `Zone.js` sepenuhnya (`provideZonelessChangeDetection()`).

---

## Praktik

Pada bagian praktik ini, kita membedah aplikasi nyata di folder `./kode/` yang mensimulasikan inti mesin reaktif **FinCore Treasury** menggunakan Angular 22.3.3, TypeScript 6.0.3 (`strict: true` dan `strictTemplates: true`), RxJS 7.8.2, dan Vitest 5.1.2 dalam mode Zoneless.

### Langkah 1 · Konfigurasi bootstrap Zoneless dan compiler ketat

Di Angular 22, kita tidak lagi memuat `zone.js` maupun `NgModule`. Entrypoint `src/main.ts` mem-bootstrap `AppComponent` standalone dengan konfigurasi dari `src/app/app.config.ts` yang mendaftarkan `provideZonelessChangeDetection()`.

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
```

```ts
// File: src/app/app.config.ts
import { type ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection()],
};
```

Halaman host `src/index.html` dan stylesheet dasar `src/styles.css` sengaja dijaga minimal agar fokus pengujian berada pada alur reaktif dan integrasi Signal tanpa ketergantungan eksternal:

```html
<!-- File: src/index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>FinCore M27 · RxJS &amp; Reactive Architecture</title>
    <base href="/" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <fc-root></fc-root>
  </body>
</html>
```

```css
/* File: src/styles.css */
body {
  font-family: system-ui, sans-serif;
  margin: 1.5rem;
}
```

### Langkah 2 · Merancang `FxTickerService` dengan `shareReplay`, `scan`, `withLatestFrom`, dan `toSignal`

Jantung arsitektur modul ini ada di `src/app/core/fx-ticker.service.ts`. Cermati bagaimana setiap aliran dibangun secara deklaratif tanpa menyimpan mutable array ataupun `.subscribe()` manual di dalam service:

```ts
// File: src/app/core/fx-ticker.service.ts
import { computed, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, scan, shareReplay, Subject, withLatestFrom } from 'rxjs';

export interface FxTick {
  readonly pair: string;
  readonly bid: number;
  readonly ask: number;
}

export interface OrderBookState {
  readonly tickCount: number;
  readonly latest: FxTick;
}

@Injectable({ providedIn: 'root' })
export class FxTickerService {
  private readonly tickSubject = new Subject<FxTick>();
  private readonly submitSubject = new Subject<number>();

  readonly rate$ = this.tickSubject
    .asObservable()
    .pipe(shareReplay({ bufferSize: 1, refCount: true }));

  readonly orderBook$ = this.rate$.pipe(
    scan(
      (acc: OrderBookState, tick: FxTick) => ({
        tickCount: acc.tickCount + 1,
        latest: tick,
      }),
      {
        tickCount: 0,
        latest: { pair: 'USD/IDR', bid: 15800, ask: 15850 },
      }
    ),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  readonly conversionResult$ = this.submitSubject.pipe(
    withLatestFrom(this.rate$),
    map(([usdAmount, tick]) => ({
      usdAmount,
      idrAmount: Math.round(usdAmount * tick.ask),
      pair: tick.pair,
    }))
  );

  readonly latestRate = toSignal(this.rate$, {
    initialValue: { pair: 'USD/IDR', bid: 15800, ask: 15850 },
  });

  readonly spreadIdr = computed(
    () => this.latestRate().ask - this.latestRate().bid
  );

  pushTick(tick: FxTick): void {
    this.tickSubject.next(tick);
  }

  submitConversion(usdAmount: number): void {
    this.submitSubject.next(usdAmount);
  }
}
```

Beberapa detail penting yang layak diperhatikan pada implementasi di atas:

- **`tickSubject` dan `submitSubject` berstatus `private readonly`**: hanya method publik `pushTick` dan `submitConversion` yang boleh memancarkan nilai, sehingga komponen luar tidak dapat memanggil `.complete()` atau `.error()` secara tidak sengaja pada stream bersama.
- **`rate$` menggunakan `shareReplay({ bufferSize: 1, refCount: true })`**: baik `orderBook$`, `conversionResult$`, maupun `latestRate` berbagi emisi kurs tunggal dan otomatis memutus upstream saat seluruh subscriber berhenti.
- **`orderBook$` memakai `scan` immutable**: setiap tick baru menghasilkan objek `OrderBookState` baru tanpa memutasi `acc.tickCount`. Penggunaan `shareReplay({ bufferSize: 1, refCount: true })` di hilir `orderBook$` memastikan akumulasi hanya dijalankan satu kali walau ada beberapa komponen dashboard yang menampilkan jumlah tick.
- **`conversionResult$` menggunakan `withLatestFrom(this.rate$)`**: nominal Rupiah dihitung sebagai integer (`Math.round(usdAmount * tick.ask)`) hanya saat `submitConversion(usdAmount)` dipanggil, mengunci harga `ask` terbaru saat aksi submit terjadi.
- **`latestRate` dan `spreadIdr`**: jembatan ke template memakai `toSignal` dengan `initialValue` agar tipe `latestRate` selalu `Signal<FxTick>` (tanpa `undefined`), lalu spread dihitung sebagai `computed()` sinkron yang terbebas dari glitch.

### Langkah 3 · Menghubungkan service ke komponen standalone `OnPush`

Di `src/app/app.component.ts`, komponen tidak memiliki satu pun pemanggilan `.subscribe()`, `ngOnDestroy`, atau `async` pipe. Seluruh pembacaan data berlangsung sinkron melalui Signal `ticker.latestRate()` dan `ticker.spreadIdr()` sehingga Angular Zoneless dapat menandai view secara lokal setiap kali tick kurs baru masuk.

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FxTickerService } from './core/fx-ticker.service';

@Component({
  selector: 'fc-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Treasury · Kurs Valas &amp; Order Book Reaktif</h1>
      <p data-testid="pair">{{ ticker.latestRate().pair }}</p>
      <p data-testid="spread">Spread: Rp{{ ticker.spreadIdr() }}</p>
    </main>
  `,
})
export class AppComponent {
  readonly ticker = inject(FxTickerService);
}
```

### Langkah 4 · Menulis pengujian deterministik di Vitest 5

File `src/app/app.component.spec.ts` membuktikan dua kontrak arsitektur utama: pertama, `scan`, `withLatestFrom`, dan `spreadIdr` bekerja sinkron dan akurat saat tick baru di-push lalu transaksi dikonversi; kedua, fungsi teardown sumber upstream benar-benar dipanggil begitu subscriber terakhir melakukan `.unsubscribe()` pada stream dengan `shareReplay({ bufferSize: 1, refCount: true })`.

```ts
// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { Observable, shareReplay } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';
import { FxTickerService } from './core/fx-ticker.service';

describe('Modul 27 · RxJS & Reactive Architecture Finansial', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('mengakumulasi order book via scan, mengunci kurs via withLatestFrom, dan sinkron ke Signal', () => {
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [...appConfig.providers],
    });

    const fixture = TestBed.createComponent(AppComponent);
    const ticker = TestBed.inject(FxTickerService);
    fixture.detectChanges();

    const bookCounts: number[] = [];
    const subBook = ticker.orderBook$.subscribe((state) =>
      bookCounts.push(state.tickCount)
    );

    const conversions: number[] = [];
    const subConv = ticker.conversionResult$.subscribe((res) =>
      conversions.push(res.idrAmount)
    );

    ticker.pushTick({ pair: 'USD/IDR', bid: 16000, ask: 16040 });
    ticker.pushTick({ pair: 'USD/IDR', bid: 16010, ask: 16075 });
    ticker.submitConversion(100);
    fixture.detectChanges();

    expect(bookCounts).toEqual([1, 2]);
    expect(conversions).toEqual([1607500]);
    expect(ticker.spreadIdr()).toBe(65);

    subBook.unsubscribe();
    subConv.unsubscribe();
  });

  it('melepas koneksi upstream saat shareReplay memakai refCount: true', () => {
    let tornDown = false;
    const source$ = new Observable<number>((subscriber) => {
      subscriber.next(1);
      return () => {
        tornDown = true;
      };
    }).pipe(shareReplay({ bufferSize: 1, refCount: true }));

    const sub = source$.subscribe();
    expect(tornDown).toBe(false);
    sub.unsubscribe();
    expect(tornDown).toBe(true);
  });
});
```

Perhatikan bagaimana skenario pengujian pertama menyusun asersi: `bookCounts` berisi `[1, 2]` (bukan `[0, 1, 2]`) karena `scan` baru memancarkan hasil reduksi setelah tick pertama tiba; `conversions` berisi `[1607500]` (`100 * 16075`) tepat pada tick kedua; dan `ticker.spreadIdr()` bernilai `65` (`16075 - 16010`). Selain itu, pastikan setiap langganan manual di dalam test (`subBook` dan `subConv`) selalu di-unsubscribe di akhir pengujian agar state test terisolasi.

### Menjalankan dan menguji

Buka terminal PowerShell di dalam folder `kode/`, lalu jalankan rangkaian perintah berikut untuk memasang dependensi, menjalankan unit test Vitest, serta menjalankan skrip verifikasi menyeluruh `uji.ps1` (yang juga memeriksa keempat folder solusi latihan):

```powershell
Set-Location .\kode
pnpm install
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 27 Angular (RxJS & Reactive Architecture Finansial) ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
Application bundle generation complete.
 ✓  fincore-m27  src/app/app.component.spec.ts (2 tests) 40ms
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
 ✓ test/order-book.test.ts (1 test) 3ms
 ✓ test/safe-multicast.test.ts (1 test) 3ms
 ✓ test/market-burst.test.ts (1 test) 3ms
 ✓ test/reactive-classifier.test.ts (1 test) 2ms
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] RxJS scan/withLatestFrom/shareReplay refCount & toSignal terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 27 Angular).
```

> [!NOTE]
> Skrip `uji.ps1` juga memverifikasi secara statis bahwa berkas `src/app/core/fx-ticker.service.ts` memuat `refCount: true`, `withLatestFrom`, dan `toSignal`, serta seluruh berkas sumber di `kode/` dan `solusi/latihan-1..4/` memiliki header `File:` di baris pertama tanpa UTF-8 BOM maupun byte NUL.

---

## Konvensi & best practice production

Menjalankan arsitektur reaktif di lingkungan core banking menuntut disiplin tambahan melampaui sekadar "kode jalan di lokal". Daftar aturan berikut menjadi standar operasional di FinCore Portal:

> [!IMPORTANT]
> **Di production:** setiap stream harga real-time wajib menerapkan `shareReplay({ bufferSize: 1, refCount: true })` (atau `share()` dengan `resetOnRefCountZero: true`), menangani error di dalam inner Observable agar outer stream tidak mati permanen, meredam burst memakai `auditTime`/`bufferTime`, serta menyertakan `Idempotency-Key` dan validasi server ulang pada setiap aksi konversi valas maupun persetujuan maker-checker (`BR-01`).

1. **Presisi nominal uang integer Rupiah dan pemformatan tampilan.** Simpan seluruh nilai moneter (`idrAmount`, `spreadIdr`, saldo rekening) sebagai integer Rupiah tanpa floating-point. Untuk mata uang asing atau kurs pecahan, sepakati satuan skala terkecil (misalnya integer sen/basis point) bersama kontrak API backend. Lakukan pemformatan hanya pada layer tampilan melalui `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` di dalam `computed()` agar tidak membebani pipeline RxJS dengan string berformat.
2. **Stempel waktu UTC ISO-8601 dan konversi zona waktu cabang.** Semua payload tick kurs dan audit trail dari `api.fincore.test` wajib menggunakan UTC ISO-8601 (misalnya `2026-12-23T04:55:00.000Z`). Konversi ke zona waktu operasional cabang—`Asia/Jakarta` (WIB), `Asia/Makassar` (WITA), atau `Asia/Jayapura` (WIT)—hanya dilakukan saat di-render ke layar menggunakan `Intl.DateTimeFormat('id-ID', ...)`.
3. **Isolasi `catchError` pada inner Observable.** Di RxJS, begitu sebuah Observable memancarkan `error`, stream tersebut **berakhir permanen**. Jika Anda meletakkan `catchError` di luar `switchMap`/`exhaustMap` pada aliran aksi `submitSubject`, satu saja kegagalan jaringan HTTP 503 akan mematikan tombol Eksekusi Konversi selamanya sampai halaman di-refresh. Selalu bungkus `catchError` di dalam inner Observable hasil mapping agar outer action stream tetap hidup.
4. **Hentikan aliran mahal saat tab disembunyikan.** Gunakan [Page Visibility API](../../../05-lampiran/glosarium.md#page-visibility-api) (`document.visibilityState`) untuk menjeda pembaruan UI atau menurunkan frekuensi polling ketika tab dashboard treasury berada di latar belakang, lalu lakukan resinkronisasi snapshot terbaru saat tab kembali aktif.
5. **Kepatuhan masking PII dan observabilitas.** Jangan pernah memancarkan NIK penuh nasabah ke log konsol melalui operator `tap((x) => console.log(x))` di build production. Pastikan data sensitif sudah di-mask sesuai aturan `BR-04` UU PDP sebelum masuk ke state layar, dan teruskan header `traceparent` serta [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) unik pada setiap mutasi konversi valas.
6. **Jaga batas memori akumulator `scan`.** Untuk data riwayat tick intraday, grafik sparkline, atau log event lokal, selalu gunakan buffer berukuran tetap (bounded ring buffer, misalnya 200 titik terakhir) supaya penggunaan heap browser tetap datar selama sesi kerja 8–12 jam.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** mayoritas bug reaktif di aplikasi finansial tidak melempar error kompilasi TypeScript maupun error runtime di konsol; mereka muncul diam-diam sebagai eksekusi transaksi ganda, kebocoran koneksi WebSocket bertahap, atau tampilan kurs basi yang baru terungkap saat lonjakan trafik perdagangan.

### 1. Memakai `shareReplay(1)` tanpa `refCount: true` pada stream dinamis

**Kode salah:**

```ts
// File: contoh-salah-share-replay.ts
const rate$ = webSocketKurs$(pair).pipe(
  shareReplay(1) // Default refCount adalah false!
);
```

**Akibatnya:** Ketika pengguna berpindah dari layar `USD/IDR` ke `EUR/IDR` lalu ke `JPY/IDR`, koneksi WebSocket untuk pasangan sebelumnya tetap aktif selamanya di latar belakang. Penggunaan memori dan koneksi socket bertambah linear terhadap jumlah rute yang pernah dibuka, hingga browser kehabisan slot koneksi per origin atau tab mengalami crash.

**Kode benar:**

```ts
// File: contoh-benar-share-replay.ts
const rate$ = webSocketKurs$(pair).pipe(
  shareReplay({ bufferSize: 1, refCount: true })
);
```

### 2. Memakai `combineLatest` untuk eksekusi aksi submit konversi valas

**Kode salah:**

```ts
// File: contoh-salah-combine-latest.ts
combineLatest([this.submitSubject, this.rate$]).subscribe(([usdAmount, tick]) => {
  this.http.post('https://api.fincore.test/v1/fx-conversions', {
    usdAmount,
    rateAsk: tick.ask,
  }).subscribe();
});
```

**Akibatnya:** Operator menekan submit satu kali, tetapi karena `rate$` terus memancarkan tick baru setiap detik, `combineLatest` memancarkan ulang pasangan `[usdAmount, tickBaru]` berulang kali! Dalam sepuluh detik, satu klik menghasilkan sepuluh request konversi valas ke backend. Ditambah lagi, pemanggilan `.subscribe()` di dalam `.subscribe()` tidak memiliki pembatalan maupun perlindungan double-click.

**Kode benar:**

```ts
// File: contoh-benar-with-latest-from.ts
this.submitSubject
  .pipe(
    withLatestFrom(this.rate$),
    exhaustMap(([usdAmount, tick]) =>
      this.http
        .post('https://api.fincore.test/v1/fx-conversions', {
          usdAmount,
          idrAmount: Math.round(usdAmount * tick.ask),
          pair: tick.pair,
        })
        .pipe(catchError((err) => of({ ok: false, error: err })))
    ),
    takeUntilDestroyed()
  )
  .subscribe();
```

### 3. Nested `.subscribe()` tanpa `takeUntilDestroyed()` dan `catchError` di luar stream

**Kode salah:**

```ts
// File: contoh-salah-nested-subscribe.ts
this.searchControl.valueChanges.pipe(
  catchError(() => EMPTY) // Salah posisi: error akan membunuh valueChanges
).subscribe((keyword) => {
  this.http.get(`https://api.fincore.test/v1/customers?cif=${keyword}`).subscribe((res) => {
    this.results.set(res); // Race condition: respons lama menimpa respons baru
  });
});
```

**Akibatnya:** Ketika pengguna mengetik cepat lalu menghapus karakter, request pertama yang lebih lambat bisa tiba setelah request kedua dan menimpa daftar nasabah CIF di layar dengan hasil yang salah. Selain itu, karena tidak memakai `takeUntilDestroyed()`, subscription `valueChanges` tetap hidup setelah komponen dihancurkan dan error jaringan bisa mematikan seluruh alur pencarian.

**Kode benar:**

```ts
// File: contoh-benar-switch-map.ts
readonly results = toSignal(
  this.searchControl.valueChanges.pipe(
    debounceTime(300),
    distinctUntilChanged(),
    switchMap((keyword) =>
      this.http
        .get(`https://api.fincore.test/v1/customers?cif=${encodeURIComponent(keyword)}`)
        .pipe(catchError(() => of([])))
    )
  ),
  { initialValue: [] }
);
```

### 4. Memutasi akumulator di dalam `scan` dan melewatkan throttling burst tick

**Kode salah:**

```ts
// File: contoh-salah-scan-mutasi.ts
readonly orderBook$ = this.rawSocket$.pipe(
  scan((acc, tick) => {
    acc.tickCount += 1; // Mutasi referensi langsung!
    acc.latest = tick;
    return acc;
  }, { tickCount: 0, latest: initialTick })
);
```

**Akibatnya:** Referensi objek `acc` tidak pernah berubah sehingga pemeriksaan `Object.is` di `toSignal()`, `computed()`, atau `distinctUntilChanged()` gagal mendeteksi pembaruan state. Pada mode Angular Zoneless dengan `OnPush`, tampilan UI terlihat membeku walaupun data WebSocket terus mengalir. Tanpa `auditTime` atau `bufferTime`, lonjakan 200 pesan per detik juga akan langsung membanjiri main thread saat mutasi diperbaiki menjadi immutable.

**Kode benar:**

```ts
// File: contoh-benar-scan-immutable.ts
readonly orderBook$ = this.rawSocket$.pipe(
  auditTime(100),
  scan(
    (acc, tick) => ({
      tickCount: acc.tickCount + 1,
      latest: tick,
    }),
    { tickCount: 0, latest: initialTick }
  ),
  shareReplay({ bufferSize: 1, refCount: true })
);
```

---

## Di dunia nyata

Pada simulasi operasional meja treasury dan portal valas **FinCore Portal** (`treasury.fincore.test`), seluruh konsep di modul ini bekerja bersama sebagai satu jalur data yang tahan gangguan:

- **Distribusi feed kurs tunggal:** Gateway harga `wss://ws.fincore.test/v1/fx-ticks` mengalirkan pembaruan bid/ask untuk pasangan utama (`USD/IDR`, `EUR/IDR`, `SGD/IDR`, `JPY/IDR`) ke satu sumber multicast `shareReplay({ bufferSize: 1, refCount: true })`. Panel spread, ringkasan order book, dan form transaksi konversi membaca sumber yang persis sama sehingga angka kurs di pojok kiri atas tidak pernah berbeda dari kurs yang tampil di dialog konfirmasi.
- **Redaman lonjakan saat pasar volatil:** Ketika terjadi pengumuman suku bunga acuan dan laju tick melonjak drastis, pipeline tampilan membatasi laju emisi via `auditTime(100)` sebelum masuk ke `toSignal()`. Tampilan tetap terasa mulus dan responsif bagi operator yang harus segera menekan tombol eksekusi (target INP jauh di bawah 200 ms), sementara angka yang ditampilkan selalu merupakan tick terbaru di akhir setiap jendela 100 ms.
- **Eksekusi atomik & aturan bisnis Maker-Checker (`BR-01`):** Saat seorang `TELLER_MAKER` mengajukan transaksi konversi valas untuk nasabah korporasi CIF tertentu, `submitSubject.pipe(withLatestFrom(this.rate$))` mengunci snapshot harga `ask` tepat pada milidetik pengajuan, menghitung estimasi nilai dalam integer Rupiah yang diformat dengan `Intl.NumberFormat('id-ID', ...)`, dan menyertakan `Idempotency-Key` sebelum diteruskan ke antrean persetujuan `SUPERVISOR_CHECKER` (yang wajib memiliki user ID berbeda dari pembuat).
- **Kepatuhan audit trail PII (`BR-04`) dan waktu lintas cabang:** Daftar pengajuan konversi yang masuk dari cabang Jakarta (`Asia/Jakarta`), Makassar (`Asia/Makassar`), dan Jayapura (`Asia/Jayapura`) menerima stempel waktu UTC ISO-8601 dari server lalu memformatnya sesuai zona waktu cabang aktif di `computed()`. Data identitas nasabah (seperti NIK) di-mask secara default pada tampilan tabel dan baru dibuka melalui request audit terpisah beralasan resmi agar tidak pernah tercecer di buffer stream RxJS atau log konsol.

---

## Latihan

Keempat latihan berikut tersimpan mandiri di dalam folder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Setiap folder memiliki `package.json`, `tsconfig.json`, berkas implementasi di `src/`, serta pengujian Vitest di `test/`. Anda dapat memverifikasi tiap latihan secara langsung menggunakan perintah `pnpm run typecheck && pnpm test` di masing-masing direktori.

### 1. `[Dasar]` Akumulasi volume order book murni (`solusi/latihan-1/`)

- **Konteks:** Implementasikan fungsi murni `aggregateOrderBook` pada `solusi/latihan-1/src/order-book.ts` yang mereplikasi logika reducer di dalam operator `scan` untuk menjumlahkan `bidVolume` dan `askVolume` per pasangan mata uang (`USD/IDR`, `EUR/IDR`, dan lainnya) tanpa memutasi objek akumulator maupun array input `deltas`.
- **File acuan:** `solusi/latihan-1/src/order-book.ts` dan `solusi/latihan-1/test/order-book.test.ts`.
- *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1/` lulus tanpa error, input array kosong mengembalikan objek `{}`, serta agregasi untuk pasangan `USD/IDR` (`100+40`, `50+25`) menghasilkan `{ bidVolume: 140, askVolume: 75 }` dan `EUR/IDR` menghasilkan `{ bidVolume: 10, askVolume: 15 }` secara immutable.

### 2. `[Menengah]` Bus multicast aman dengan reference counting (`solusi/latihan-2/`)

- **Konteks:** Bangun fungsi `createSafeMulticast<T>(onConnect, onDisconnect)` pada `solusi/latihan-2/src/safe-multicast.ts` yang meniru mekanisme internal `shareReplay({ bufferSize: 1, refCount: true })`. Bus harus memanggil `onConnect()` tepat satu kali saat subscriber pertama masuk, mem-replay satu nilai terakhir ke late subscriber, menjaga koneksi saat baru sebagian subscriber yang berhenti, lalu membersihkan buffer replay dan memanggil `onDisconnect()` tepat saat subscriber terakhir melakukan unsubscribe.
- **File acuan:** `solusi/latihan-2/src/safe-multicast.ts` dan `solusi/latihan-2/test/safe-multicast.test.ts`.
- *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2/` lulus, membuktikan `connects === 1`, subscriber kedua langsung menerima replay nilai `16000`, `disconnects === 0` setelah hanya satu subscriber berhenti, dan `disconnects === 1` disertai `isUpstreamConnected() === false` setelah seluruh subscriber berhenti.

### 3. `[Menengah]` Peredam backpressure burst tick harga (`solusi/latihan-3/`)

- **Konteks:** Rancang fungsi `throttleMarketBurst(ticks, windowMs)` pada `solusi/latihan-3/src/market-burst.ts` untuk menyaring lonjakan tick harga beruntun (`{ timestampMs, price }`) agar jarak antar-tick yang diteruskan ke lapisan UI minimal sebesar `windowMs` milidetik.
- **File acuan:** `solusi/latihan-3/src/market-burst.ts` dan `solusi/latihan-3/test/market-burst.test.ts`.
- *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3/` lulus, tick pada `timestampMs: 100` diterima, tick pada `timestampMs: 120` dibuang karena berjarak kurang dari `windowMs = 100`, dan tick pada `timestampMs: 250` kembali diterima tanpa memutasi array input.

### 4. `[Tantangan]` Pengklasifikasi primitif reaktif Signal vs RxJS (`solusi/latihan-4/`)

- **Konteks:** Implementasikan fungsi penentu arsitektur `classifyReactivePrimitive(profile)` pada `solusi/latihan-4/src/reactive-classifier.ts` yang mengevaluasi profil kasus (`synchronousDerivedState` dan `needsCancellationOrTimeWindow`) lalu mengembalikan rekomendasi `'signal'` atau `'rxjs'` secara deterministik. Aturan prioritasnya: setiap kebutuhan pembatalan atau jendela waktu wajib memilih `'rxjs'` meskipun juga memiliki state turunan.
- **File acuan:** `solusi/latihan-4/src/reactive-classifier.ts` dan `solusi/latihan-4/test/reactive-classifier.test.ts`.
- *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4/` lulus, mengembalikan `'signal'` untuk kasus derived state sinkron tanpa kebutuhan pembatalan/jendela waktu, serta mengembalikan `'rxjs'` untuk kasus yang membutuhkan pembatalan atau jendela waktu (termasuk saat keduanya bernilai `true`).

---

## Ringkasan

- Gunakan `shareReplay({ bufferSize: 1, refCount: true })` untuk membagikan stream kurs WebSocket/SSE ke banyak komponen sekaligus menjamin upstream otomatis tertutup saat subscriber mencapai nol.
- Hindari `shareReplay(1)` polos pada stream dinamis karena nilai default `refCount: false` menahan langganan aktif selamanya dan menyebabkan kebocoran memori maupun slot koneksi.
- Pakai operator `scan` dengan akumulator immutable dan batas ukuran buffer tetap (bounded window) untuk membangun order book atau statistik intraday yang aman di mode `OnPush` dan Zoneless.
- Pilih `withLatestFrom` ketika satu event aksi (seperti klik submit konversi valas) harus mengunci snapshot kurs terbaru tanpa terpicu ulang saat kurs bergerak; simpan `combineLatest` hanya untuk kalkulasi preview dinamis.
- Kendalikan backpressure burst harga pasar menggunakan `auditTime`, `sampleTime`, atau `bufferTime` (hindari `debounceTime` untuk ticker kontinu agar layar tidak mengalami starvation).
- Terapkan pola sandwich reaktif: kelola waktu, pembatalan (`switchMap`/`exhaustMap`), dan retry backoff di RxJS, lalu ubah keluaran akhir ke Angular Signal via `toSignal()` agar kalkulasi UI (`computed`) tetap sinkron dan bebas glitch.
- Jaga presisi integer Rupiah (`Intl.NumberFormat('id-ID', ...)`), simpan timestamp UTC ISO-8601 yang diformat ke WIB/WITA/WIT saat tampilan, serta letakkan `catchError` di dalam inner Observable agar outer action stream tidak mati permanen.

---

## Referensi resmi

- [Angular Docs · RxJS Interop (`toSignal`, `toObservable`, `takeUntilDestroyed`)](https://angular.dev/ecosystem/rxjs-interop)
- [Angular Docs · Angular Signals Overview](https://angular.dev/guide/signals)
- [Angular Docs · Zoneless Change Detection](https://angular.dev/guide/zoneless)
- [RxJS Docs · Operators Guide & Multicasting](https://rxjs.dev/guide/operators)
- [RxJS API · `shareReplay`](https://rxjs.dev/api/operators/shareReplay)
- [RxJS API · `withLatestFrom`](https://rxjs.dev/api/operators/withLatestFrom)
- [RxJS API · `scan`](https://rxjs.dev/api/operators/scan)
- [RxJS API · `auditTime`](https://rxjs.dev/api/operators/auditTime)
- [MDN Web Docs · `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)
- [MDN Web Docs · Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)

---

## Checkpoint capstone

Pastikan pencapaian modul ini terintegrasi dengan [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md):

- [x] Arsitektur reaktif kurs & order book (`scan`, `withLatestFrom`, `shareReplay({ bufferSize: 1, refCount: true })`, `toSignal`) terpasang di [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md).
- [ ] Seluruh pengujian teardown `refCount: true`, akumulasi order book immutable, serta pengendalian backpressure tick harga terverifikasi hijau pada branch integrasi treasury Anda.
- [ ] Aksi konversi valas telah mengirimkan `Idempotency-Key`, memformat nominal integer Rupiah via `Intl.NumberFormat('id-ID', ...)`, dan menjaga pemisahan maker-checker (`BR-01`) serta masking PII (`BR-04`).

---

**Navigasi:** [← Modul 26: Integrasi AI/LLM, RAG UI & MCP](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Modul 28: Dynamic Forms, Approval Workflow & Enterprise Data Grid →](../28-dynamic-forms-approval-workflow-dan-enterprise-data-grid/README.md) · [Silabus](../../../SILABUS.md)
