# Modul 01 · Anatomi Project & Mental Model Rendering

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam  
> **Prasyarat:** Menguasai TypeScript strict (Modul F01–F06) serta arsitektur web dasar.

Modul ini membedah struktur project **Angular 22** modern (`angular.json`, `tsconfig.json` TypeScript 6.0, `src/main.ts`, `src/app/app.config.ts`) beserta mekanisme kompilasi [AOT](../../../05-lampiran/glosarium.md#aot) dan [Standalone component](../../../05-lampiran/glosarium.md#standalone-component) sebagai default tanpa `NgModule`. Kita juga membangun mental model [Signals](../../../05-lampiran/glosarium.md#signal) yang dipadukan dengan mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) [change detection](../../../05-lampiran/glosarium.md#change-detection) dan `ChangeDetectionStrategy.OnPush` agar portal operasional perbankan FinCore tampil cepat, dapat diprediksi, dan mudah diaudit.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Menjelaskan** peran dan hubungan setiap berkas inti project Angular 22 (`package.json`, `angular.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.spec.json`, `src/index.html`, `src/main.ts`, dan `src/app/app.config.ts`) pada saat development, build produksi, dan pengujian.
2. **Membedakan** arsitektur [Standalone component](../../../05-lampiran/glosarium.md#standalone-component) default Angular 22 dari pola legacy berbasis `NgModule`, serta mengidentifikasi implikasinya terhadap [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) dan pemeliharaan codebase.
3. **Mengonfigurasi** opsi compiler ketat TypeScript 6.0 (`strict: true`) bersama `angularCompilerOptions.strictTemplates: true` agar kesalahan tipe pada template HTML tertangkap sebelum aplikasi di-deploy.
4. **Membuat** komponen reaktif berbasis `signal()` dan `computed()` dengan strategi `ChangeDetectionStrategy.OnPush` yang berjalan deterministik di mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) tanpa `Zone.js`.
5. **Menguji** pembaruan DOM berbasis Signals pada komponen Standalone menggunakan `TestBed`, `provideZonelessChangeDetection()`, dan Vitest 5 melalui builder `@angular/build:unit-test`.
6. **Men-debug** kegagalan pembaruan tampilan atau peringatan [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) yang muncul akibat mencampur mutasi properti biasa dengan mode Zoneless atau konfigurasi build yang keliru.

---

## Konsep

### Masalah yang diselesaikan

Sebelum memahami daftar file di sebuah repository Angular, kita perlu menjawab pertanyaan yang lebih mendasar: masalah teknis apa yang ingin diselesaikan oleh arsitektur Angular 22?

Pada aplikasi enterprise generasi lama seperti portal internal perbankan atau sistem ERP, ada tiga sumber kerumitan utama yang sering memperlambat tim. Pertama, **indirection deklarasi modul**: setiap komponen, directive, dan pipe harus didaftarkan ke sebuah `NgModule`. Saat membuka satu file komponen di halaman persetujuan transaksi, Anda tidak bisa langsung melihat dependency template yang tersedia tanpa melompat ke file modul lain. Pola ini juga meningkatkan risiko circular dependency dan menyulitkan proses [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking).

Kedua, **kesenjangan tipe antara TypeScript dan HTML**. Di banyak proyek besar, logika bisnis sudah memakai TypeScript strict, tetapi binding di template HTML masih rawan salah ketik nama properti, argumen event yang meleset, atau penanganan nilai `null`/`undefined` yang terlewat. Di domain operasional core banking seperti **FinCore Portal** (`*.fincore.test`), satu bug tampilan pada nominal mutasi atau status persetujuan maker-checker (`BR-01`) dapat mengganggu audit dan kepatuhan.

Ketiga, **biaya global change detection akibat monkey-patching**. Pada Angular klasik, `Zone.js` membungkus hampir semua API asinkron browser (`setTimeout`, `Promise`, `addEventListener`, `fetch`). Setiap kali callback selesai—termasuk timer yang tidak menyentuh UI—Angular memeriksa pohon komponen secara luas. Pada layar kasir atau supervisor cabang yang memuat banyak kartu ringkasan dan ratusan baris mutasi, pendekatan ini menambah overhead CPU, memperbesar bundle awal, dan mengotori stack trace error.

Angular 22 menyelesaikan ketiga persoalan tersebut melalui tiga pilar yang saling menguatkan: **Standalone sebagai default**, **AOT compiler dengan `strictTemplates`**, dan **Signals di atas runtime Zoneless**. Tanpa `NgModule`, komponen berdiri mandiri; dengan AOT ketat, kesalahan binding berhenti saat compile; dan dengan Signals + Zoneless, Angular hanya memperbarui simpul DOM yang bergantung pada data yang berubah.

### Anatomi project Angular 22 tanpa NgModule

Ketika Anda membuka sebuah project Angular 22 modern, struktur direktori terasa jauh lebih ramping dibanding versi era Angular 12–16. Tidak ada lagi `app.module.ts`, tidak ada `polyfills.ts` berisi `import 'zone.js'`, dan tidak ada file konfigurasi Karma/Jasmine (`karma.conf.js`). Setiap file memiliki tanggung jawab tunggal yang jelas dan dapat ditelusuri langsung dari titik masuk build hingga browser.

Di root project, **`package.json`** mendefinisikan dependency runtime yang ter-pin (`@angular/core`, `@angular/common`, `@angular/compiler`, `@angular/platform-browser`, `@angular/router`, `@angular/forms`, `rxjs`, `tslib`) serta tooling development (`@angular/build`, `@angular/cli`, `@angular/compiler-cli`, `typescript` 6.0, `vitest` 5, dan `jsdom`). Perhatikan bahwa proyek modern menggunakan `"type": "module"` sehingga seluruh skrip dan resolusi modul mengikuti standar [ESM](../../../05-lampiran/glosarium.md#esm). Pada file `package.json` modul ini, tidak terdapat paket `zone.js` sama sekali karena runtime sudah sepenuhnya Zoneless.

File **`angular.json`** bertindak sebagai peta orkestrasi Angular CLI. Di dalamnya, bagian `architect.build` menunjuk ke builder modern `@angular/build:application` yang memanfaatkan [esbuild](../../../05-lampiran/glosarium.md#esbuild) untuk bundling cepat, optimasi produksi, dan pengelolaan asset. Builder ini juga mendukung `budgets` untuk menegakkan batas ukuran JavaScript awal ([bundle budget](../../../05-lampiran/glosarium.md#bundle-budget)) secara otomatis setiap kali `ng build` dijalankan. Sementara itu, bagian `architect.serve` menggerakkan server development lokal, dan `architect.test` memakai `@angular/build:unit-test` yang terintegrasi langsung dengan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5. Satu detail kecil namun penting adalah properti `"prefix": "fc"` yang mengarahkan konvensi selector komponen di aplikasi FinCore agar selalu diawali `fc-` (misalnya `fc-root`), mencegah tabrakan nama dengan elemen HTML standar maupun Web Components pihak ketiga.

Di sisi konfigurasi TypeScript, Angular memisahkan konfigurasi menjadi tiga berkas yang saling mewarisi:

- **`tsconfig.json`**: menyimpan aturan dasar compiler TypeScript 6.0 (`strict: true`, `noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `isolatedModules`) serta opsi compiler Angular (`angularCompilerOptions`).
- **`tsconfig.app.json`**: memperluas `tsconfig.json` khusus untuk kode aplikasi di `src/**/*.ts` dengan mengecualikan berkas test (`src/**/*.spec.ts`) serta mengatur `"types": []` agar tipe global Node.js atau Vitest tidak bocor secara tidak sengaja ke bundle browser.
- **`tsconfig.spec.json`**: memperluas `tsconfig.json` khusus untuk pengujian unit dengan mengaktifkan `"types": ["vitest/globals"]` dan mencakup `src/**/*.spec.ts` serta `src/**/*.d.ts`.

Di dalam folder `src/`, titik awal yang dibuka browser adalah **`src/index.html`**. Berkas HTML ini minimal namun krusial karena memuat tag root `<fc-root></fc-root>`, `<base href="/" />` untuk resolusi path relative dan router, serta atribut `lang="id"` agar screen reader memproses pelafalan bahasa Indonesia dengan benar. Gaya global ringan berada di `src/styles.css`. Eksekusi JavaScript aplikasi dimulai dari **`src/main.ts`**, yang memanggil `bootstrapApplication(AppComponent, appConfig)` dari `@angular/platform-browser`. Tidak ada lagi pemanggilan `platformBrowserDynamic().bootstrapModule(AppModule)` yang dulu mewajibkan runtime compiler di browser.

Terakhir, folder `src/app/` memisahkan **konfigurasi tingkat aplikasi** dari **komponen UI akar**. Berkas `src/app/app.config.ts` mengekspor objek bertipe `ApplicationConfig` berisi daftar provider global seperti `provideZonelessChangeDetection()`. Di modul berikutnya, konfigurasi seperti routing (`provideRouter`), klien HTTP (`provideHttpClient`), dan interceptors autentikasi semuanya didaftarkan di array `providers` yang sama. Pemisahan ini memudahkan pengujian dan membuat konfigurasi aplikasi tetap deklaratif, terbaca, dan ramah terhadap [dependency injection](../../../05-lampiran/glosarium.md#dependency-injection).

### Compiler AOT, TypeScript 6.0, dan strictTemplates

Kenapa Angular bersikeras menggunakan **Ahead-of-Time ([AOT](../../../05-lampiran/glosarium.md#aot)) compilation** alih-alih mem-parse template HTML langsung di browser saat aplikasi dijalankan?

Ada tiga alasan teknis utama. Pertama, **performa awal ([LCP](../../../05-lampiran/glosarium.md#lcp))**. Tanpa AOT, browser harus mengunduh Angular template compiler bersama kode aplikasi, lalu mem-parse setiap string template HTML menjadi instruksi JavaScript di sisi klien sebelum piksel pertama dapat digambar. Dengan AOT, seluruh konversi template HTML menjadi instruksi DOM yang ringkas (`ɵɵelementStart`, `ɵɵtextInterpolate`, dan sejenisnya) terjadi sekali saja saat `ng build`. Hasilnya, paket `@angular/compiler` tidak perlu ikut dikirim ke browser dalam build produksi, sehingga ukuran unduhan turun drastis dan main thread browser tidak terbebani proses kompilasi.

Kedua, **keamanan bawaan terhadap [XSS](../../../05-lampiran/glosarium.md#xss)**. Karena template dianalisis dan diubah menjadi fungsi pembuatan node DOM terstruktur pada waktu build, Angular tidak menyuntikkan HTML mentah secara sembarangan. Ekspresi interpolasi seperti `{{ branchCode() }}` otomatis diperlakukan sebagai teks murni, sedangkan binding atribut atau properti tertentu melewati sanitasi bawaan [DomSanitizer](../../../05-lampiran/glosarium.md#dom-sanitizer).

Ketiga, **verifikasi tipe menyeluruh dengan `strictTemplates: true`**. Saat opsi ini aktif di `angularCompilerOptions`, Angular compiler membangkitkan blok type-check virtual dari setiap template HTML lalu menyerahkannya kepada TypeScript 6.0. Artinya, setiap ekspresi di `{{ ... }}`, property binding `[disabled]="..."`, hingga event binding `(click)="..."` diperiksa secara statis sebelum kode berjalan. Mari kita lihat contohnya:

```ts
// Ilustrasi konseptual: strictTemplates menangkap salah ketik di waktu build
@Component({
  selector: 'fc-branch-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span>{{ branchCod() }}</span>
  `,
})
export class BranchBadgeComponent {
  readonly branchCode = signal('JKT-01');
}
```

Tanpa `strictTemplates: true`, salah ketik `branchCod()` berpotensi lolos dari TypeScript dan baru muncul sebagai teks kosong di layar cabang. Dengan `strictTemplates: true`, `strictInjectionParameters: true`, dan `strictInputAccessModifiers: true`, compiler langsung menolak build dan menunjuk simbol yang salah. Pada **FinCore Portal**, prinsip fail-fast seperti ini menjadi jaring pengaman pertama sebelum unit test dan code review.

### Mental model Signals dan graf reaktivitas

Jika AOT menyiapkan instruksi DOM yang efisien, maka **[Signals](../../../05-lampiran/glosarium.md#signal)** menentukan *kapan* dan *di mana* instruksi DOM tersebut perlu dijalankan kembali.

Mental model paling akurat untuk Signal adalah sebuah **sel reaktif di dalam spreadsheet**. Bayangkan sel `A1` menyimpan jumlah antrean aktif di cabang (`activeQueue`), lalu sel `B1` berisi rumus `=IF(A1>=5, "Padat", "Normal")` (`queueLabel`). Selama nilai `A1` tidak berubah, `B1` tidak perlu dihitung ulang. Begitu `A1` berubah dari `3` menjadi `5`, sistem mengetahui secara persis bahwa `B1` dan tampilan layar yang membaca `B1` bergantung pada `A1`, sehingga hanya simpul-simpul yang terdampak saja yang diberi tanda untuk diperbarui.

Di `@angular/core`, dua primitif dasar yang langsung Anda pakai pada Modul 01 adalah:

- **`signal(initialValue)`**: menciptakan writable signal yang menyimpan state UI. Anda membaca nilainya dengan memanggilnya seperti fungsi (`this.activeQueue()`), mengganti nilainya secara langsung dengan `set(nextValue)`, atau menurunkan nilai baru dari nilai sebelumnya memakai `update((prev) => prev + 1)`.
- **`computed(() => ...)`**: menciptakan read-only [derived state](../../../05-lampiran/glosarium.md#derived-state) yang melacak secara otomatis seluruh signal yang dibaca selama eksekusi callback-nya. Nilai `computed()` bersifat **lazy** (baru dihitung saat dibaca) dan **memoized** (hasilnya di-cache selama tidak ada dependensi yang berubah).

Satu karakteristik penting `signal()` adalah **pemeriksaan kesetaraan nilai** (default memakai `Object.is`). Bila Anda memanggil `activeQueue.set(3)` saat nilainya sudah `3`, Angular tidak menandai konsumennya sebagai dirty dan tidak memicu update view. Untuk objek atau array di dalam signal, terapkan prinsip [immutability](../../../05-lampiran/glosarium.md#immutability): buat referensi baru lewat spread atau metode non-mutatif agar perbandingan referensi tetap akurat.

```ts
// Ilustrasi konseptual: derived state dengan computed dan pembaruan immutable
const amountIdr = signal(2_500_000);
const formatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});
const formattedAmount = computed(() => formatter.format(amountIdr()));
```

Mengapa Angular memodelkan pembacaan signal sebagai pemanggilan fungsi `activeQueue()` alih-alih properti biasa? Karena pemanggilan fungsi memungkinkan runtime merekam ketergantungan secara **dinamis dan otomatis**. Saat template atau `computed()` menjalankan `this.activeQueue()`, signal tersebut mencatat active consumer-nya di graf reaktif sehingga Anda tidak perlu menulis array dependensi manual yang rawan basi. Jika sebuah `computed()` memiliki cabang `if (isHighPriority()) return urgentCount(); else return normalCount();`, perubahan pada `normalCount()` tidak memaksa kalkulasi ulang selama `isHighPriority()` bernilai `true`. Dynamic dependency tracking inilah yang menjaga penggunaan CPU tetap rendah pada UI padat.

### Zoneless change detection dan OnPush sebagai standar

Untuk memahami betapa besar perubahan mental model di Angular 22, kita perlu membandingkan cara kerja **change detection klasik berbasis `Zone.js`** dengan **change detection Zoneless**.

Pada arsitektur Angular klasik (`Zone.js`), aplikasi tidak tahu persis *state mana* yang berubah. `Zone.js` hanya tahu *bahwa ada suatu kode asinkron yang baru saja selesai berjalan*—misalnya sebuah `Promise` resolve, sebuah klik terjadi, atau `setTimeout` berakhir. Karena ketidaktahuan itu, `Zone.js` memberi tahu Angular untuk menjalankan pemeriksaan menyeluruh (mode `Default`/`Eager`) dari komponen akar ke seluruh pohon komponen anak, mengevaluasi ulang setiap ekspresi template demi mencari perbedaan antara nilai lama dan nilai baru. Pada aplikasi kompleks, strategi ini sering memicu ratusan evaluasi ulang yang sia-sia hanya karena satu event kecil seperti pergerakan mouse atau polling telemetri.

Pada arsitektur **Angular 22 Zoneless** (`provideZonelessChangeDetection()`), mekanisme monkey-patching global dihapus total. Angular hanya menjadwalkan siklus pembaruan DOM ketika ada **sinyal notifikasi eksplisit** yang memang relevan bagi tampilan, yaitu:

1. Nilai sebuah `signal` yang dibaca di dalam template berubah melalui `set()` atau `update()`.
2. Event listener yang terikat langsung di template komponen (misalnya `(click)="addTicket()"`) terpanggil.
3. Input komponen berubah (pada modul berikutnya memakai [signal input](../../../05-lampiran/glosarium.md#signal-input) `input()` / `input.required()`).
4. `AsyncPipe` menerima emisi baru atau developer memanggil `ChangeDetectorRef.markForCheck()` secara eksplisit saat berintegrasi dengan API eksternal non-signal.

Perhatikan peranan **`ChangeDetectionStrategy.OnPush`** bersama mode Zoneless. `OnPush` menegaskan kontrak bahwa sebuah komponen hanya diperiksa ulang ketika salah satu pemicu resmi di atas terjadi pada komponen tersebut atau jalurnya. Di Angular 22, kombinasi `provideZonelessChangeDetection()` + `OnPush` + `signal()` menciptakan targeted change detection: komponen sibling yang tidak membaca signal terkait tidak ikut dievaluasi ulang.

```mermaid
flowchart TB
    subgraph Legacy["Mode Klasik (Zone.js + Default)"]
        Z1["Async event / setTimeout / klik"] --> Z2["Zone.js monkey-patch"]
        Z2 --> Z3["Periksa seluruh pohon komponen"]
        Z3 --> Z4["Evaluasi ulang banyak template"]
    end

    subgraph Modern["Mode Modern (Zoneless + Signals + OnPush)"]
        M1["signal.update() / event template"] --> M2["Tandai konsumen signal (dirty)"]
        M2 --> M3["Scheduler Zoneless Angular"]
        M3 --> M4["Update terlokalisasi pada DOM terkait"]
    end
```

Selain mengurangi beban CPU browser, penghapusan `Zone.js` memberi tiga manfaat praktis yang langsung terasa oleh tim engineering FinCore:

- **Ukuran bundle awal lebih kecil:** tidak ada lagi biaya puluhan KB dari library `zone.js` beserta shim async-nya di bundle kritis, sehingga membantu menjaga anggaran performa dan metrik [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) seperti [INP](../../../05-lampiran/glosarium.md#inp).
- **Stack trace lebih bersih dan natif:** error di browser DevTools tidak lagi terkubur di dalam puluhan frame internal `ZoneDelegate.invokeTask`, sehingga root cause bug jauh lebih cepat ditemukan.
- **Kompatibilitas penuh dengan `async/await` modern:** `Zone.js` tidak dapat mem-patch native `async/await` tanpa downleveling ke Promise chain. Dengan Zoneless, output build langsung memanfaatkan target `ES2023`.

### Alur eksekusi dari HTML awal hingga update DOM

Untuk menyatukan semua konsep di atas, mari kita telusuri urutan eksekusi lengkap dari saat operator cabang membuka `https://portal.fincore.test` hingga menekan tombol `Tambah Antrean`:

```mermaid
flowchart LR
    A["src/index.html (fc-root)"] --> B["src/main.ts (bootstrapApplication)"]
    B --> C["app.config.ts (provideZonelessChangeDetection)"]
    C --> D["AppComponent (Standalone + OnPush)"]
    D --> E["AOT instructions + Signal read"]
    E --> F["Click addTicket() -> activeQueue.update()"]
    F --> G["computed queueLabel() & DOM update lokal"]
```

Saat dokumen dimuat, browser membaca `<fc-root></fc-root>` di `src/index.html` lalu menjalankan bundle hasil build AOT dari `src/main.ts`. `bootstrapApplication(AppComponent, appConfig)` membentuk environment injector akar memakai `appConfig`—tempat `provideZonelessChangeDetection()` terdaftar—dan me-render `AppComponent`. Pada render awal, instruksi AOT membaca `bankName()`, `branchCode()`, `activeQueue()`, dan `queueLabel()`, sehingga tampilan awal menampilkan `Cabang: JKT-01 · Antrean aktif: 3 (Normal)` sembari mendaftarkan dependensi view terhadap ketiga signal tersebut.

Saat tombol **Tambah Antrean** diklik, `(click)="addTicket()"` memanggil `this.activeQueue.update((n) => n + 1)`. Nilai `activeQueue` berubah menjadi `4` dan menandai `queueLabel` serta view sebagai dirty. Pada siklus mikro yang sama, scheduler Zoneless hanya memperbarui simpul teks di `<p data-testid="branch-summary">`. Pada klik kedua, `activeQueue` menjadi `5`, `queueLabel` beralih ke `'Padat'`, dan teks berubah menjadi `Antrean aktif: 5 (Padat)` tanpa me-render ulang `<h1>` atau `<button>`.

### Legacy Bridge Note

Dalam praktik industri di Indonesia—khususnya perbankan, multifinance, asuransi, dan BUMN—sangat besar kemungkinan Anda bergabung ke tim yang masih memelihara codebase Angular versi 14 hingga 18. Mengetahui cara menjembatani pola lama ke pola Angular 22 adalah keterampilan penting agar Anda bisa berkontribusi sejak hari pertama tanpa terjebak dorongan menulis ulang seluruh aplikasi sekaligus.

Berikut peta perbandingan ringkas antara pola legacy dan padanan modern Angular 22:

| Aspek | Pola Legacy (Angular v14–v18) | Pola Modern (Angular 22) |
|---|---|---|
| Organisasi modul | `NgModule` (`app.module.ts`, `declarations`) | [Standalone component](../../../05-lampiran/glosarium.md#standalone-component) default (`imports` per komponen) |
| Bootstrap aplikasi | `platformBrowserDynamic().bootstrapModule(AppModule)` | `bootstrapApplication(AppComponent, appConfig)` |
| Change detection | `Zone.js` di `polyfills` + strategi `Default` | `provideZonelessChangeDetection()` + `OnPush` + Signals |
| Control flow template | Structural directive `*ngIf`, `*ngFor`, `*ngSwitch` | Built-in control flow `@if`, `@for`, `@switch` |
| Input / Output komponen | Decorator `@Input()` / `@Output()` + `EventEmitter` | Fungsi `input()`, `input.required()`, `output()`, `model()` |
| Dependency injection | Parameter di `constructor(private svc: ApiService)` | Fungsi `inject(ApiService)` di field initializer |
| Unit test runner | Karma + Jasmine (browser launcher lambat) | Vitest 5 via `@angular/build:unit-test` |

Sebagai contoh konkret, codebase lama biasanya memiliki berkas `src/app/app.module.ts` seperti berikut:

```ts
// Pola legacy — hanya sebagai referensi migrasi, bukan untuk kode baru
@NgModule({
  declarations: [AppComponent],
  imports: [BrowserModule],
  bootstrap: [AppComponent],
})
export class AppModule {}
```

Strategi migrasi yang aman di production adalah **bertahap per fitur**. Anda dapat mengubah satu komponen daun menjadi Standalone (menghapusnya dari `declarations` di `NgModule` dan mengimpornya lewat `imports` di modul induk), memindahkan logika DI dari `constructor` ke `inject()`, lalu mengganti state lokal yang sering berubah menjadi `signal()` dan `computed()`. Untuk komponen baru yang dikerjakan tim hari ini, pastikan seluruhnya sudah langsung memakai pola Standalone + `OnPush` sehingga utang teknis legacy tidak bertambah. Setelah seluruh komponen bebas dari asumsi `Zone.js` dan menggunakan `OnPush` dengan disiplin, barulah Anda melepas polyfill `zone.js` dari `angular.json` dan `package.json`, lalu mengaktifkan `provideZonelessChangeDetection()` pada `app.config.ts`. Demikian pula untuk pengujian, proyek baru langsung memakai Vitest 5, sementara suite Karma/Jasmine lama bisa dimigrasikan secara bertahap per direktori fitur menggunakan skrip pengujian paralel di CI.

---

## Praktik

Pada bagian ini kita membedah kode lab nyata di folder [`kode/`](kode/README.md) langkah demi langkah. Semua potongan kode di bawah dikutip verbatim dari berkas proyek yang dijalankan oleh `uji.ps1`. Jangan lupa membuka berkas aslinya di editor agar Anda bisa melihat penyorotan sintaks dan diagnostik TypeScript 6.0 secara langsung.

### Langkah 1 · Memeriksa manifes dan konfigurasi workspace

Langkah pertama saat meninjau repository Angular baru adalah membaca `package.json` dan `angular.json`. Dari kedua berkas ini kita segera mengetahui versi framework, builder build/test, dan apakah aplikasi masih mengandalkan `Zone.js`.

Pada **`kode/package.json`**, seluruh paket inti Angular ter-pin pada versi `22.3.3` sementara CLI dan builder berada di `22.3.1`, TypeScript di `6.0.3`, dan Vitest di `5.1.2`. Perhatikan juga bahwa script `test` memakai `ng test --no-watch --no-progress` agar eksekusi pengujian selalu berhenti otomatis di CI maupun terminal lokal:

```json
{
  "name": "fincore-m01-anatomi-zoneless",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "ng serve",
    "build": "ng build",
    "typecheck": "tsc --noEmit",
    "test": "ng test --no-watch --no-progress"
  },
  "dependencies": {
    "@angular/common": "22.3.3",
    "@angular/compiler": "22.3.3",
    "@angular/core": "22.3.3",
    "@angular/forms": "22.3.3",
    "@angular/platform-browser": "22.3.3",
    "@angular/router": "22.3.3",
    "rxjs": "7.8.2",
    "tslib": "2.8.1"
  },
  "devDependencies": {
    "@angular/build": "22.3.1",
    "@angular/cli": "22.3.1",
    "@angular/compiler-cli": "22.3.3",
    "@types/node": "22.15.3",
    "jsdom": "26.1.0",
    "typescript": "6.0.3",
    "vitest": "5.1.2"
  }
}
```

Selanjutnya, periksa **`kode/angular.json`**. Di bagian `projects.fincore-m01`, terlihat jelas bahwa `prefix` adalah `"fc"`, builder build memakai `@angular/build:application`, dan `budgets` produksi memberi peringatan pada `500kB` serta menggagalkan build pada `1MB`. Bagian `test` langsung menunjuk ke `@angular/build:unit-test` dengan `tsConfig: "tsconfig.spec.json"`:

```json
{
  "$schema": "./node_modules/@angular/cli/lib/config/schema.json",
  "version": 1,
  "cli": {
    "analytics": false,
    "packageManager": "pnpm"
  },
  "newProjectRoot": "projects",
  "projects": {
    "fincore-m01": {
      "projectType": "application",
      "root": "",
      "sourceRoot": "src",
      "prefix": "fc",
      "architect": {
        "build": {
          "builder": "@angular/build:application",
          "options": {
            "browser": "src/main.ts",
            "tsConfig": "tsconfig.app.json",
            "assets": [],
            "styles": ["src/styles.css"]
          },
          "configurations": {
            "production": {
              "budgets": [
                {
                  "type": "initial",
                  "maximumWarning": "500kB",
                  "maximumError": "1MB"
                }
              ],
              "outputHashing": "all"
            },
            "development": {
              "optimization": false,
              "extractLicenses": false,
              "sourceMap": true
            }
          },
          "defaultConfiguration": "production"
        },
        "serve": {
          "builder": "@angular/build:dev-server",
          "configurations": {
            "production": {
              "buildTarget": "fincore-m01:build:production"
            },
            "development": {
              "buildTarget": "fincore-m01:build:development"
            }
          },
          "defaultConfiguration": "development"
        },
        "test": {
          "builder": "@angular/build:unit-test",
          "options": {
            "tsConfig": "tsconfig.spec.json"
          }
        }
      }
    }
  }
}
```

### Langkah 2 · Memeriksa konfigurasi TypeScript 6.0 dan AOT

Sekarang periksa berkas **`kode/tsconfig.json`**. Seluruh aturan keamanan tipe TypeScript dan Angular diaktifkan secara ketat sejak awal. Perhatikan kombinasi `target: "ES2023"` dengan `module: "preserve"` serta tiga flag `angularCompilerOptions` (`strictInjectionParameters`, `strictInputAccessModifiers`, dan `strictTemplates`):

```json
{
  "compileOnSave": false,
  "compilerOptions": {
    "strict": true,
    "noImplicitOverride": true,
    "noPropertyAccessFromIndexSignature": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "experimentalDecorators": true,
    "importHelpers": true,
    "target": "ES2023",
    "module": "preserve",
    "noEmit": true
  },
  "angularCompilerOptions": {
    "enableI18nLegacyMessageIdFormat": false,
    "strictInjectionParameters": true,
    "strictInputAccessModifiers": true,
    "strictTemplates": true
  }
}
```

Pemisahan cakupan kompilasi aplikasi dan test kemudian dilakukan pada **`kode/tsconfig.app.json`** dan **`kode/tsconfig.spec.json`**:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "outDir": "./out-tsc/app",
    "types": []
  },
  "include": ["src/**/*.ts"],
  "exclude": ["src/**/*.spec.ts"]
}
```

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "outDir": "./out-tsc/spec",
    "types": ["vitest/globals"]
  },
  "include": ["src/**/*.spec.ts", "src/**/*.d.ts"]
}
```

Desain pemisahan seperti ini menjaga agar helper atau tipe khusus pengujian (`describe`, `it`, `expect`) tidak pernah tersedia di dalam kode aplikasi `src/app/`. Jika ada developer yang tidak sengaja mengimpor utilitas test ke file produksi, `ng build` akan langsung menolaknya.

### Langkah 3 · Menelusuri titik masuk HTML, styles, dan bootstrap

Pada lapisan browser, **`kode/src/index.html`** hanya memuat kerangka HTML semantik minimal dan elemen `<fc-root></fc-root>` yang cocok dengan selector `AppComponent`:

```html
<!-- File: src/index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>FinCore Portal · Modul 01 Angular 22</title>
    <base href="/" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <fc-root></fc-root>
  </body>
</html>
```

Gaya global dasar didefinisikan di **`kode/src/styles.css`** menggunakan system font stack agar tidak memicu unduhan font eksternal pada lab awal:

```css
/* File: src/styles.css */
body {
  font-family: system-ui, -apple-system, sans-serif;
  margin: 0;
  padding: 1.5rem;
  color: #0f172a;
}
```

Titik masuk eksekusi JavaScript berada di **`kode/src/main.ts`**. Berkas ini sengaja dibuat sangat singkat—hanya memanggil `bootstrapApplication` dan meneruskan `AppComponent` beserta `appConfig`:

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
```

### Langkah 4 · Mengonfigurasi ApplicationConfig tanpa Zone.js

Provider tingkat aplikasi dikumpulkan di **`kode/src/app/app.config.ts`**. Perhatikan penggunaan `type ApplicationConfig` (type-only import) yang kompatibel penuh dengan `isolatedModules: true` di TypeScript 6.0, serta registrasi `provideZonelessChangeDetection()`:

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

Berkas inilah yang menjadi single source of truth untuk konfigurasi runtime aplikasi. Di aplikasi produksi FinCore nanti, `appConfig.providers` menampung `provideRouter(routes)`, `provideHttpClient(withInterceptors([...]))`, serta token domain melalui [InjectionToken](../../../05-lampiran/glosarium.md#injection-token).

### Langkah 5 · Membedah AppComponent berbasis Signals dan OnPush

Komponen akar **`kode/src/app/app.component.ts`** memperlihatkan empat karakteristik Angular 22 sekaligus: tidak menulis `standalone: true` secara berulang (karena sudah default), mengaktifkan `ChangeDetectionStrategy.OnPush`, menyimpan state UI memakai `signal()`, dan menurunkan label kepadatan antrean dengan `computed()`:

```ts
// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Portal · {{ bankName() }}</h1>
      <p data-testid="branch-summary">
        Cabang: {{ branchCode() }} · Antrean aktif: {{ activeQueue() }} ({{ queueLabel() }})
      </p>
      <button type="button" (click)="addTicket()">Tambah Antrean</button>
    </main>
  `,
})
export class AppComponent {
  readonly bankName = signal('Bank Nusantara Digital');
  readonly branchCode = signal('JKT-01');
  readonly activeQueue = signal(3);
  readonly queueLabel = computed(() =>
    this.activeQueue() >= 5 ? 'Padat' : 'Normal'
  );

  addTicket(): void {
    this.activeQueue.update((n) => n + 1);
  }
}
```

Perhatikan beberapa detail desain di sini. Pertama, seluruh properti signal diberi modifikator `readonly` sehingga referensi objek signal-nya tidak dapat ditimpa secara tidak sengaja oleh metode lain (`this.activeQueue = ...` akan ditolak compiler). Kedua, nilai `queueLabel` tidak disimpan sebagai signal terpisah yang harus di-update manual di dalam `addTicket()`, melainkan dihitung otomatis melalui `computed()`. Ketiga, atribut `data-testid="branch-summary"` memberi penanda stabil bagi pengujian tanpa mengikat test ke nama class CSS.

### Langkah 6 · Memverifikasi perilaku Zoneless dengan Vitest 5

Berkas pengujian **`kode/src/app/app.component.spec.ts`** menunjukkan cara menguji komponen Angular 22 secara Zoneless menggunakan `TestBed` dan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5. Perhatikan bahwa di dalam konfigurasi `TestBed`, kita ikut menyertakan `provideZonelessChangeDetection()`, lalu memakai `await fixture.whenStable()` alih-alih memanggil `fixture.detectChanges()` secara manual pada setiap pembaruan signal:

```ts
// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 01 — Anatomi Angular 22 & Zoneless Signals', () => {
  it('me-render portal FinCore dan memperbarui computed signal secara zoneless', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    const summary = fixture.nativeElement.querySelector('[data-testid="branch-summary"]');
    expect(summary?.textContent).toContain('JKT-01');
    expect(summary?.textContent).toContain('Normal');

    fixture.componentInstance.addTicket();
    fixture.componentInstance.addTicket();
    await fixture.whenStable();

    expect(summary?.textContent).toContain('Antrean aktif: 5 (Padat)');
  });
});
```

Penggunaan `await fixture.whenStable()` sangat penting karena mencerminkan perilaku nyata scheduler Zoneless di browser. Jika komponen tersebut secara tidak sengaja memakai mutasi properti biasa tanpa `signal()`, maka `await fixture.whenStable()` **tidak** akan memperbarui teks DOM dan pengujian langsung gagal—tepat seperti bug yang ingin kita cegah sebelum masuk ke environment staging maupun production.

### Menjalankan dan menguji

Buka PowerShell di folder `kode/` modul ini, pasang dependency bila belum ada, lalu jalankan unit test dan skrip verifikasi menyeluruh `uji.ps1`:

```powershell
Set-Location 03-angular\bagian-1-fondasi-framework\01-anatomi-project-dan-mental-model-rendering\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` memeriksa tujuh aspek sekaligus: versi Node.js (`>= 26`) dan pnpm (`>= 10`), build/typecheck/test pada `kode/`, typecheck/test pada `solusi/latihan-1..4`, kelengkapan header `File:`, kebebasan dari UTF-8 BOM serta byte NUL, keberadaan `pnpm-lock.yaml`, serta verifikasi pemakaian `provideZonelessChangeDetection` dan `ChangeDetectionStrategy.OnPush`. Keluaran yang diharapkan pada terminal adalah:

```text
=== Menguji Modul 01 Angular 22 · Anatomi Project & Zoneless Signals ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Standalone, OnPush & Zoneless Signals terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 01 Angular).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Aktifkan `strict: true` dan `strictTemplates: true` sejak hari pertama, pasangkan `ChangeDetectionStrategy.OnPush` bersama `provideZonelessChangeDetection()` di setiap aplikasi baru, dan jaga agar `budgets` bundle awal tetap aktif di CI sehingga lonjakan ukuran JavaScript akibat dependency berat langsung menghentikan merge sebelum mencapai server produksi.

### Disiplin konfigurasi compiler dan CI

Pada pipeline Continuous Integration (CI), jalankan tiga pemeriksaan terpisah secara berurutan: `pnpm run typecheck` (`tsc --noEmit`), `pnpm run build` (yang menjalankan compiler AOT + `strictTemplates` + pengecekan `budgets`), dan `pnpm test`. Mengapa kita perlu menjalankan `ng build` selain `tsc --noEmit`? Karena `tsc --noEmit` murni hanya memeriksa berkas `.ts`, sedangkan validasi template HTML via `strictTemplates` dan perhitungan ukuran bundle awal baru dijalankan oleh Angular compiler (`@angular/build:application`).

### Immutability dan kontrak readonly pada Signals

Selalu deklarasikan field signal sebagai `readonly` di dalam class komponen atau service (`readonly activeQueue = signal(3)`). Untuk data berbentuk objek atau array—misalnya daftar mutasi rekening atau status persetujuan—selalu hasilkan referensi baru di dalam `update()` agar deteksi perubahan tetap konsisten dan mudah di-debug. Gunakan `computed()` untuk semua nilai turunan (jumlah item, filter ringan, label status, atau format nominal uang), dan hindari menyimpan state duplikat yang harus disinkronkan secara manual.

### Konvensi penamaan, uang, dan data domain FinCore

Tetapkan satu `prefix` selector komponen per aplikasi di `angular.json`—pada capstone FinCore kita memakai `fc` (`fc-root`, `fc-branch-summary`, `fc-approval-badge`). Di level domain finansial, setiap nominal uang wajib disimpan dan dihitung sebagai **integer Rupiah** (tanpa floating-point desimal seperti `0.1 + 0.2`) dan diformat di layer tampilan memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`. Untuk semua contoh konfigurasi, mock API, dan data pengujian lokal, gunakan domain fiktif `*.fincore.test` (misalnya `api.fincore.test` dan `portal.fincore.test`) agar tidak pernah berbenturan dengan domain produksi asli.

### Kebersihan lingkungan pengujian

Pastikan seluruh unit test komponen menggunakan `provideZonelessChangeDetection()` yang sama persis dengan `app.config.ts`. Bila aplikasi produksi berjalan Zoneless tetapi suite pengujian masih membiarkan mode berbasis Zone atau mengandalkan `detectChanges()` manual untuk menyembunyikan missing signal, maka regresi reaktivitas akan lolos dari CI dan baru muncul di layar operator cabang.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Di mode Zoneless (`provideZonelessChangeDetection()`), mengubah properti class biasa seperti `this.activeQueue = this.activeQueue + 1` di dalam callback asinkron (`setTimeout`, `Promise`, atau respons jaringan) **tidak** akan memberi tahu Angular untuk memperbarui DOM. Selalu bungkus state UI yang berubah dengan `signal()` atau pemicu reaktif resmi lainnya.

### 1. Memutasi properti biasa di mode Zoneless

Kesalahan paling sering ketika developer bermigrasi dari Angular klasik ke Angular 22 adalah mempertahankan properti class non-signal untuk menyimpan state UI yang berubah setelah timer atau respons API kembali.

**Kode salah:**

```ts
// Anti-pattern: properti biasa tidak melacak konsumen DOM di mode Zoneless
export class BranchBannerComponent {
  activeQueue = 3;

  refreshLater(): void {
    setTimeout(() => {
      this.activeQueue += 1;
    }, 500);
  }
}
```

**Akibatnya:** Meskipun nilai `this.activeQueue` di memori sudah berubah menjadi `4`, tidak ada `Zone.js` yang memicu pemeriksaan global dan tidak ada Signal yang memberi tahu scheduler Zoneless. Teks di layar cabang FinCore tetap macet di angka `3` sampai kebetulan ada event klik lain di komponen tersebut.

**Kode benar:**

```ts
// Benar: state reaktif memakai signal sehingga DOM langsung diperbarui lokal
export class BranchBannerComponent {
  readonly activeQueue = signal(3);

  refreshLater(): void {
    setTimeout(() => {
      this.activeQueue.update((n) => n + 1);
    }, 500);
  }
}
```

### 2. Mematikan `strictTemplates` untuk "mempercepat" build

Sebagian tim tergoda menyetel `"strictTemplates": false` di `tsconfig.json` ketika menemukan error tipe pada template lama saat proses upgrade atau saat mengejar tenggat rilis.

**Kode salah:**

```json
{
  "angularCompilerOptions": {
    "strictTemplates": false
  }
}
```

**Akibatnya:** Salah ketik nama properti, pemanggilan signal tanpa tanda kurung `{{ activeQueue }}` (yang malah me-render string fungsi `[Signal: 3]` bukan angka `3`), atau pengiriman tipe `string` ke input bertipe `number` akan lolos build tanpa peringatan. Bug baru terungkap saat operator membuka layar transaksi di browser.

**Kode benar:**

```json
{
  "angularCompilerOptions": {
    "strictInjectionParameters": true,
    "strictInputAccessModifiers": true,
    "strictTemplates": true
  }
}
```

### 3. Menyalin derived state menggunakan `effect()`

Ketika mulai mengenal API Signals, banyak developer membawa kebiasaan lama dari React `useEffect` dengan menulis `effect()` hanya untuk menyinkronkan satu signal ke signal lain.

**Kode salah:**

```ts
// Anti-pattern: menyinkronkan derived state lewat effect()
export class QueueCardComponent {
  readonly activeQueue = signal(3);
  readonly queueLabel = signal('Normal');

  constructor() {
    effect(() => {
      this.queueLabel.set(this.activeQueue() >= 5 ? 'Padat' : 'Normal');
    });
  }
}
```

**Akibatnya:** Terjadi siklus pembaruan ekstra (glitch/double scheduling), risiko infinite loop saat dua effect saling menulis, serta potensi error runtime jika penulisan signal di dalam `effect()` melanggar aturan scheduler Angular. Padahal `queueLabel` sepenuhnya dapat diturunkan secara deterministik dari `activeQueue`.

**Kode benar:**

```ts
// Benar: gunakan computed() untuk derived state murni
export class QueueCardComponent {
  readonly activeQueue = signal(3);
  readonly queueLabel = computed(() =>
    this.activeQueue() >= 5 ? 'Padat' : 'Normal'
  );
}
```

### 4. Membiarkan `zone.js` atau pola `NgModule` masuk ke project baru

Pada beberapa tim, salin-tempel konfigurasi lama dari StackOverflow atau repository template lawas membuat `zone.js` kembali masuk ke `package.json` atau membuat komponen baru kembali didaftarkan ke `AppModule`.

**Kode salah:**

```ts
// Anti-pattern: membuat komponen baru sebagai non-standalone di Angular 22
@Component({
  selector: 'fc-summary-card',
  standalone: false,
  template: `<p>Ringkasan cabang</p>`,
})
export class SummaryCardComponent {}
```

**Akibatnya:** Komponen kehilangan kemandirian deklarasi, memperpanjang waktu onboarding engineer baru karena harus melacak `NgModule` pembungkus, menghambat [code splitting](../../../05-lampiran/glosarium.md#code-splitting) yang bersih per fitur, serta membuka peluang bundle membengkak karena dependensi yang ditarik bersama modul induk.

**Kode benar:**

```ts
// Benar: biarkan default standalone dan aktifkan OnPush secara eksplisit
@Component({
  selector: 'fc-summary-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>Ringkasan cabang</p>`,
})
export class SummaryCardComponent {}
```

---

## Di dunia nyata

Bayangkan sebuah skenario nyata pada pengembangan **FinCore Portal** (`portal.fincore.test`), portal operasional core banking dan ERP internal yang dipakai oleh customer service, teller, supervisor cabang, dan tim kepatuhan di ratusan kantor cabang. Dalam satu shift kerja, operator membuka layar ringkasan cabang yang memuat pencarian nasabah berdasarkan CIF, tabel mutasi harian dengan nilai integer Rupiah, antrean persetujuan **maker-checker (`BR-01`)** agar pembuat transaksi tidak pernah menyetujui pengajuannya sendiri, serta pencatatan **audit trail akses PII (`BR-04`)** sesuai prinsip [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

Perangkat workstation di banyak kantor cabang bukanlah laptop developer kelas atas; sering kali berupa desktop kantor berusia beberapa tahun dengan memori terbatas dan koneksi intranet antar-kota yang memiliki latensi menengah. Dalam konteks seperti ini, keputusan arsitektur fondasi pada Modul 01 memberikan dampak operasional yang terukur:

1. **Waktu muat awal terjaga oleh AOT dan bundle budget.** Dengan menghapus `Zone.js` dari bundle awal serta mengaktifkan `maximumWarning: "500kB"` dan `maximumError: "1MB"` di `angular.json`, tim engineering mencegah regresi ukuran bundle akibat library besar yang tidak sengaja ter-import secara global.
2. **Interaksi padat tetap responsif berkat Signals + OnPush.** Ketika operator cabang menyaring daftar mutasi atau memperbarui status satu pengajuan maker-checker (`BR-01`), scheduler Zoneless hanya memperbarui simpul DOM komponen yang membaca signal terkait, tanpa memeriksa ulang header navigasi, panel notifikasi audit (`BR-04`), atau baris tabel lain yang tidak berubah.
3. **Audit kualitas kode lebih cepat melalui `strictTemplates`.** Di lingkungan perbankan yang menuntut kepatuhan ketat, setiap salah ketik binding atau lupa memanggil signal pada layar nominal Rupiah langsung digagalkan pada tahap CI sebelum proses UAT dimulai.
4. **Kesiapan migrasi legacy tanpa menghentikan operasional.** Apabila salah satu modul ERP lama di bank masih berjalan di Angular berbasis `NgModule` dan `Zone.js`, pemahaman terhadap struktur modern dan *Legacy Bridge* memungkinkan tim membangun fitur baru di arsitektur Angular 22 sekaligus mengekstrak komponen legacy secara bertahap rute demi rute.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan implementasi referensinya tersedia pada subfolder nyata di `solusi/`. Kerjakan setiap latihan secara mandiri terlebih dahulu, lalu verifikasi hasilnya menggunakan perintah `pnpm test` di dalam masing-masing folder latihan atau lewat skrip `uji.ps1`.

1. **Latihan 1 — Validator Konfigurasi AOT (`solusi/latihan-1/`) `[Dasar]`**  
   Buat fungsi `auditTsConfigStrictness(cfg: AngularTsConfig): boolean` pada berkas `src/tsconfig-audit.ts` yang menerima objek konfigurasi TypeScript Angular dan mengembalikan `true` hanya apabila `compilerOptions.strict` dan `angularCompilerOptions.strictTemplates` keduanya bernilai `true`. Tambahkan uji pada `test/tsconfig-audit.test.ts` yang mencakup konfigurasi lengkap maupun konfigurasi yang belum mengaktifkan `strictTemplates`.
   - *Kriteria selesai:* `auditTsConfigStrictness` mengembalikan `true` ketika `strict: true` dan `strictTemplates: true`, mengembalikan `false` jika salah satu tidak aktif atau hilang, serta `pnpm test` di `solusi/latihan-1/` lulus tanpa error tipe TypeScript.

2. **Latihan 2 — Model State Portal Berbasis Signal (`solusi/latihan-2/`) `[Dasar]`**  
   Implementasikan factory function `createBranchCounter(initial = 0)` di `src/branch-counter.ts` menggunakan `signal()` dan `computed()` dari `@angular/core`. Fungsi ini harus mengembalikan `{ count, status, increment }`, di mana `status` menghasilkan `'Padat'` ketika `count() >= 5` dan `'Normal'` untuk nilai di bawahnya, sedangkan `increment()` menaikkan `count` sebesar satu memakai `update()`.
   - *Kriteria selesai:* Memanggil `createBranchCounter(4)` menghasilkan `status() === 'Normal'`, lalu setelah satu kali `increment()`, `count()` bernilai `5` dan `status()` otomatis berubah menjadi `'Padat'`, serta seluruh test di `solusi/latihan-2/` lulus.

3. **Latihan 3 — Detektor Legacy `NgModule` vs Standalone (`solusi/latihan-3/`) `[Menengah]`**  
   Tulis utilitas `classifyComponentSource(source: string): 'legacy-ngmodule' | 'standalone'` di `src/component-classifier.ts` untuk membantu audit migrasi codebase perbankan. Fungsi ini harus mengembalikan `'legacy-ngmodule'` jika source code mengandung decorator `@NgModule` atau deklarasi eksplisit `standalone: false`, dan mengembalikan `'standalone'` untuk komponen Angular 22 modern.
   - *Kriteria selesai:* `classifyComponentSource('@NgModule({ declarations: [] })')` dan input yang memuat `standalone: false` keduanya mengembalikan `'legacy-ngmodule'`, sementara komponen `@Component({ selector: "fc-card" })` mengembalikan `'standalone'`, serta `pnpm test` di `solusi/latihan-3/` lulus.

4. **Latihan 4 — Pemeriksa Anggaran Bundle Awal (`solusi/latihan-4/`) `[Tantangan]`**  
   Buat fungsi `checkInitialBudgetKb(actualKb: number, maxKb = 500): boolean` di `src/budget-check.ts` yang merepresentasikan guardrail CI untuk memastikan ukuran bundle awal aplikasi Angular Zoneless tetap valid (`> 0`) dan tidak melampaui ambang batas KB yang dikonfigurasi di `angular.json`.
   - *Kriteria selesai:* `checkInitialBudgetKb(210, 500)` mengembalikan `true`, `checkInitialBudgetKb(540, 500)` mengembalikan `false`, input tidak positif ditolak (`false`), serta `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4/` lulus.

---

## Ringkasan

- Angular 22 menjadikan [Standalone component](../../../05-lampiran/glosarium.md#standalone-component) sebagai standar dan melakukan bootstrap langsung dari `src/main.ts` via `bootstrapApplication(AppComponent, appConfig)` tanpa `NgModule`.
- Konfigurasi global seperti `provideZonelessChangeDetection()` dipusatkan di `src/app/app.config.ts`, sementara `tsconfig.app.json` dan `tsconfig.spec.json` mengisolasi cakupan tipe produksi dari pengujian.
- Compiler [AOT](../../../05-lampiran/glosarium.md#aot) mengompilasi template pada waktu build sehingga ukuran bundle lebih kecil, mencegah injeksi HTML mentah, dan memverifikasi binding melalui `strictTemplates: true` bersama TypeScript 6.0.
- [Signals](../../../05-lampiran/glosarium.md#signal) (`signal()`, `computed()`) membentuk graf reaktivitas otomatis dengan memoization dan pembaruan yang terlokalisasi tanpa daftar dependensi manual.
- Kombinasi `provideZonelessChangeDetection()` dan `ChangeDetectionStrategy.OnPush` menghilangkan monkey-patching `Zone.js`, menghasilkan stack trace lebih bersih serta performa UI yang stabil.
- Seluruh pengujian komponen wajib menyertakan `provideZonelessChangeDetection()` dan memakai `await fixture.whenStable()` dengan Vitest 5 agar bug reaktivitas langsung tertangkap di CI.
- Migrasi dari codebase legacy (`NgModule`, `Zone.js`, `*ngIf`/`*ngFor`, `@Input`/`@Output`, `constructor` DI, Karma/Jasmine) dilakukan secara bertahap per fitur tanpa menulis ulang seluruh aplikasi sekaligus.

---

## Referensi resmi

- [Angular Docs: Essentials & Standalone Components](https://angular.dev/essentials)
- [Angular Docs: Zoneless Change Detection](https://angular.dev/guide/zoneless)
- [Angular Docs: Template Type Checking (`strictTemplates`)](https://angular.dev/tools/cli/template-typecheck)
- [TypeScript Handbook: Compiler Options & Strict Mode](https://www.typescriptlang.org/tsconfig/)
- [Vitest Documentation: Guide](https://vitest.dev/guide/)

---

## Checkpoint capstone

- [x] Aplikasi Angular 22 (TypeScript 6.0, Standalone default, `OnPush`, Zoneless) dengan struktur portal FinCore siap pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).
- [ ] Seluruh konfigurasi `strict: true`, `strictTemplates: true`, dan `budgets` awal (`500kB` warning / `1MB` error) sudah terverifikasi lulus pada `pwsh -NoProfile -File .\uji.ps1`.
- [ ] Seluruh latihan di `solusi/latihan-1/` hingga `solusi/latihan-4/` telah dicoba secara mandiri dan lulus pengujian Vitest.

---

← [Bagian I: Fondasi Framework](../README.md) · [Modul 02: Komponen, Komposisi & Control Flow →](../02-komponen-komposisi-dan-control-flow/README.md) · [Silabus](../../../SILABUS.md)
