# Modul 03 · Reactivity, Lifecycle & Side Effect

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±5 jam  
> **Prasyarat:** Memahami Signal Inputs dan control flow Angular 22 (Modul 02).

Modul ini membedah model reaktivitas berbasis [Signal](../../../05-lampiran/glosarium.md#signal) di Angular 22 secara menyeluruh—mulai dari primitif `signal()`, `computed()`, [linkedSignal](../../../05-lampiran/glosarium.md#linked-signal), hingga `untracked()`—lalu menghubungkannya dengan manajemen side effect yang aman melalui `effect()`, `onCleanup`, `DestroyRef`, dan `takeUntilDestroyed()`. Seluruh konsep diterapkan di atas arsitektur [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dengan strategi `OnPush` pada domain **FinCore Portal** (`fincore.test`), sehingga Anda mampu menggantikan boilerplate lifecycle klasik dengan grafik dependensi yang deterministik dan mudah diuji.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Menjelaskan** cara kerja grafik reaktivitas push-pull berbasis Signal di Angular 22, termasuk mekanisme pencegahan glitch, lazy evaluation, dan perbandingan kesetaraan nilai untuk [memoization](../../../05-lampiran/glosarium.md#memoization).
2. **Membedakan** peran `signal()`, `computed()`, `linkedSignal()`, dan `untracked()` lalu memilih primitif yang tepat untuk memodelkan [derived state](../../../05-lampiran/glosarium.md#derived-state) murni maupun state turunan yang tetap dapat di-override pengguna.
3. **Membangun** komponen standalone `OnPush` tanpa `Zone.js` yang memanfaatkan `effect((onCleanup) => ...)` dan `DestroyRef` untuk menyinkronkan side effect eksternal seperti timer audit, event listener, atau integrasi DOM secara bebas kebocoran memori.
4. **Mengidentifikasi dan merefaktor** anti-pattern reaktivitas dan lifecycle klasik (`ngOnChanges`, `ngDoCheck`, `ngOnDestroy`, `ChangeDetectorRef.markForCheck()`) menjadi pola Signals modern yang eksplisit dan deterministik.
5. **Menguji** perilaku reset otomatis `linkedSignal`, isolasi dependensi `untracked()`, serta eksekusi `onCleanup` menggunakan Vitest 5 dan `TestBed` pada mode Zoneless.
6. **Men-debug** rantai pembaruan state yang tidak diharapkan dengan menelusuri node producer-consumer serta menjaga kepatuhan audit trail PII (`BR-04`) dan kontrol maker-checker (`BR-01`) di portal operasional perbankan.

---

## Konsep

### Masalah yang diselesaikan

Pada Angular klasik berbasis `Zone.js`, framework melakukan monkey-patching terhadap hampir semua API asinkron browser (`addEventListener`, `setTimeout`, `setInterval`, `Promise.then`). Setiap kali operasi asinkron selesai, Angular tidak tahu data mana yang berubah sehingga [change detection](../../../05-lampiran/glosarium.md#change-detection) menyisir pohon komponen dari akar ke bawah. Di portal back-office seperti FinCore, pola ini memicu tiga masalah besar:

1. **Sinkronisasi state yang rapuh.** Saat teller berpindah cabang dari Jakarta (`JKT`) ke Surabaya (`SBY`), daftar rekening berubah, rekening aktif harus di-reset, ringkasan saldo dihitung ulang, dan timer audit lama wajib dibatalkan. Jika tersebar di `ngOnChanges`, `ngOnInit`, setter manual, dan `ngOnDestroy`, urutan eksekusi sulit diprediksi dan rawan glitch.
2. **Komputasi berlebih atau UI basi.** Tanpa pelacakan dependensi halus, tim kerap menghitung ulang operasi mahal di setiap siklus atau mengaktifkan `OnPush` lalu lupa memanggil `cdr.markForCheck()`.
3. **Kebocoran memori pada side effect.** Timer, langganan stream, atau listener yang tidak terikat pada siklus hidup nilai akan menumpuk setiap kali input berubah, memperburuk latensi dan berisiko mengirim catatan audit atas rekening yang sudah ditinggalkan.

Signals membalik arah pengetahuan tersebut: setiap `signal` aktif mencatat siapa saja pembacanya (`computed`, `effect`, atau template). Saat sumber berubah, Angular hanya menandai konsumen terdampak, menunda evaluasi hingga nilainya benar-benar dibaca, dan menyediakan pembersihan deterministik melalui `onCleanup` serta `DestroyRef`.

### Mental model: grafik reaktivitas push-pull dan pencegahan glitch

Angular memakai algoritma push-pull untuk menjaga pembaruan tetap cepat, hemat CPU, dan konsisten:

- **Fase push:** Memanggil `.set()` atau `.update()` tidak langsung menghitung ulang semua `computed()`. Angular hanya mendorong tanda kotor ringan ke hilir sehingga pembaruan beberapa signal sekaligus dalam satu handler tidak membuang CPU untuk nilai antara.
- **Fase pull:** Saat template, `effect()`, atau kode Anda membaca `summary()`, Angular membandingkan nomor versi setiap node producer. Jika memang berubah, `computed()` menghitung ulang secara sinkron dan menyimpan hasilnya; jika nilainya sama menurut fungsi kesetaraan, propagasi ke hilir langsung berhenti.

Mekanisme ini sekaligus mencegah diamond problem (glitch). Misalnya, `selectedBranch` dibaca oleh `availableAccounts` dan `branchLabel`, lalu keduanya dibaca oleh `branchSummary`. Pada model push murni yang naif, `branchSummary` bisa dieksekusi dua kali dengan kombinasi state baru dan lama. Di model push-pull, seluruh cabang ditandai kotor dulu; ketika `branchSummary` ditarik, Angular memastikan kedua node induk sudah segar sebelum mengeksekusi `branchSummary` tepat satu kali.

```mermaid
flowchart LR
    A["selectedBranch (signal)"] -->|"reset otomatis"| B["availableAccounts (computed)"]
    B --> C["activeAccount (linkedSignal)"]
    A --> D["branchSummary (computed)"]
    B --> D
    E["operatorId (signal)"] -.->|"untracked (tanpa edge reaktif)"| D
    C --> F["effect + onCleanup (Audit Timer)"]
    G["DestroyRef"] -->|"cleanup saat komponen hancur"| F
```

Garis putus-putus dari `operatorId` ke `branchSummary` menandakan pembacaan via `untracked()`: nilai terbaru tetap terbaca saat `selectedBranch` berubah, tetapi tidak menciptakan edge ketergantungan reaktif. Pada komponen `OnPush` di mode Zoneless, membaca `activeAccount()` di template mendaftarkan view lokal sebagai konsumen sehingga hanya view terdampak yang diperiksa ulang.

### Primitif inti: `signal()`, `computed()`, dan kesetaraan nilai

**`signal<T>(initialValue, options?)`** menyimpan state reaktif yang writable. Pembacaannya memakai pemanggilan fungsi (`selectedBranch()`) agar runtime Angular dapat merekam edge dependensi pada active consumer. Untuk pembaruan, gunakan `.set(nilaiBaru)` atau `.update((lama) => baru)` dengan prinsip [immutability](../../../05-lampiran/glosarium.md#immutability) karena perbandingan default memakai [referential equality](../../../05-lampiran/glosarium.md#referential-equality) (`Object.is`). Memutasi array langsung dengan `.push()` membuat referensi tidak berubah sehingga Angular melewati pembaruan UI.

```ts
import { computed, signal } from '@angular/core';

const ledgerAmounts = signal<readonly number[]>([100_000, 250_000]);
const currencyFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const totalAmountIdr = computed(() =>
  ledgerAmounts().reduce((sum, amount) => sum + amount, 0)
);
const formattedTotal = computed(() => currencyFormatter.format(totalAmountIdr()));

// Pembaruan immutable membuat referensi array baru sehingga signal mendeteksi perubahan
ledgerAmounts.update((current) => [...current, 50_000]);
console.log(formattedTotal()); // "Rp 400.000"
```

**`computed(() => ...)`** menghasilkan signal read-only yang bersifat lazy (baru dievaluasi saat dibaca), memoized (di-cache sampai dependensi berubah), dan memakai dynamic dependency tracking (edge di percabangan `if` yang tidak dieksekusi tidak ikut dilacak). Fungsi `computed()` wajib pure: mutasi writable signal lain, request HTTP, atau perubahan DOM akan merusak sifat asiklik grafik reaktivitas dan memicu runtime error di Angular. Jika hasil komputasi berupa objek baru dengan isi sama, opsi `equal` khusus dapat mencegah re-render yang tidak perlu di hilir.

### State turunan yang dapat di-override: `linkedSignal()`

Di FinCore, saat supervisor memilih cabang `JKT`, rekening default adalah `101-0001-JKT`, tetapi teller tetap boleh mengganti ke `101-0002-JKT`. Begitu cabang pindah ke `SBY`, pilihan wajib ter-reset ke `202-0001-SBY`. `computed()` tidak bisa di-override manual, sedangkan `signal()` plus `effect()` menciptakan celah glitch ketika cabang dan rekening sementara tidak cocok.

**`linkedSignal()`** menggabungkan sifat writable dan reset otomatis secara sinkron. Ia menyediakan bentuk shorthand `linkedSignal(() => availableAccounts()[0] ?? '')` maupun bentuk objek (`source` + `computation`) yang menerima parameter `previous` (`{ source, value }`) untuk mempertahankan pilihan manual selama masih valid di daftar baru:

```ts
import { computed, linkedSignal, signal } from '@angular/core';

const BRANCH_MAP: Record<'JKT' | 'SBY', readonly string[]> = {
  JKT: ['101-0001-JKT', '101-0002-JKT'],
  SBY: ['202-0001-SBY', '202-0002-SBY'],
};

const selectedBranch = signal<'JKT' | 'SBY'>('JKT');
const availableAccounts = computed(() => BRANCH_MAP[selectedBranch()]);

const activeAccount = linkedSignal<readonly string[], string>({
  source: availableAccounts,
  computation: (accounts, previous) => {
    const prevValue = previous?.value;
    if (prevValue && accounts.includes(prevValue)) {
      return prevValue;
    }
    return accounts[0] ?? '';
  },
});
```

Perpindahan dari `JKT` ke `SBY` langsung mereset nilai secara sinkron ke `'202-0001-SBY'` tanpa satu pun frame invalid; jika daftar `SBY` diperbarui dan pilihan lama masih tersedia, pilihan teller tetap terjaga.

### Membaca tanpa mendaftarkan dependensi: `untracked()`

Kadang `computed()` atau `effect()` perlu membaca metadata (seperti ID operator) tanpa ikut dijalankan ulang saat metadata tersebut berubah. **`untracked(() => ...)`** menonaktifkan pelacakan konsumen aktif sementara waktu sehingga signal tetap mengembalikan nilai mutakhir tanpa membentuk edge reaktif:

```ts
import { computed, signal, untracked } from '@angular/core';

const transferAmountIdr = signal(500_000);
const activeOperatorId = signal('TELLER-09');

const auditSnapshot = computed(() => {
  const amount = transferAmountIdr();
  const operator = untracked(() => activeOperatorId());
  return `${operator}:${amount}`;
});

console.log(auditSnapshot()); // "TELLER-09:500000"
activeOperatorId.set('SUPERVISOR-02');
console.log(auditSnapshot()); // Tetap "TELLER-09:500000" karena operator tidak dilacak
transferAmountIdr.set(750_000);
console.log(auditSnapshot()); // "SUPERVISOR-02:750000" setelah amount berubah
```

`untracked()` hanya memutus trigger, bukan membekukan nilai: begitu `transferAmountIdr` berubah, nilai `'SUPERVISOR-02'` langsung ikut terbaca. Bungkus seminimal mungkin ekspresi yang tidak ingin dilacak agar niat dependensi tetap transparan.

### Side effect yang aman: `effect()`, `onCleanup`, dan penjadwalan Zoneless

Untuk berinteraksi dengan dunia luar grafik Signals—timer audit, `localStorage`, DOM canvas, focus management, atau analytics—Angular menyediakan [effect](../../../05-lampiran/glosarium.md#effect). Daftarkan `effect()` di dalam injection context (`constructor()` atau opsi `{ injector }`) agar siklus hidupnya terikat pada komponen atau service pemilik.

Berbeda dari `computed()` yang sinkron, `effect()` dijadwalkan asinkron mengikuti siklus change detection Zoneless. Beberapa perubahan beruntun dalam satu fungsi sinkron tidak langsung mengeksekusi effect berkali-kali. Saat effect membuat resource berumur panjang, selalu gunakan callback **`onCleanup`**, yang dijamin berjalan tepat sebelum eksekusi ulang berikutnya dan saat pemilik dihancurkan:

```mermaid
sequenceDiagram
    participant U as Pengguna / Action
    participant S as activeAccount (linkedSignal)
    participant E as effect((onCleanup) => ...)
    participant T as Timer Audit (Web API)
    participant D as DestroyRef

    U->>S: Inisialisasi komponen (101-0001-JKT)
    S-->>E: Jadwalkan eksekusi effect #1
    E->>T: Buat timer #1 (100 ms)
    U->>S: switchBranch('SBY') -> 202-0001-SBY
    S-->>E: Tandai kotor & jadwalkan eksekusi #2
    E->>T: Jalankan onCleanup #1 (clearTimeout timer #1)
    E->>T: Buat timer #2 (100 ms)
    D->>E: Komponen dihancurkan
    E->>T: Jalankan onCleanup #2 (clearTimeout timer #2)
```

Diagram tersebut menunjukkan mengapa `onCleanup` lebih aman daripada `ngOnDestroy` terpisah: timer #1 langsung dibatalkan saat `activeAccount` berubah menjadi `202-0001-SBY`. Untuk orchestrasi HTTP atau pembatalan request asinkron yang saling berlomba, gunakan `httpResource()` atau operator RxJS (`switchMap`/`exhaustMap`), bukan `effect()`.

### Manajemen lifecycle modern: `DestroyRef` dan `takeUntilDestroyed()`

Untuk pembersihan tingkat komponen atau service—memutus `EventSource`, menutup `WebSocket`, membatalkan [AbortController](../../../05-lampiran/glosarium.md#abort-controller), atau melepas `ResizeObserver`—Angular 22 menggantikan interface `OnDestroy` dengan **`DestroyRef`** via `inject(DestroyRef)`. Keunggulannya adalah komposabilitas (helper function bisa mendaftarkan cleanup sendiri), bekerja seragam di komponen, directive, dan service, serta mendukung banyak callback `onDestroy()`.

Saat bekerja dengan Observable RxJS, gunakan **`takeUntilDestroyed(destroyRef?)`** dari `@angular/core/rxjs-interop` untuk melengkapi stream otomatis tanpa boilerplate `destroy$ = new Subject<void>()`:

```ts
import { DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';

export function startBranchHeartbeat(onTick: () => void): void {
  const destroyRef = inject(DestroyRef);
  interval(30_000)
    .pipe(takeUntilDestroyed(destroyRef))
    .subscribe(() => onTick());
}
```

Di luar injection context (misalnya di event handler), teruskan `this.destroyRef` secara eksplisit.

### Men-debug grafik reaktivitas dan alur eksekusi

Ketika sebuah tampilan terasa tidak ikut berubah atau `effect()` berjalan lebih sering dari perkiraan, hindari menebak-nebak dengan menambahkan `console.log` acak di template. Lakukan penelusuran sistematis dari node producer ke consumer:

1. **Periksa apakah pembacaan memang terjadi di dalam tracking context.** Pemanggilan signal yang diletakkan di dalam `setTimeout`, callback `Promise`, atau blok `untracked()` tidak pernah mendaftarkan edge dependensi. Bila nilai tampak basi setelah operasi asinkron selesai, pastikan hasil akhirnya disimpan kembali ke `signal` atau dibaca langsung oleh `computed`.
2. **Validasi referensi objek dan array.** Pada mode Zoneless, penyebab paling umum UI `OnPush` tidak diperbarui adalah mutasi in-place pada array atau objek. Jika memakai fungsi `equal` kustom, uji sementara dengan equality default (`Object.is`) untuk memastikan komparator tidak keliru menganggap dua state berbeda sebagai sama.
3. **Pisahkan frekuensi pemicu `effect()` dengan counter atau Angular DevTools.** Di browser, panel Angular DevTools menampilkan dependency graph Signals komponen secara visual sehingga Anda dapat langsung melihat signal mana yang memicu re-evaluasi `computed()` atau menandai view komponen menjadi kotor.
4. **Pastikan `effect()` berjalan pada saat yang tepat di unit test.** Dalam Vitest 5 mode Zoneless, panggil `await fixture.whenStable()` setelah mengubah signal. Jangan mengandalkan eksekusi sinkron tepat di baris setelah `.set()`, karena penjadwalan `effect()` bersifat asinkron mengikuti siklus framework.

Dengan disiplin ini, penyebab bug reaktivitas biasanya langsung terlihat dari struktur edge dependensinya, bukan dari stack trace panjang milik `Zone.js`.

### Menimbang trade-off: `computed()` vs `linkedSignal()` vs `effect()` vs RxJS

Selalu mulai dari primitif paling deklaratif: `computed()` → `linkedSignal()` → `effect()` atau RxJS sesuai kebutuhan:

| Kebutuhan state / aksi | Primitif terbaik | Alasan arsitektural |
| --- | --- | --- |
| Nilai turunan murni (saldo, jumlah baris, label) | `computed()` | Lazy, memoized, bebas glitch, tanpa risiko loop. |
| Default turunan yang tetap dapat di-override manual | `linkedSignal()` | Sinkron tanpa frame invalid; mendukung `previous`. |
| Sinkronisasi satu arah ke dunia luar (timer, DOM, storage) | `effect()` + `onCleanup` | Cleanup otomatis sebelum eksekusi ulang atau destroy. |
| Pembersihan resource tingkat komponen atau helper | `DestroyRef` | Komposabel di luar class komponen tanpa `OnDestroy`. |
| Stream berkecepatan tinggi, live search, pembatalan request | RxJS + `takeUntilDestroyed()` | Kaya operator waktu dan anti-race-condition (`BR-03`). |

### Legacy Bridge Note

Di codebase Angular v14–v18 yang masih dipelihara tim enterprise, Anda akan menemui pola berikut beserta padanan modernnya di Angular 22:

| Pola legacy (Angular v14–v18) | Masalah utama | Padanan modern (Angular 22) |
| --- | --- | --- |
| `NgModule` (`declarations`/`imports`) | Boilerplate tinggi, batas lazy-load kabur | Standalone default (tanpa `standalone: true`) |
| `Zone.js` + [NgZone](../../../05-lampiran/glosarium.md#ngzone) | Bundle berat, change detection global | `provideZonelessChangeDetection()` + Signals |
| `*ngIf`, `*ngFor`, `*ngSwitch` | Perlu `CommonModule`, sulit dibaca saat bersarang | Control flow `@if`, `@for`, `@switch` |
| `@Input()`/`@Output()` + `ngOnChanges` | `SimpleChanges` tidak type-safe | `input()`/`model()` + `computed()`/`linkedSignal()` |
| `constructor` DI + `cdr.markForCheck()` | Mudah lupa di `OnPush`, tampilan basi | `inject(DestroyRef)` + template Signals |
| `ngDoCheck()` | Berjalan di setiap siklus, mahal di CPU | Immutability + `computed()` + opsi `equal` |
| `ngOnDestroy()` + `destroy$` `Subject` | Sulit dikomposisi antar-helper | `DestroyRef.onDestroy()` + `takeUntilDestroyed()` |
| Karma + Jasmine | Startup lambat dan konfigurasi berat | Vitest 5 via `@angular/build:unit-test` |

Terapkan migrasi bertahap dengan pendekatan strangler fig: fitur baru wajib memakai Signals + Zoneless, sementara komponen lama cukup dirapikan saat disentuh untuk perbaikan bug.

---

## Praktik

Pada bagian ini, kita akan menelusuri aplikasi lab nyata FinCore Modul 03 yang berada di folder [`kode/`](kode/README.md). Aplikasi ini dibangun memakai Angular `22.3.3`, TypeScript `6.0.3` dengan `strict: true` dan `strictTemplates: true`, serta Vitest `5.1.2` melalui builder `@angular/build:unit-test`.

### Langkah 1 · Memeriksa bootstrap Zoneless dan entry point aplikasi

Sebelum menulis satu baris pun logika reaktif, perhatikan bagaimana aplikasi mengaktifkan mode Zoneless pada tingkat konfigurasi root. Buka `kode/src/app/app.config.ts` dan `kode/src/main.ts`:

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

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
```

Dua hal penting yang terlihat langsung dari kode ini:

- Tidak ada `NgModule` maupun `AppModule` sama sekali. Aplikasi langsung di-bootstrap dari `AppComponent` melalui `bootstrapApplication()`.
- `provideZonelessChangeDetection()` memastikan aplikasi tidak mengandalkan `Zone.js`. Pembaruan view sepenuhnya digerakkan oleh notifikasi Signals, event binding template, atau API eksplisit seperti `AsyncPipe`.

### Langkah 2 · Membedah `AppComponent`: grafik Signals, `untracked`, `effect`, dan `DestroyRef`

Selanjutnya, baca keseluruhan implementasi [`kode/src/app/app.component.ts`](kode/src/app/app.component.ts) dengan saksama:

```ts
// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';

const BRANCH_ACCOUNTS: Record<'JKT' | 'SBY', string[]> = {
  JKT: ['101-0001-JKT', '101-0002-JKT'],
  SBY: ['202-0001-SBY', '202-0002-SBY'],
};

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Pemilih Cabang &amp; Rekening</h1>
      <p data-testid="active-account">
        Cabang: {{ selectedBranch() }} · Rekening: {{ activeAccount() }}
      </p>
      <p data-testid="summary">{{ branchSummary() }}</p>
      <button type="button" (click)="switchBranch('SBY')">Pindah ke SBY</button>
    </main>
  `,
})
export class AppComponent {
  private readonly destroyRef = inject(DestroyRef);

  readonly operatorId = signal('TELLER-09');
  readonly selectedBranch = signal<'JKT' | 'SBY'>('JKT');
  readonly availableAccounts = computed(
    () => BRANCH_ACCOUNTS[this.selectedBranch()]
  );

  readonly activeAccount = linkedSignal<string[], string>({
    source: this.availableAccounts,
    computation: (accounts) => accounts[0] ?? '',
  });

  readonly branchSummary = computed(() => {
    const branch = this.selectedBranch();
    const operator = untracked(() => this.operatorId());
    return `${branch} (${this.availableAccounts().length} rekening) · Operator ${operator}`;
  });

  readonly cleanupCount = signal(0);

  constructor() {
    effect((onCleanup) => {
      const acc = this.activeAccount();
      const timer = setTimeout(() => {
        void acc;
      }, 100);
      onCleanup(() => {
        clearTimeout(timer);
        this.cleanupCount.update((c) => c + 1);
      });
    });

    this.destroyRef.onDestroy(() => {
      // Hook pembersihan eksplisit saat komponen dihancurkan
    });
  }

  switchBranch(branch: 'JKT' | 'SBY'): void {
    this.selectedBranch.set(branch);
  }
}
```

Mari kita bedah alur eksekusi baris demi baris dari komponen ini:

1. **Dependensi via `inject(DestroyRef)`:** `AppComponent` tidak memakai `constructor(private ...)` untuk DI. `DestroyRef` langsung di-inject sebagai field readonly sehingga `constructor()` bersih dan difokuskan murni untuk mendaftarkan `effect()` serta hook pembersihan di injection context.
2. **Komposisi state sumber → turunan → linked:** `selectedBranch` menjadi sumber tunggal kebenaran. `availableAccounts` menurunkan daftar rekening cabang secara murni lewat `computed()`. `activeAccount` memakai `linkedSignal` dengan `source: this.availableAccounts` sehingga otomatis mengembalikan elemen indeks ke-0 setiap kali cabang berganti, tetapi tetap bisa di-override manual melalui `activeAccount.set('101-0002-JKT')`.
3. **Pembacaan terisolasi di `branchSummary`:** Perhatikan bahwa `branchSummary` memanggil `this.selectedBranch()` dan `this.availableAccounts()` secara normal, namun membungkus `this.operatorId()` dengan `untracked()`. Jadi, apabila `operatorId` berubah di tengah sesi tanpa pergantian cabang, `branchSummary` tidak perlu dihitung ulang.
4. **Side effect ber-cleanup:** Di dalam `constructor()`, `effect((onCleanup) => ...)` membaca `this.activeAccount()`, menjadwalkan `setTimeout` selama 100 ms (mensimulasikan penundaan timer audit rekening aktif), lalu mendaftarkan `onCleanup` yang membatalkan timer tersebut dengan `clearTimeout(timer)`. Perhatikan baris `this.cleanupCount.update((c) => c + 1)`: penulisan signal di dalam `onCleanup` berjalan di luar tracking context effect sehingga berfungsi sebagai penghitung instrumentasi untuk verifikasi unit test pada lab ini. Di aplikasi produksi, hindari memutasi state domain bisnis di dalam `effect()` maupun `onCleanup` agar alur state tetap terpusat.
5. **Hook `destroyRef.onDestroy()`:** Baris ini menunjukkan tempat resmi mendaftarkan pembersihan resource tingkat komponen yang tidak terikat pada satu signal tertentu (seperti menutup `EventSource` atau melepas `ResizeObserver`).

Perhatikan pula dekorator `@Component`: tidak ada properti `standalone: true` karena mulai Angular 19–22 semua komponen sudah standalone secara default, dan `changeDetection: ChangeDetectionStrategy.OnPush` selaras dengan konfigurasi Zoneless.

### Langkah 3 · Memahami pengujian Zoneless di Vitest 5 (`app.component.spec.ts`)

Dalam lingkungan Zoneless, cara kita menulis unit test ikut berubah sedikit dibanding era `Zone.js`. Buka [`kode/src/app/app.component.spec.ts`](kode/src/app/app.component.spec.ts):

```ts
// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 03 — Reactivity, linkedSignal & effect onCleanup', () => {
  it('mereset activeAccount lewat linkedSignal saat cabang berubah dan menjalankan onCleanup', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    const active = fixture.nativeElement.querySelector('[data-testid="active-account"]');
    expect(active?.textContent).toContain('101-0001-JKT');

    fixture.componentInstance.activeAccount.set('101-0002-JKT');
    await fixture.whenStable();
    expect(active?.textContent).toContain('101-0002-JKT');

    fixture.componentInstance.switchBranch('SBY');
    await fixture.whenStable();
    expect(active?.textContent).toContain('202-0001-SBY');
    expect(fixture.componentInstance.cleanupCount()).toBeGreaterThanOrEqual(2);
  });
});
```

Ada tiga detail pengujian yang wajib Anda kuasai di sini:

- **Sertakan `provideZonelessChangeDetection()` di `TestBed`:** Agar perilaku penjadwalan `effect()` dan pembaruan view lokal di test identik dengan aplikasi produksi.
- **Gunakan `await fixture.whenStable()` alih-alih memanggil `fixture.detectChanges()` berulang kali:** Pada mode Zoneless, `whenStable()` menunggu siklus change detection lokal dan `effect()` selesai dieksekusi sesuai alur aslinya di browser, sekaligus menangkap bug jika ada state yang gagal menandai view kotor.
- **Verifikasi kontrak penuh `linkedSignal` dan `onCleanup`:** Test pertama kali memastikan nilai awal `'101-0001-JKT'`, meng-override manual menjadi `'101-0002-JKT'` (yang sudah memicu `onCleanup` #1 karena `activeAccount` berubah), lalu memindahkan cabang ke `'SBY'` sehingga `activeAccount` ter-reset ke `'202-0001-SBY'` (memicu `onCleanup` #2). Itulah mengapa asersi akhir memeriksa `cleanupCount() >= 2`.

### Menjalankan dan menguji

Pastikan lingkungan Anda memenuhi prasyarat Node.js `>= 26` dan pnpm `>= 10`. Buka PowerShell di direktori `kode/` lalu jalankan perintah berikut:

```powershell
cd 03-angular/bagian-1-fondasi-framework/03-reactivity-lifecycle-dan-side-effect/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` tidak hanya menjalankan `ng build`, `tsc --noEmit`, dan `ng test --no-watch --no-progress` pada folder `kode/`, melainkan juga memvalidasi keempat proyek di `solusi/latihan-1..4`, memeriksa header `// File: ...`, memastikan tidak ada UTF-8 BOM maupun byte NUL, mengecek keberadaan `pnpm-lock.yaml`, serta memverifikasi penggunaan `linkedSignal`, `onCleanup`, dan `DestroyRef` di `app.component.ts`. Keluaran yang diharapkan adalah:

```text
=== Menguji Modul 03 Angular 22 · Reactivity, linkedSignal & Side Effect ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] linkedSignal, untracked, effect onCleanup & DestroyRef terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 03 Angular).
```

---

## Konvensi & best practice production

Di lingkungan produksi perbankan seperti FinCore Portal, disiplin menggunakan primitif reaktif tidak kalah penting dibanding kebenaran logika bisnisnya. Tim Anda perlu menyepakati standar berikut saat menulis komponen dan service Angular 22.

> [!IMPORTANT]
> **Di production:** Jangan pernah menulis state aplikasi lain di dalam `effect()` jika hal tersebut bisa diekspresikan dengan `computed()` atau `linkedSignal()`. Gunakan `effect()` murni untuk menyinkronkan state Signals ke dunia luar (audit log, `localStorage`, DOM canvas, focus management, atau timer) dan selalu sertakan `onCleanup` bila efek tersebut membuat resource berumur panjang.

Beberapa konvensi praktis yang wajib ditegakkan pada code review:

1. **Pisahkan data mentah dari format tampilan dengan `computed()`.** Untuk seluruh angka finansial (aturan `BR-02`), simpan nominal sebagai integer Rupiah di dalam `signal<number>`, lalu format ke mata uang Indonesia lewat `computed()` menggunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`. Dengan pemisahan ini, kalkulasi saldo tetap presisi tanpa pembulatan floating-point sekaligus UI selalu terformat rapi.
2. **Saring PII sebelum menyentuh `effect()` untuk audit atau logging.** Pada aturan `BR-04` (kepatuhan UU PDP), jangan pernah mencetak nilai mentah NIK, nomor telepon, atau alamat nasabah ke console maupun layanan telemetri eksternal dari dalam `effect()`. Buat `computed()` terpisah yang menghasilkan versi ter-mask (`3171********0001`), lalu pastikan `effect()` hanya membaca sinyal versi ter-mask beserta ID operator dan `correlationId`.
3. **Berikan nama `signal` dan `computed` yang mendeskripsikan maknanya, bukan tipenya.** Hindari sufiks generik seperti `branchSignal` atau `summaryComputed`; gunakan `selectedBranch`, `availableAccounts`, `activeAccount`, dan `branchSummary`. Di template, pemanggilan `selectedBranch()` sudah sangat jelas menandakan bahwa nilai tersebut adalah Signal.
4. **Tetapkan batasan tanggung jawab `effect()` dan `DestroyRef`.** Satu `effect()` sebaiknya hanya mengurus satu side effect kohesif. Jangan menggabungkan penulisan `localStorage`, pengiriman log audit, dan manipulasi fokus DOM ke dalam satu blok `effect()` besar—karena perubahan pada dependensi salah satu tugas akan membatalkan dan menjalankan ulang seluruh tugas lainnya.
5. **Lindungi status maker-checker (`BR-01`) lewat `computed()` tunggal.** Aturan bahwa tombol persetujuan tidak boleh aktif apabila `currentUserId() === transactionMakerId()` harus dihitung dalam `computed()` seperti `canApprove`. Hindari menyimpan flag boolean terpisah `isApproveDisabled = signal(false)` yang di-update manual di beberapa method, karena satu jalur event yang terlupa bisa membuka celah dual control.
6. **Gunakan `equal` khusus secara hemat dan terukur.** Hanya tambahkan fungsi `equal` kustom pada `signal` atau `computed` bila profiling nyata menunjukkan komputasi ulang berlebih akibat objek wrapper baru. Pembandingan mendalam pada array ribuan baris justru bisa lebih lambat daripada membiarkan Angular me-render ulang bagian DOM kecil yang sudah sangat efisien.
7. **Pindahkan logika reaktif yang dapat dipakai ulang ke factory function atau service.** Seperti terlihat pada `solusi/latihan-1` hingga `latihan-3`, fungsi murni seperti `createLedgerMetrics()` dan `createBranchAccountSelector()` dapat diuji langsung di Vitest tanpa perlu membuat DOM dengan `TestBed`, sehingga umpan balik unit test berlangsung dalam hitungan milidetik.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membuka `setInterval`, `setTimeout`, `addEventListener`, atau langganan stream eksternal di dalam `effect()` tanpa mendaftarkan `onCleanup` akan menumpuk listener baru setiap kali Signal sumber berubah. Pada aplikasi operasional yang berjalan seharian seperti meja teller FinCore, kebocoran ini memicu lonjakan memori, request duplikat, dan catatan audit ganda untuk rekening yang sudah tidak lagi aktif.

Berikut empat anti-pattern yang paling sering muncul saat tim mulai mengadopsi Signals di Angular 22, lengkap dengan akibat dan perbaikannya.

### 1. Menjalankan timer atau listener di `effect()` tanpa `onCleanup`

**Kode salah:**

```ts
constructor() {
  effect(() => {
    const account = this.activeAccount();
    // Tidak ada pembatalan saat account berubah atau komponen dihancurkan
    setInterval(() => {
      console.info(`Heartbeat rekening ${account}`);
    }, 5_000);
  });
}
```

**Akibatnya:** Jika teller berpindah rekening sebanyak 20 kali dalam satu jam, 20 interval tetap aktif bersamaan di memori dan terus memancarkan heartbeat untuk 19 rekening lama—bahkan setelah teller keluar dari halaman tersebut.

**Kode benar:**

```ts
constructor() {
  effect((onCleanup) => {
    const account = this.activeAccount();
    const timerId = setInterval(() => {
      console.info(`Heartbeat rekening ${account}`);
    }, 5_000);

    onCleanup(() => {
      clearInterval(timerId);
    });
  });
}
```

Dengan `onCleanup`, interval lama langsung dibersihkan tepat sebelum interval untuk rekening baru dibuat, dan dibersihkan pula saat komponen dihancurkan.

### 2. Memakai `effect()` untuk menyinkronkan derived state yang bisa di-override

**Kode salah:**

```ts
readonly selectedBranch = signal<'JKT' | 'SBY'>('JKT');
readonly availableAccounts = computed(() => BRANCH_ACCOUNTS[this.selectedBranch()]);
readonly activeAccount = signal('101-0001-JKT');

constructor() {
  effect(() => {
    const accounts = this.availableAccounts();
    // Menulis state turunan secara manual lewat effect
    this.activeAccount.set(accounts[0] ?? '');
  });
}
```

**Akibatnya:** Tercipta jendela ketidakkonsistenan (glitch): ketika `selectedBranch` sudah berubah ke `'SBY'`, `activeAccount` masih sempat bernilai `'101-0001-JKT'` sebelum `effect()` dijadwalkan. Selain itu, kode ini memicu siklus pembaruan ekstra, rawan loop apabila dua `effect()` saling menulis, dan menyulitkan penelusuran bug.

**Kode benar:**

```ts
readonly selectedBranch = signal<'JKT' | 'SBY'>('JKT');
readonly availableAccounts = computed(() => BRANCH_ACCOUNTS[this.selectedBranch()]);
readonly activeAccount = linkedSignal<string[], string>({
  source: this.availableAccounts,
  computation: (accounts) => accounts[0] ?? '',
});
```

`linkedSignal` menjamin nilai selalu konsisten secara sinkron tepat saat `availableAccounts` berubah, sambil tetap mengizinkan teller memanggil `activeAccount.set('101-0002-JKT')`.

### 3. Memutasi array atau objek di tempat (in-place mutation)

**Kode salah:**

```ts
readonly ledgerEntries = signal<number[]>([100_000, 250_000]);

addEntry(amount: number): void {
  const list = this.ledgerEntries();
  list.push(amount); // Referensi array tidak berubah
  this.ledgerEntries.set(list);
}
```

**Akibatnya:** Karena `Object.is(list, list)` bernilai `true`, Angular menyimpulkan signal tidak berubah. `computed()` total nominal dan template `OnPush` tidak akan pernah di-render ulang sehingga teller melihat saldo yang tidak bertambah setelah memasukkan mutasi baru.

**Kode benar:**

```ts
readonly ledgerEntries = signal<readonly number[]>([100_000, 250_000]);

addEntry(amount: number): void {
  this.ledgerEntries.update((list) => [...list, amount]);
}
```

Tipe `readonly number[]` juga membuat TypeScript 6 memblokir pemanggilan `.push()` secara tidak sengaja pada waktu kompilasi.

### 4. Membaca signal metadata secara reaktif di tempat yang tidak seharusnya

**Kode salah:**

```ts
const auditSnapshot = computed(() => {
  // Setiap kali operatorId berubah (mis. rotasi label sesi),
  // snapshot nominal historis ikut dihitung ulang secara tidak perlu
  return `${this.operatorId()}:${this.amount()}`;
});
```

**Akibatnya:** Bila `auditSnapshot` dikonsumsi oleh komponen berat atau memicu logging di hilir, perubahan metadata yang seharusnya pasif (seperti ID operator, label bahasa, atau counter internal) ikut menyalakan ulang rantai komputasi dan menyumbang noisy audit log.

**Kode benar:**

```ts
const auditSnapshot = computed(() => {
  const amount = this.amount();
  const operator = untracked(() => this.operatorId());
  return `${operator}:${amount}`;
});
```

Dengan `untracked()`, grafik dependensi hanya bereaksi pada `this.amount()`—persis seperti pola pada `branchSummary` di `app.component.ts` dan Latihan 3.

---

## Di dunia nyata

Bayangkan operasional harian di kantor cabang **Bank Nusantara Digital** (bank fiktif edukasi) menggunakan **FinCore Portal** di `fincore.test`. Seorang supervisor dengan akun `spv.budi@fincore.test` bertugas mengawasi antrean transaksi koreksi di beberapa cabang regional sekaligus—Jakarta (`JKT`), Surabaya (`SBY`), dan Bandung (`BDG`).

Pada jam sibuk penyelesaian akhir hari, supervisor berpindah antar-cabang puluhan kali dalam hitungan menit untuk meninjau daftar mutasi bernilai ratusan juta Rupiah. Ketika supervisor memilih cabang Jakarta, panel kanan memuat rekening operasional cabang tersebut (misalnya `101-0001-JKT` dan `101-0002-JKT`), menghitung total antrean pending dalam integer Rupiah yang diformat via `Intl.NumberFormat('id-ID', ...)` (contoh: `Rp 125.000.000`), mengevaluasi kelayakan persetujuan maker-checker (`BR-01`) sehingga transaksi yang dibuat oleh `spv.budi@fincore.test` sendiri otomatis terkunci, dan menyalakan timer audit berdurasi singkat untuk mengirim jejak pembacaan layar ke endpoint internal `https://api.fincore.test/audit/view-session` dengan NIK nasabah yang sudah di-mask sesuai `BR-04` (`3171********0001`).

Tanpa `linkedSignal()`, setiap perpindahan cepat dari `JKT` ke `SBY` pernah menciptakan masalah klasik yang sangat sulit direproduksi di mesin pengembang: panel ringkasan sudah bertuliskan cabang Surabaya, sementara dropdown rekening aktif masih menyimpan kode rekening Jakarta selama satu siklus asinkron, dan timer audit yang tidak di-cleanup sempat menembakkan catatan akses untuk kombinasi cabang Surabaya dan rekening Jakarta. Dengan menerapkan arsitektur yang kita pelajari di modul ini—`availableAccounts` sebagai `computed()`, `activeAccount` sebagai `linkedSignal()`, `branchSummary` dengan `untracked()` untuk metadata operator, serta `effect()` ber-`onCleanup` dan `DestroyRef`—kelas bug tersebut hilang secara struktural karena state invalid tidak mungkin pernah terbentuk.

---

## Latihan

Seluruh latihan mandiri memiliki paket proyek dan pengujian otomatis Vitest 5 sendiri di bawah folder `solusi/`. Anda dapat membuat implementasi terlebih dahulu di proyek latihan terpisah atau memeriksa struktur serta menguji kunci jawaban dengan `pnpm test` di masing-masing subfolder.

1. **`[Dasar]` Latihan 1 — State Turunan `computed()` Saldo Cabang (`solusi/latihan-1/`):**  
   Implementasikan fungsi `createLedgerMetrics(initialAmounts: number[])` di `src/ledger-metrics.ts` menggunakan `signal()` dan `computed()` untuk mengembalikan `{ amounts, count, totalIdr }`. Pastikan penambahan nominal baru melalui `amounts.update(...)` otomatis memperbarui `count()` dan `totalIdr()` tanpa kalkulasi manual.
   - *Kriteria selesai:* `createLedgerMetrics([100000, 250000])` mengembalikan `count() === 2` dan `totalIdr() === 350000`, setelah `amounts.update((list) => [...list, 50000])` nilai `totalIdr()` menjadi `400000`, serta `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-1/`.

2. **`[Dasar]` Latihan 2 — Reset Otomatis via `linkedSignal()` (`solusi/latihan-2/`):**  
   Buat fungsi `createBranchAccountSelector()` di `src/branch-selector.ts` dengan cabang `'JKT' | 'BDG'` (daftar rekening `JKT-01`/`JKT-02` dan `BDG-01`/`BDG-02`). Gunakan `computed()` untuk daftar opsi dan `linkedSignal()` untuk `selectedAccount` agar rekening otomatis kembali ke indeks ke-0 saat cabang berganti, tetapi tetap bisa diubah manual oleh teller.
   - *Kriteria selesai:* `selectedAccount()` berawal di `'JKT-01'`, dapat di-override via `selectedAccount.set('JKT-02')`, otomatis ter-reset ke `'BDG-01'` saat `branch.set('BDG')`, dan `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-2/`.

3. **`[Menengah]` Latihan 3 — Pembacaan Non-Reaktif dengan `untracked()` (`solusi/latihan-3/`):**  
   Tulis utilitas `buildAuditSnapshot(amount: Signal<number>, operator: Signal<string>)` di `src/untracked-audit.ts` yang mengembalikan `computed()` berformat `${op}:${amt}`. Gunakan `untracked()` saat membaca `operator()` sehingga perubahan operator semata tidak memicu komputasi ulang snapshot.
   - *Kriteria selesai:* dengan nilai awal `amount = 1000` dan `operator = 'OP-1'`, snapshot mengembalikan `'OP-1:1000'`; setelah `operator.set('OP-2')`, pembacaan snapshot tetap mengembalikan `'OP-1:1000'`; setelah `amount.set(2000)`, snapshot berubah menjadi `'OP-2:2000'`; serta `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-3/`.

4. **`[Tantangan]` Latihan 4 — Detektor Anti-Pattern Lifecycle Lama (`solusi/latihan-4/`):**  
   Buat fungsi `hasLegacyLifecycleHook(source: string): boolean` di `src/legacy-lifecycle.ts` yang dapat dipakai pada script pemeriksaan kode CI untuk mendeteksi pemakaian `ngOnChanges`, `ngDoCheck`, atau `markForCheck` secara akurat dengan batas kata regex (`\b`).
   - *Kriteria selesai:* `hasLegacyLifecycleHook('ngOnChanges() {}')` dan `hasLegacyLifecycleHook('this.cdr.markForCheck();')` mengembalikan `true`, sedangkan `hasLegacyLifecycleHook('readonly x = computed(() => 1);')` mengembalikan `false`, serta `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-4/`.

---

## Ringkasan

- Grafik reaktivitas Angular 22 memakai algoritma **push-pull**: pembaruan sumber mendorong tanda kotor ringan, sedangkan evaluasi ulang `computed()` ditarik secara lazy, di-memoize, dan bebas glitch (termasuk pada *diamond problem*).
- Gunakan **`signal()`** untuk state sumber yang selalu diperbarui secara immutable, dan **`computed()`** untuk derived state murni tanpa efek samping maupun penulisan state lain.
- Gunakan **`linkedSignal()`** ketika Anda membutuhkan state turunan yang otomatis ter-reset saat sumber berubah namun tetap dapat di-override manual oleh pengguna; bentuk objek dengan `previous` berguna untuk mempertahankan pilihan yang masih valid.
- Gunakan **`untracked()`** secara presisi untuk membaca nilai terkini suatu signal tanpa mendaftarkannya sebagai edge ketergantungan reaktif pada `computed()` atau `effect()`.
- Batasi **`effect()`** untuk sinkronisasi satu arah ke dunia luar, dan selalu daftarkan fungsi pembatalan melalui **`onCleanup`** agar timer maupun listener tidak menumpuk saat nilai berubah atau komponen dihancurkan.
- Manfaatkan **`DestroyRef`** dan **`takeUntilDestroyed()`** untuk pembersihan resource tingkat komponen dan fungsi helper yang komposabel, menggantikan boilerplate `OnDestroy` dan `Subject` `destroy$`.
- Pada pengujian Zoneless di **Vitest 5**, selalu sediakan `provideZonelessChangeDetection()` di `TestBed` dan tunggu stabilitas siklus dengan `await fixture.whenStable()`.

---

## Referensi resmi

- [Angular Docs: Signals Overview](https://angular.dev/guide/signals)
- [Angular Docs: Dependent state with `linkedSignal`](https://angular.dev/guide/signals/linked-signal)
- [Angular Docs: Effects](https://angular.dev/guide/signals#effects)
- [Angular Docs: Angular without ZoneJS (Zoneless)](https://angular.dev/guide/zoneless)
- [Angular API Reference: `DestroyRef`](https://angular.dev/api/core/DestroyRef)
- [MDN Web Docs: `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)
- [Vitest Documentation](https://vitest.dev/guide/)

---

## Checkpoint capstone

Checklist kontribusi Modul 03 pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md):

- [x] State portal FinCore memakai `signal()`, `computed()`, `linkedSignal()`, serta `DestroyRef` tanpa `Zone.js` (`provideZonelessChangeDetection()`).
- [x] Efek timer audit memakai `effect((onCleanup) => ...)` agar perubahan cabang/rekening tidak menimbulkan kebocoran resource maupun catatan audit basi.
- [ ] Integrasikan `linkedSignal()` untuk menjaga konsistensi filter cabang dan rekening terpilih pada layar pencarian nasabah CIF di portal utama Milestone M1.
- [ ] Terapkan detektor `hasLegacyLifecycleHook` pada pipeline pemeriksaan lokal agar modul baru Milestone M1 tetap bersih dari `ngOnChanges`, `ngDoCheck`, dan `markForCheck()`.

---

**Navigasi:** [← Modul 02: Komponen, Komposisi & Control Flow](../02-komponen-komposisi-dan-control-flow/README.md) · [Modul 04: Dependency Sharing & Code Reuse →](../04-dependency-sharing-dan-code-reuse/README.md) · [Silabus](../../../SILABUS.md)
