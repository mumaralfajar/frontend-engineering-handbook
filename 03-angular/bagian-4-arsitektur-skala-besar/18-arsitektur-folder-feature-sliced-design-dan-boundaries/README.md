# Modul 18 · Arsitektur Folder, Feature-Sliced Design & Boundaries

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam  
> **Prasyarat:** Menguasai DI `inject()`, lazy routing, SignalStore, dan testing (Modul 04–17).

Menata codebase enterprise **FinCore Portal** ke dalam batas modul yang tegas berdasarkan domain dan lapisan tanggung jawab (`feature`, `data-access`, `ui`, `util`), lalu menegakkan arah dependensi searah secara otomatis di CI melalui aturan `@nx/enforce-module-boundaries` dan skrip `lint:boundaries`. Anda juga akan menjaga disiplin [Barrel file](../../../05-lampiran/glosarium.md#barrel-file) agar terbebas dari [Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency), mempertahankan efektivitas [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking), serta memensiunkan `CoreModule` dan `SharedModule` legacy berbasis `NgModule`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Merancang** struktur workspace modular berbasis domain (`scope:*`) dan empat kategori lapisan (`feature`, `data-access`, `ui`, `util`) yang memisahkan alur bisnis portal perbankan FinCore sesuai prinsip [FSD](../../../05-lampiran/glosarium.md#fsd) dan taksonomi Nx.
2. **Mengonfigurasi** serta menjalankan penegakan batas modul otomatis melalui aturan `@nx/enforce-module-boundaries` dan skrip checker `lint:boundaries` di pipeline CI agar lapisan `util` dan `ui` tidak dapat meng-import `data-access` atau `feature`.
3. **Mendeteksi** dan mencegah [Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency) serta deep-import jalur relatif lintas domain dengan menerapkan disiplin public entrypoint dan [Barrel file](../../../05-lampiran/glosarium.md#barrel-file) yang ramping demi [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) optimal.
4. **Membedakan** trade-off jangka panjang antara penegakan batas ringan di repository Angular CLI standar versus migrasi penuh ke [Monorepo](../../../05-lampiran/glosarium.md#monorepo) Nx beserta dampak rebuild, ownership tim, dan isolasi aturan bisnis (`BR-01`, `BR-02`, `BR-04`).
5. **Memigrasikan** simbol-simbol dari `SharedModule` dan `CoreModule` legacy berbasis `NgModule` ke library [Standalone component](../../../05-lampiran/glosarium.md#standalone-component), service, dan fungsi murni yang terisolasi tanpa menghentikan pengiriman fitur harian.

---

## Konsep

### Masalah yang diselesaikan

Ketika sebuah aplikasi Angular baru dibuat untuk satu tim kecil, struktur folder berbasis *jenis teknis* seperti `src/app/components/`, `src/app/services/`, `src/app/models/`, dan `src/app/helpers/` terlihat rapi dan mudah dipahami. Masalahnya baru meledak ketika aplikasi tersebut tumbuh melewati puluhan rute, ratusan komponen, dan mulai dikerjakan oleh beberapa squad secara paralel. Pada portal operasional core banking seperti **FinCore Portal** (`*.fincore.test`), satu fitur transaksi transfer membutuhkan komponen tabel, badge nominal, validator batas otorisasi maker-checker (`BR-01`), pemformat Rupiah integer (`BR-02`), masking NIK sesuai UU PDP (`BR-04`), dan service antrean HTTP. Ketika semuanya dikelompokkan berdasarkan jenis teknis, perubahan pada satu alur bisnis memaksa developer melompat ke lima folder berbeda, sementara batas antara kode milik domain transfer, nasabah CIF, dan kepatuhan benar-benar lenyap.

Tanpa batas modul yang ditegakkan oleh mesin, developer di bawah tekanan rilis kerap mengambil jalan pintas seperti `../../../cif/services/cif-internal.service` langsung dari UI modul transfer. Kompilasi tetap hijau, tetapi enam bulan kemudian graf dependensi berubah menjadi *big ball of mud* dengan empat kerusakan mahal:

- **Blast radius perubahan tidak terprediksi.** Mengubah satu tipe internal pada layanan CIF bisa mematahkan layar persetujuan treasury atau form koreksi jurnal, sehingga tim kehilangan kepercayaan untuk melakukan refactoring.
- **Waktu build dan pengujian membengkak.** Karena hampir setiap modul terhubung secara transitif ke modul lain, perubahan satu baris CSS pada tombol kecil memaksa bundler mengompilasi ulang hampir seluruh aplikasi dan CI menjalankan seluruh test suite meski hanya satu domain yang berubah.
- **Isolasi pengujian runtuh.** Komponen UI sederhana seperti badge status tidak bisa diuji tanpa menyediakan stub `HttpClient`, router, atau store autentikasi karena secara tidak sengaja menarik service domain lewat jalur import berantai.
- **Kesiapan [Micro-Frontends](../../../05-lampiran/glosarium.md#micro-frontends) tertutup rapat.** Anda tidak dapat mengekstrak domain laporan atau modul persetujuan menjadi aplikasi remote yang di-deploy terpisah jika domain tersebut diam-diam bergantung pada state internal milik domain lain.

Inti arsitektur folder modern bukan estetika direktori, melainkan **mengendalikan arah ketergantungan dan biaya koordinasi antar-tim**. Sesuai Hukum Conway, struktur kode mencerminkan komunikasi organisasi. Dengan penegakan otomatis di CI, aturan arsitektur menjadi kontrak eksekusi yang langsung gagal saat dilanggar.

### Feature-Sliced Design vs taksonomi library Angular (Nx)

Di ekosistem frontend modern, ada dua kerangka mental paling matang untuk menata kode skala besar: [Feature-Sliced Design (FSD)](../../../05-lampiran/glosarium.md#fsd) dan **taksonomi library berbasis domain dari Nx** (`feature`, `data-access`, `ui`, `util`). Keduanya berangkat dari filosofi yang sama, yaitu mengombinasikan **pemisahan vertikal berdasarkan domain bisnis** (agar kode yang berubah bersama berada berdekatan) dengan **pemisahan horizontal berdasarkan tingkat abstraksi** (agar modul rendah tidak pernah bergantung pada modul tinggi).

Pada FSD klasik, seluruh aplikasi dibagi menjadi enam lapisan berjenjang dari paling konkret di atas hingga paling abstrak di bawah: `app → pages → widgets → features → entities → shared`. Setiap lapisan hanya boleh meng-import lapisan di bawahnya, dan di dalam satu lapisan, dua slice berbeda (misalnya `features/transfer-create` dan `features/cif-search`) tidak boleh saling meng-import secara bebas tanpa naik ke lapisan komposisi yang lebih tinggi. Selain itu, setiap slice wajib meng-export kontrak resminya melalui satu pintu publik (*Public API*).

Pada ekosistem Angular enterprise, terutama yang mengadopsi workspace Nx, enam lapisan FSD sering dipadatkan menjadi empat kategori library yang lebih selaras dengan mekanisme [Dependency injection](../../../05-lampiran/glosarium.md#dependency-injection), routing lazy, dan bundel Angular:

| Kategori Nx | Padanan terdekat di FSD | Tanggung jawab utama di FinCore | Dependensi yang diizinkan |
|---|---|---|---|
| `type:feature` | `pages`, `widgets`, sebagian `features` | Smart component per rute atau alur bisnis; mengorkestrasi router, `SignalStore`, dialog konfirmasi, dan menggabungkan UI presentasional. | `feature` (terbatas), `data-access`, `ui`, `util` |
| `type:data-access` | `entities` (model/API) dan bagian state `features` | Layanan HTTP, [ACL](../../../05-lampiran/glosarium.md#acl) pemetaan DTO, repository, `SignalStore` (`@ngrx/signals`), serta kontrak tipe state domain. | `data-access` (sesuai aturan `scope`), `util` |
| `type:ui` | `shared/ui` dan komponen presentasional per slice | Komponen murni tanpa efek samping jaringan, menerima data lewat [Signal input](../../../05-lampiran/glosarium.md#signal-input) (`input()`, `input.required()`) dan memancarkan event via `output()`. | `ui`, `util` |
| `type:util` | `shared/lib` dan konstanta domain | Fungsi murni (*pure functions*), validator sinkron, pemformat Rupiah (`BR-02`), masking NIK (`BR-04`), branded types, dan konstanta lintas lapisan. | `util` |

Mengapa banyak tim Angular memilih empat kategori ini dibanding enam lapisan FSD penuh? Karena pada Angular 22, komponen `Standalone` dan router `loadComponent` sudah secara alami memisahkan batas *route shell* dari *widget*, sementara banyak tim kesulitan mendebatkan apakah suatu komponen persetujuan masuk kategori `widget` atau `feature`. Empat kategori (`feature`, `data-access`, `ui`, `util`) menjaga batas keputusan tetap jernih: apakah ini merakit alur rute? Taruh di `feature`. Apakah ini berbicara ke backend atau menyimpan state domain? Taruh di `data-access`. Apakah ini hanya me-render tampilan dari input? Taruh di `ui`. Apakah ini fungsi murni atau tipe tanpa ketergantungan framework? Taruh di `util`.

Di dalam proyek nyata, kedua mental model tersebut justru saling melengkapi. Anda meminjam prinsip **Public API dan isolasi antar-slice** dari FSD, lalu menerapkan **tag `scope:*` dan `type:*`** khas Nx untuk menegakkan matriks dependensi di tingkat linter maupun skrip CI.

### Matriks tag `scope:*` dan `type:*` serta arah dependensi searah

Batas horizontal (`type:*`) saja belum cukup untuk portal core banking skala besar. Tanpa batas vertikal (`scope:*`), sebuah file `transfer/feature` bisa seenaknya meng-import `compliance/data-access` atau `cif/feature`, sehingga batas kepemilikan antar-squad kembali kabur. Dengan menggabungkan dua dimensi tag — `scope:<domain>` dan `type:<layer>` — graf dependensi FinCore berubah menjadi **Directed Acyclic Graph (DAG)** yang ketat dan dapat diaudit.

```mermaid
flowchart TB
    TF["transfer/feature (scope:transfer, type:feature)"]
    TD["transfer/data-access (scope:transfer, type:data-access)"]
    CF["cif/feature (scope:cif, type:feature)"]
    CD["cif/data-access (scope:cif, type:data-access)"]
    AF["approval/feature (scope:approval, type:feature)"]
    SU["shared/ui (scope:shared, type:ui)"]
    ST["shared/util (scope:shared, type:util)"]

    TF --> TD
    TF --> SU
    TF --> ST
    TD --> ST

    CF --> CD
    CF --> SU
    CF --> ST
    CD --> ST

    AF --> TD
    AF --> CD
    AF --> SU
    AF --> ST

    SU --> ST
```

Perhatikan tiga sifat penting dari diagram di atas. Pertama, semua panah hanya mengalir ke bawah menuju abstraksi yang lebih stabil (`feature → data-access / ui → util`). Tidak pernah ada panah dari `util` ke `ui`, atau dari `ui` ke `data-access`. Kedua, tidak ada satu pun panah bolak-balik yang membentuk siklus. Ketiga, lintas domain (`scope`) diatur secara eksplisit: `scope:transfer` tidak meng-import internal `scope:cif`, sedangkan `scope:approval` (alur dual control maker-checker `BR-01`) boleh mengonsumsi kontrak `data-access` dari domain yang memang harus ia setujui, karena sifat bisnisnya memang menjadi lapisan orkestrasi. Sementara itu, `scope:shared` bertindak sebagai fondasi netral yang sama sekali tidak boleh mengetahui keberadaan istilah bisnis `transfer`, `cif`, atau `approval`.

Dalam workspace Nx nyata, aturan ini ditulis secara deklaratif pada konfigurasi ESLint menggunakan rule `@nx/enforce-module-boundaries` (contoh konfigurasi konseptual — tidak berada di folder `kode/`):

```json
{
  "@nx/enforce-module-boundaries": [
    "error",
    {
      "enforceBuildableLibDependency": true,
      "allow": [],
      "depConstraints": [
        { "sourceTag": "type:feature", "onlyDependOnLibsWithTags": ["type:feature", "type:data-access", "type:ui", "type:util"] },
        { "sourceTag": "type:data-access", "onlyDependOnLibsWithTags": ["type:data-access", "type:util"] },
        { "sourceTag": "type:ui", "onlyDependOnLibsWithTags": ["type:ui", "type:util"] },
        { "sourceTag": "type:util", "onlyDependOnLibsWithTags": ["type:util"] },
        { "sourceTag": "scope:shared", "onlyDependOnLibsWithTags": ["scope:shared"] },
        { "sourceTag": "scope:transfer", "onlyDependOnLibsWithTags": ["scope:transfer", "scope:shared"] },
        { "sourceTag": "scope:cif", "onlyDependOnLibsWithTags": ["scope:cif", "scope:shared"] }
      ]
    }
  ]
}
```

Aturan `enforceBuildableLibDependency: true` penting jika Anda mem-build library secara independen untuk caching atau publikasi paket internal: sebuah library yang dapat di-build tidak boleh bergantung pada library non-buildable karena akan mematahkan grafik kompilasi. Di dalam repo FinCore ini, kita menerapkan logika matriks `type:*` yang sama persis menggunakan skrip Node.js mandiri `scripts/check-module-boundaries.mjs` agar proyek Angular CLI tetap ringan tanpa menarik seluruh dependensi plugin Nx.

### Disiplin barrel file, secondary entry point, dan tree-shaking

Salah satu ironi paling sering terjadi di proyek frontend yang sudah memakai folder rapi adalah kerusakan diam-diam akibat [Barrel file](../../../05-lampiran/glosarium.md#barrel-file) (`index.ts`). Pengembang membuat satu `src/app/libs/shared/index.ts` yang meng-export ulang seluruh isi `ui/`, `util/`, `pipes/`, `validators/`, dan `models/` demi mempersingkat satu baris `import`. Di permukaan ini terlihat bersih, tetapi bagi bundler berbasis [ESM](../../../05-lampiran/glosarium.md#esm) (seperti Application Builder Angular 22 berbasis esbuild), barrel raksasa menciptakan dua bencana teknis sekaligus:

1. **Pemicu [Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency) yang tersamar.** Bayangkan file `a.util.ts` meng-import satu tipe dari `../index.ts` (padahal sebenarnya tipe itu berasal dari `b.util.ts`), sementara `index.ts` juga meng-export ulang `a.util.ts`. Di mata runtime, terbentuk siklus `a.util.ts → index.ts → a.util.ts`. Pada Angular, siklus seperti ini dapat menyebabkan error runtime yang sangat membingungkan seperti `Cannot access '...' before initialization`, token [Dependency injection](../../../05-lampiran/glosarium.md#dependency-injection) bernilai `undefined`, atau decorator `@Component` gagal membaca metadata kelas.
2. **Penghambat [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) dan pembengkakan chunk lazy.** Ketika sebuah rute kecil hanya membutuhkan satu fungsi `formatRupiahBr02`, tetapi meng-import-nya lewat barrel raksasa yang juga meng-export komponen tabel berat, pipe kalender, atau helper ekspor CSV dengan *top-level side effect* (misalnya registrasi global atau pemanggilan `new Intl.DateTimeFormat(...)` yang tidak dianotasi murni), bundler terpaksa mempertahankan seluruh modul tersebut di dalam bundel. Akibatnya [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di `angular.json` melonjak merah dan waktu muat awal (LCP) memburuk.

Solusinya bukan melarang barrel file secara buta, melainkan menerapkan **disiplin public entrypoint ramping**:

- **Satu library, satu `index.ts` tipis** yang hanya meng-export kontrak publik resmi dari library tersebut — bukan *re-export* lintas folder induk (`shared/index.ts` yang membungkus `ui` dan `util` sekaligus).
- **Hindari import diri sendiri lewat barrel.** File di dalam `shared/ui/` yang membutuhkan file lain di `shared/ui/` harus memakai import relatif langsung satu level (misalnya `./badge-format.util`), bukan memutar lewat `../index`.
- **Gunakan *secondary entry point* untuk library besar.** Pada paket Angular (`ng-packagr`) atau workspace path mapping (`tsconfig.json`), pecah akses menjadi `@fincore/shared/ui/amount-badge` dan `@fincore/shared/util/rupiah` alih-alih satu pintu raksasa `@fincore/shared`. Setiap entry point menjadi unit independen untuk *tree-shaking*, *code splitting*, dan *incremental compilation*.
- **Pisahkan `import type`.** Dengan TypeScript 6.0 dan `isolatedModules: true`, selalu gunakan `import type { TransferItem }` agar tipe yang hanya dipakai saat kompilasi dihapus tuntas sebelum bundler membangun graf modul runtime.

Diagram berikut memperlihatkan kontras antara barrel raksasa yang menjebak siklus dengan public entrypoint ramping per library:

```mermaid
flowchart LR
    subgraph Bad["Anti-pattern: Barrel Raksasa"]
        direction TB
        F1["transfer-panel.ts"] --> B0["shared/index.ts"]
        B0 --> U1["amount-badge.ts"]
        B0 --> T1["heavy-chart.ts"]
        B0 --> R1["rupiah.util.ts"]
        U1 -.->|"siklus"| B0
    end

    subgraph Good["Disiplin: Secondary Entry Point"]
        direction TB
        F2["transfer-panel.ts"] --> EU["@fincore/shared-ui/amount-badge"]
        EU --> ER["@fincore/shared-util/rupiah"]
        F3["report-page.ts"] --> EC["@fincore/shared-ui/heavy-chart"]
    end
```

### Strategi pemecahan domain di Angular 22 (Signals, Zoneless, & DI)

Di Angular 22 yang berjalan secara default dalam mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dengan `ChangeDetectionStrategy.OnPush` dan [Signal](../../../05-lampiran/glosarium.md#signal), batas arsitektur folder berinteraksi langsung dengan batas reaktivitas dan cakupan [Dependency injection](../../../05-lampiran/glosarium.md#dependency-injection). Mari periksa bagaimana setiap lapisan memanfaatkan fitur Angular 22 secara idiom:

- **`type:util` sebaiknya sebebas mungkin dari `@angular/*`.** Jika sebuah fungsi seperti `formatRupiahBr02` atau validator batas transfer maker-checker (`BR-01`) ditulis sebagai TypeScript murni tanpa `@Injectable` atau `HttpClient`, fungsi tersebut bisa dipakai di browser, worker, server SSR, skrip validasi Node.js, bahkan diuji dengan Vitest dalam hitungan milidetik tanpa memanggil `TestBed`. Ini selaras dengan aturan `BR-02` yang menjamin kalkulasi nominal integer rupiah deterministik di mana pun ia dipanggil.
- **`type:ui` berpegang pada kontrak reaktif unidirectional.** Komponen di `shared/ui` atau `<domain>/ui` wajib menggunakan `input()`, `input.required()`, `computed()`, dan `output()`. Karena `OnPush` dan Zoneless hanya menjadwalkan render ulang ketika referensi Signal input berubah, komponen `type:ui` yang tidak menyuntikkan service global jauh lebih mudah diprediksi, bebas *hidden coupling*, dan aman di-render berulang kali pada tabel mutasi ribuan baris.
- **`type:data-access` mengelola satu sumber kebenaran dan batas keamanan.** Di lapisan ini Anda menempatkan `SignalStore` (`@ngrx/signals`), layanan antrean, `httpResource()`, atau fungsi pemetaan [ACL](../../../05-lampiran/glosarium.md#acl) yang menerjemahkan DTO backend menjadi model domain bertipe kuat. Untuk data sensitif seperti NIK (`BR-04`), fungsi masking dan aturan otorisasi diletakkan di batas `util` atau `data-access` sehingga komponen `ui` hanya menerima string yang sudah siap tampil secara aman. Di samping itu, pilih cakupan DI secara sadar: service yang harus hidup sebagai singleton lintas rute memakai `providedIn: 'root'`, sedangkan store sementara milik satu halaman (seperti draft form koreksi jurnal) dapat disediakan lewat `providers: [...]` di level rute `feature` agar otomatis dihancurkan saat operator berpindah halaman.
- **`type:feature` bertindak sebagai *composition root* lokal.** Komponen inilah yang menyuntikkan service/store dari `data-access`, meneruskan data Signal ke komponen `ui`, menangani event pengguna, dan memuat rute secara malas lewat `loadComponent` atau `loadChildren` untuk menjaga [Code splitting](../../../05-lampiran/glosarium.md#code-splitting).

### Trade-off: skrip boundary ringan vs Nx workspace penuh

Sebagai arsitek frontend, Anda perlu menghindari *cargo-cult engineering* — jangan otomatis memasang toolchain paling berat bila ukuran tim dan masalah Anda belum menuntutnya. Ada spektrum pilihan penegakan batas modul yang dapat dicatat dalam [ADR](../../../05-lampiran/glosarium.md#adr) tim:

| Aspek | Skrip checker mandiri (`check-module-boundaries.mjs`) | Nx workspace penuh (`@nx/enforce-module-boundaries`) |
|---|---|---|
| Overhead setup & perawatan | Sangat rendah; satu file Node.js tanpa dependensi tambahan di Angular CLI standar. | Sedang hingga tinggi; memerlukan konfigurasi `nx.json`, `project.json`, tag per project, serta sinkronisasi versi plugin saat upgrade Angular mayor. |
| Ketepatan analisis import | Bergantung pada regex dan konvensi path relatif/alias (perlu hati-hati pada re-export dinamis atau `tsconfig` paths kompleks). | Berbasis AST TypeScript/ESLint dan graf project Nx sehingga mendeteksi alias, dynamic `import()`, dan `enforceBuildableLibDependency`. |
| Kemampuan CI skala besar | Memeriksa batas arsitektur, namun `ng build` dan `ng test` tetap berjalan menyeluruh. | Mendukung `nx affected`, komputasi paralel, serta remote build/test cache untuk puluhan aplikasi dan ratusan library. |
| Cocok untuk siapa? | Tim 1–3 squad (3–12 developer) yang ingin menegakkan disiplin arsitektur sejak hari pertama tanpa kompleksitas monorepo. | Organisasi 4+ squad atau multi-aplikasi (portal internal, portal nasabah, admin back-office, design system bersama). |

Keputusan cerdas adalah memulai dengan **struktur folder disiplin dan skrip boundary ringan sejak awal** — seperti pada modul FinCore ini — lalu melakukan migrasi terencana ke Nx workspace ketika biaya waktu build CI atau konflik multi-squad sudah terbukti melampaui biaya pemeliharaan Nx. Karena struktur folder `src/app/libs/<scope>/<type>/` sudah identik dengan konvensi Nx, biaya migrasinya nanti menjadi sangat rendah.

### Legacy Bridge Note

Pada aplikasi Angular klasik (v12–v16) sebelum era Standalone, hampir semua organisasi membangun dua raksasa legasi: **`CoreModule`** (tempat menumpuk singleton service, interceptor, guard, hingga kelas induk inheritance bertumpuk seperti `BaseApiService -> BaseBankService -> BaseCrudService`) dan **`SharedModule`** (tempat menumpuk komponen tombol, modal, directive, pipe, `CommonModule`, `FormsModule`, hingga `ReactiveFormsModule` lalu di-import ke seluruh feature `NgModule`). Masalah dari pola ini bukan sekadar boilerplate. Pertama, ketika satu lazy route hanya membutuhkan `RupiahPipe`, ia ikut mengunduh seluruh isi `SharedModule` ke dalam chunk-nya (atau memaksa tim memindahkan semuanya ke main bundle). Kedua, `CoreModule` mendorong *inheritance* dalam yang kaku sehingga mengubah satu method di base class berisiko merusak belasan service turunan. Ketiga, pada repositori Angular CLI multi-app tanpa Nx boundaries, tim sering menyalin-tempel helper antar folder `projects/` atau menembus batas folder lewat import relatif.

Anda tidak perlu melakukan *big-bang rewrite* untuk memensiunkan `SharedModule` dan `CoreModule`. Gunakan strategi bertahap empat langkah:

1. **Bekukan pertumbuhan `SharedModule`.** Larang penambahan deklarasi baru di dalamnya melalui review PR atau aturan lint; semua komponen, pipe, dan util baru wajib lahir sebagai Standalone di `libs/<scope>/<type>/`.
2. **Ekstrak dari daun graf (*bottom-up*).** Mulailah memindahkan fungsi murni tanpa dependensi Angular ke `shared/util/`, karena pemindahan ini berisiko paling rendah dan langsung dapat diuji dengan Vitest.
3. **Konversi per simbol menjadi Standalone.** Ubah satu komponen atau pipe di `SharedModule` menjadi Standalone, ekspor langsung dari `shared/ui/`, perbarui hanya consumer yang memakainya, lalu hapus dari `declarations` dan `exports` di `SharedModule`.
4. **Ganti inheritance `CoreModule` dengan komposisi `inject()`.** Pecah `BaseApiService` bertumpuk menjadi helper fungsi kecil, functional `HttpInterceptorFn`, dan `InjectionToken` terfokus di `data-access/`. Setelah `SharedModule` kosong, hapus seluruh file modul tersebut.

---

## Praktik

Pada bagian ini kita menelusuri implementasi nyata portal modular **FinCore M18** di direktori `./kode/`. Seluruh berkas di bawah menggunakan Angular 22.3.3, TypeScript 6.0.3 (`strict: true`, `strictTemplates: true`), mode Zoneless, serta Vitest 5.1.2 melalui builder resmi `@angular/build:unit-test`.

### Langkah 1 · Memahami konfigurasi workspace, TypeScript strict, dan script `lint:boundaries`

Struktur direktori proyek memisahkan aplikasi shell (`src/app/app.*.ts`), library domain (`src/app/libs/<scope>/<type>/`), dan skrip penegakan aturan arsitektur (`scripts/check-module-boundaries.mjs`). Mari periksa `package.json` terlebih dahulu untuk melihat daftar script verifikasi yang terintegrasi.

```json
// File: package.json
{
  "name": "fincore-m18-boundaries",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "ng serve",
    "build": "ng build",
    "typecheck": "tsc --noEmit",
    "lint:boundaries": "node scripts/check-module-boundaries.mjs",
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

Perhatikan `"type": "module"` dan script `"lint:boundaries": "node scripts/check-module-boundaries.mjs"`. Menempatkan pemeriksaan boundary sebagai script `package.json` tersendiri memungkinkan Anda menjalankannya baik secara lokal sebelum commit maupun sebagai tahap awal fail-fast di pipeline CI sebelum `ng build` yang jauh lebih berat.

Sementara itu, `tsconfig.json` mengaktifkan seluruh pemeriksaan ketat TypeScript 6.0 dan compiler template Angular:

```json
// File: tsconfig.json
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
  },
  "include": ["src/**/*.ts"]
}
```

Opsi `isolatedModules: true` selaras dengan bundler esbuild dan mencegah re-export tipe ambigu, sedangkan `strictTemplates: true` memverifikasi kontrak `feature` dan `ui` saat kompilasi. Di `angular.json`, [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) `maximumWarning: "500kB"` dan `maximumError: "1MB"` segera mendeteksi lonjakan chunk akibat barrel membengkak.

### Langkah 2 · Membangun lapisan terbawah: `shared/util` (murni, tanpa Angular)

Fondasi piramida dependensi adalah `type:util`. Berkas ini tidak meng-import `@angular/core` maupun `rxjs`, sehingga bisa dikonsumsi oleh semua lapisan (`ui`, `data-access`, `feature`) tanpa risiko siklus dan menjaga aturan `BR-02` (nominal integer Rupiah non-negatif) di satu tempat.

```ts
// File: src/app/libs/shared/util/rupiah.util.ts
export function formatRupiahBr02(amountIdr: number): string {
  if (!Number.isInteger(amountIdr) || amountIdr < 0) {
    throw new Error('BR-02: Nominal wajib bilangan bulat Rupiah non-negatif.');
  }
  return `Rp ${amountIdr.toLocaleString('id-ID')}`;
}
```

Perhatikan satu catatan praktis untuk aplikasi production: meskipun kode pendamping di atas memakai `amountIdr.toLocaleString('id-ID')` agar ringkas, pada implementasi lanjutan yang memformat ribuan baris mutasi dalam satu layar, Anda disarankan meng-cache instance `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` di level modul agar tidak membuat objek formatter berulang kali pada setiap sel tabel. Yang terpenting, validasi `Number.isInteger(amountIdr)` menolak angka floating-point seperti `100.5` sebelum sampai ke layar operasional teller maupun checker.

### Langkah 3 · Membangun lapisan presentasional: `shared/ui`

Komponen `AmountBadgeComponent` berada pada kategori `scope:shared, type:ui`. Komponen ini hanya boleh meng-import lapisan `ui` atau `util` (`../util/rupiah.util`). Ia tidak mengetahui dari mana nominal berasal — tidak ada `inject(TransferQueueService)`, tidak ada `HttpClient`, dan tidak ada istilah bisnis `transfer`.

```ts
// File: src/app/libs/shared/ui/amount-badge.component.ts
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatRupiahBr02 } from '../util/rupiah.util';

@Component({
  selector: 'fc-amount-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span data-testid="amount-badge">{{ formatted() }}</span>`,
})
export class AmountBadgeComponent {
  readonly amountIdr = input.required<number>();
  readonly formatted = computed(() => formatRupiahBr02(this.amountIdr()));
}
```

Kombinasi `input.required<number>()`, `computed()`, dan `ChangeDetectionStrategy.OnPush` menjadikan komponen ini murni secara reaktif. Ia bekerja optimal dalam mode Zoneless, bisa dipakai ulang oleh domain CIF, domain Transfer, maupun domain Treasury, dan sangat mudah diuji secara terisolasi.

### Langkah 4 · Membangun lapisan state & layanan domain: `transfer/data-access`

Di lapisan `scope:transfer, type:data-access`, kita menempatkan model data dan `TransferQueueService` yang menyimpan state antrean transfer menggunakan Signal read-only (`asReadonly()`) agar konsumen di lapisan `feature` tidak dapat memutasi state secara sembarangan. Seperti diizinkan oleh matriks, lapisan ini hanya meng-import `shared/util`.

```ts
// File: src/app/libs/transfer/data-access/transfer-queue.service.ts
import { Injectable, signal } from '@angular/core';
import { formatRupiahBr02 } from '../../shared/util/rupiah.util';

export interface TransferItem {
  readonly id: string;
  readonly amountIdr: number;
}

@Injectable({ providedIn: 'root' })
export class TransferQueueService {
  private readonly itemsSignal = signal<readonly TransferItem[]>([
    { id: 'TX-1801', amountIdr: 2500000 },
  ]);

  readonly items = this.itemsSignal.asReadonly();

  describeItem(item: TransferItem): string {
    return `${item.id} (${formatRupiahBr02(item.amountIdr)})`;
  }
}
```

Dalam aplikasi FinCore yang terhubung ke backend nyata, lapisan `data-access` ini juga menjadi rumah bagi `HttpClient`, fungsi mapper [ACL](../../../05-lampiran/glosarium.md#acl), serta `SignalStore` (`@ngrx/signals`) yang mengorkestrasi antrean approval maker-checker (`BR-01`) dan `Idempotency-Key` (`BR-03`).

### Langkah 5 · Merakit alur bisnis di `transfer/feature` dan shell Zoneless

Lapisan puncak adalah `scope:transfer, type:feature`. `TransferPanelComponent` menyuntikkan `TransferQueueService` (`data-access`) lewat `inject()` dan me-render daftar antrean menggunakan `AmountBadgeComponent` (`shared/ui`).

```ts
// File: src/app/libs/transfer/feature/transfer-panel.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AmountBadgeComponent } from '../../shared/ui/amount-badge.component';
import { TransferQueueService } from '../data-access/transfer-queue.service';

@Component({
  selector: 'fc-transfer-panel',
  imports: [AmountBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section data-testid="transfer-panel">
      <h2>Antrean Transfer Modular</h2>
      @for (item of queue.items(); track item.id) {
        <div>
          <span>{{ item.id }}</span> ·
          <fc-amount-badge [amountIdr]="item.amountIdr" />
        </div>
      }
    </section>
  `,
})
export class TransferPanelComponent {
  readonly queue = inject(TransferQueueService);
}
```

Di level shell aplikasi, `app.config.ts` mengaktifkan `provideZonelessChangeDetection()` dan `app.component.ts` hanya bertindak sebagai komposer tipis yang me-render `fc-transfer-panel`.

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
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TransferPanelComponent } from './libs/transfer/feature/transfer-panel.component';

@Component({
  selector: 'fc-root',
  imports: [TransferPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M18 · Arsitektur Modular &amp; Boundaries</h1>
      <fc-transfer-panel />
    </main>
  `,
})
export class AppComponent {}
```

### Langkah 6 · Menegakkan aturan dengan `check-module-boundaries.mjs` dan mengujinya di Vitest

Inilah bagian yang mengubah konvensi kertas menjadi pagar pengaman otomatis. Skrip `scripts/check-module-boundaries.mjs` memindai seluruh berkas `.ts` (kecuali `.spec.ts`) di bawah `src/app/libs/`, menentukan lapisan sumber dan target dari path folder, lalu mencocokkannya dengan tabel `ALLOWED`. Jika ada satu pelanggaran saja, skrip mencetak daftar pelanggaran dan keluar dengan `process.exit(1)` sehingga CI langsung memblokir merge.

```js
// File: scripts/check-module-boundaries.mjs
import fs from 'node:fs';
import path from 'node:path';

const ALLOWED = {
  util: new Set(['util']),
  ui: new Set(['ui', 'util']),
  'data-access': new Set(['data-access', 'util']),
  feature: new Set(['feature', 'data-access', 'ui', 'util']),
};

function layerOf(filePath) {
  const norm = filePath.replace(/\\/g, '/');
  for (const layer of ['feature', 'data-access', 'ui', 'util']) {
    if (norm.includes(`/${layer}/`)) return layer;
  }
  return null;
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (full.endsWith('.ts') && !full.endsWith('.spec.ts')) out.push(full);
  }
  return out;
}

const libsRoot = path.resolve('src/app/libs');
const files = walk(libsRoot);
const violations = [];

for (const file of files) {
  const sourceLayer = layerOf(file);
  if (!sourceLayer) continue;
  const content = fs.readFileSync(file, 'utf8');
  const importRegex = /from\s+['"](\.[^'"]+)['"]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    const resolved = path.resolve(path.dirname(file), `${match[1]}.ts`);
    const targetLayer = layerOf(resolved);
    if (targetLayer && !ALLOWED[sourceLayer].has(targetLayer)) {
      violations.push(
        `${path.relative(libsRoot, file)} (${sourceLayer}) -> ${match[1]} (${targetLayer})`
      );
    }
  }
}

if (violations.length > 0) {
  console.error('Pelanggaran module boundary ditemukan:\n' + violations.join('\n'));
  process.exit(1);
}
console.log(`Module boundaries OK (${files.length} berkas library diperiksa).`);
```

Pahami juga keterbatasan jujur dari skrip berbasis regex ini: skrip di atas hanya memeriksa specifier relatif (`from './...'` atau `from '../...'`), belum mengurai path alias `@fincore/*`, dynamic `import(...)`, atau re-export lintas barrel. Oleh karena itu, ketika proyek Anda tumbuh memakai path alias dan `export * from`, tingkatkan pemeriksaan ini ke AST parser TypeScript/ESLint (`@nx/enforce-module-boundaries` atau `eslint-plugin-boundaries`).

Terakhir, berkas `src/app/app.component.spec.ts` memverifikasi integrasi keempat lapisan dalam mode Zoneless memakai Vitest 5:

```ts
// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { formatRupiahBr02 } from './libs/shared/util/rupiah.util';

describe('Modul 18 · Arsitektur Modular & Boundary Layer', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('me-render fitur modular transfer -> data-access/ui -> util sesuai batas layer', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('[data-testid="amount-badge"]')
        ?.textContent
    ).toContain('Rp');
    expect(() => formatRupiahBr02(100.5)).toThrow(/BR-02/);
  });
});
```

### Menjalankan dan menguji

Buka terminal PowerShell di folder `kode/`, lalu jalankan rangkaian pemeriksaan lengkap (termasuk skrip otomatis `uji.ps1` yang memvalidasi `kode/` sekaligus `solusi/latihan-1..4/`):

```powershell
Set-Location "03-angular\bagian-4-arsitektur-skala-besar\18-arsitektur-folder-feature-sliced-design-dan-boundaries\kode"
pnpm install
pnpm run lint:boundaries
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pnpm run lint:boundaries`:

```text
Module boundaries OK (4 berkas library diperiksa).
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1` (7 tahap verifikasi otomatis):

```text
=== Menguji Modul 18 Angular (Arsitektur Modular & Boundaries) ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
LULUS  [2/7] kode/ (lint:boundaries, ng build, tsc --noEmit & ng test)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ modular & pnpm-lock.yaml lengkap
LULUS  [7/7] Boundary layer feature/data-access/ui/util terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 18 Angular).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Penegakan batas modul wajib berjalan sebagai *required status check* pada branch protection (bukan sekadar peringatan lokal), dipadukan dengan file `CODEOWNERS` agar setiap perubahan di `libs/shared/` dan matriks aturan boundary harus disetujui arsitek atau platform team sebelum dapat di-merge. Tanpa gerbang CI yang memblokir, aturan arsitektur akan tergerus hanya dalam satu siklus rilis darurat.

Gunakan daftar konvensi operasional berikut sebagai standar harian di workspace Angular enterprise:

1. **Jalankan `lint:boundaries` lebih dulu di CI.** Karena pemeriksaan graf impor selesai dalam hitungan ratus milidetik (jauh lebih cepat dibanding kompilasi `ng build` atau E2E Playwright), taruh langkah ini di awal pipeline agar developer segera menerima umpan balik *fail-fast*.
2. **Definisikan path alias bersih dan larang deep-import.** Pada workspace multi-library, petakan alias seperti `@fincore/shared-ui`, `@fincore/shared-util`, dan `@fincore/transfer-data-access` di `tsconfig.json`. Konfigurasikan linter agar menolak import lintas library yang mengandung `/internal/`, `/src/lib/`, atau lompatan relatif panjang (`../../../`).
3. **Jaga `sideEffects: false` pada `package.json` library internal.** Bila Anda membungkus library ke paket workspace terpisah, tandai `"sideEffects": false` (kecuali file CSS/polyfill yang memang berefek samping) agar bundler dapat membuang ekspor yang tidak di-import saat production build.
4. **Pisahkan kontrak tipe lintas domain dari implementasi.** Jika squad Laporan hanya memerlukan interface `TransferSummary` dari domain Transfer tanpa menyuntikkan service HTTP-nya, tempatkan tipe tersebut di kontrak bersama atau secondary entry point khusus tipe (`@fincore/transfer/contracts`), bukan meng-import seluruh `transfer/data-access`.
5. **Pantau `budgets` di `angular.json` sebagai detektor dini kebocoran barrel.** Lonjakan mendadak 80–150 kB pada chunk initial atau chunk lazy route setelah menambahkan satu import kecil hampir selalu merupakan tanda bahwa Anda menarik barrel raksasa atau komponen `type:feature` masuk secara tidak sengaja.
6. **Catat deviasi arsitektur melalui ADR, bukan komentar `eslint-disable`.** Jika ada kasus bisnis mendesak, izinkan secara spesifik di konfigurasi aturan disertai tautan tiket dan tanggal kedaluwarsa audit.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Banyak tim menganggap keberadaan folder `libs/feature`, `libs/data-access`, `libs/ui`, dan `libs/util` sudah otomatis menciptakan arsitektur modular. Nyatanya, struktur folder tanpa aturan batas otomatis dan disiplin public entrypoint hanya menciptakan *distributed monolith*: folder tampak rapi di explorer, tetapi graf impor di dalamnya tetap terjalin kusut dan tidak bisa di-tree-shake maupun di-split.

Berikut empat kesalahan arsitektur yang paling sering terjadi di proyek Angular skala besar beserta perbaikannya.

### 1. Membuat giant barrel `shared/index.ts` yang meng-export ulang seluruh folder

Mengumpulkan seluruh util, komponen UI, pipe, dan service ke satu `index.ts` global terasa praktis saat mengetik `import`, tetapi menghancurkan batas lapisan dan memicu siklus.

**Kode salah (barrel raksasa yang mencampur lapisan):**

```ts
// shared/index.ts
export * from './ui/amount-badge.component';
export * from './ui/heavy-audit-chart.component';
export * from './util/rupiah.util';
export * from './data-access/legacy-auth.service';
```

**Akibatnya:** Setiap komponen yang hanya butuh `formatRupiahBr02` ikut menarik graf impor `heavy-audit-chart` dan `legacy-auth.service`. Bila salah satu komponen di `ui/` meng-import balik dari `../index`, terbentuk [Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency) yang mengganggu [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) serta berisiko menghasilkan token DI `undefined` saat runtime.

**Kode benar (impor terfokus ke public entrypoint ramping per library):**

```ts
import { formatRupiahBr02 } from '@fincore/shared-util/rupiah';
import { AmountBadgeComponent } from '@fincore/shared-ui/amount-badge';
```

### 2. Meng-import `data-access` langsung di dalam komponen `type:ui`

Developer yang terburu-buru sering menyuntikkan `TransferQueueService` ke dalam komponen `ui` agar tidak perlu meneruskan input/output melalui komponen `feature` di atasnya.

**Kode salah (komponen presentasional `ui` terikat state domain):**

```ts
// libs/shared/ui/amount-badge.component.ts
import { Component, inject, input } from '@angular/core';
import { TransferQueueService } from '../../transfer/data-access/transfer-queue.service';

@Component({ selector: 'fc-amount-badge', template: `...` })
export class AmountBadgeComponent {
  private readonly queue = inject(TransferQueueService); // melanggar boundary ui -> data-access
  readonly txId = input.required<string>();
}
```

**Akibatnya:** `AmountBadgeComponent` kehilangan kemampuan pakai ulang di domain CIF atau Treasury, unit test UI menjadi lambat karena wajib menyediakan mock `TransferQueueService` dan dependensi HTTP-nya, serta skrip `lint:boundaries` akan menolak commit ini.

**Kode benar (komponen `ui` murni menerima `input()` dari `feature`):**

```ts
// libs/shared/ui/amount-badge.component.ts
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatRupiahBr02 } from '../util/rupiah.util';

@Component({
  selector: 'fc-amount-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span data-testid="amount-badge">{{ formatted() }}</span>`,
})
export class AmountBadgeComponent {
  readonly amountIdr = input.required<number>();
  readonly formatted = computed(() => formatRupiahBr02(this.amountIdr()));
}
```

### 3. Deep-import jalur relatif lintas domain melewati public API

Menembus batas domain memakai lompatan `../../../` membuat kode pemanggil terikat erat pada struktur internal folder milik squad lain.

**Kode salah (deep-import langsung ke implementasi internal domain lain):**

```ts
// libs/transfer/feature/transfer-panel.component.ts
import { CifInternalCache } from '../../../cif/data-access/internal/cif-cache.service';
```

**Akibatnya:** Ketika squad CIF mengganti nama folder `internal/` atau merefaktor mekanisme caching demi kepatuhan `BR-04` (misalnya menghapus penyimpanan PII dari memori browser saat logout), build squad Transfer ikut pecah tanpa peringatan kontrak.

**Kode benar (konsumsi hanya kontrak publik terkelola lewat alias atau entrypoint):**

```ts
// libs/transfer/feature/transfer-panel.component.ts
import { CifSummaryStore } from '@fincore/cif-data-access';
```

### 4. Menumpuk *god service* berbasis inheritance di `CoreModule` dan mencampur side effect ke `type:util`

Pada codebase legacy yang baru dimigrasi setengah jalan, developer sering memindahkan `BaseBankService` ke `shared/util` atau menyimpan cache global mutabel di modul util agar "bisa diakses semua orang".

**Kode salah (class service dan state global masuk `util`):**

```ts
// libs/shared/util/base-bank.service.ts
export abstract class BaseBankService {
  protected static cachedUserNik: string | null = null; // state global PII di util!
  abstract fetchFromCore(endpoint: string): Promise<unknown>;
}
```

**Akibatnya:** Lapisan `util` tidak lagi deterministik, rawan kebocoran data PII antar sesi operator (`BR-04`), dan inheritance berlapis membuat setiap perubahan kontrak HTTP dasar berdampak luas pada puluhan service turunan yang tidak relevan.

**Kode benar (fungsi murni di `util`, layanan berbasis komposisi `inject()` di `data-access`):**

```ts
// libs/shared/util/mask-nik.util.ts (pure function, tanpa state global)
export function maskNikBr04(nik: string): string {
  return nik.length === 16 ? `${nik.slice(0, 4)}********${nik.slice(-4)}` : '****';
}
```

---

## Di dunia nyata

Bayangkan **Bank Nusantara Digital** (skenario edukasi fiktif untuk portal internal **FinCore** di domain `*.fincore.test`) menjalankan empat squad pengembangan secara paralel di dalam satu repositori besar: **Squad CIF & KYC** (mengelola data nasabah serta masking PII `BR-04`), **Squad Transfer & Clearing** (mengelola input dan antrean transfer dengan presisi integer `BR-02`), **Squad Approval** (mengelola workflow dual control maker-checker `BR-01`), dan **Squad Platform & Kepatuhan** (mengelola design system `shared/ui`, util dasar `shared/util`, observabilitas, serta gate CI).

Sebelum menerapkan batas modul otomatis, setiap minggu selalu muncul insiden lintas squad saat menjelang *code freeze*. Saat Squad CIF merefaktor parser respons nasabah demi audit PII, tiga komponen Transfer gagal kompilasi karena meng-import helper internal CIF lewat jalur relatif `../../../cif/internal/`. Rilis tertahan dan seluruh 120 spec harus dijalankan ulang setiap perubahan kecil.

Setelah menerapkan taksonomi `scope:*` + `type:*`, disiplin public entrypoint, serta `lint:boundaries` di tahap paling awal pipeline CI, perubahan internal Squad CIF tidak lagi bocor ke luar foldernya. Squad Approval hanya mengonsumsi kontrak publik `data-access` yang stabil dari Transfer dan CIF, sementara Squad Platform dapat mengaudit perubahan pada `shared/ui` dan `shared/util` lewat `CODEOWNERS`. Kelebihan strategisnya terlihat saat ekstraksi [Micro-Frontends](../../../05-lampiran/glosarium.md#micro-frontends) (Native Federation): batas modul steril menjadikan pemisahan modul laporan kepatuhan sebagai pemindahan paket yang tenang.

---

## Latihan

Seluruh latihan berada di folder `./solusi/latihan-1/` hingga `./solusi/latihan-4/` dan masing-masing dilengkapi `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, serta unit test Vitest mandiri. Kerjakan dari implementasi Anda sendiri terlebih dahulu sebelum membandingkannya dengan berkas referensi di `./solusi/`.

1. **[Dasar] Latihan 1 · Evaluator Aturan Boundary Nx (`solusi/latihan-1/`):**  
   Buka `src/boundary-rule.ts` dan implementasikan tipe `LibType` (`'feature' | 'data-access' | 'ui' | 'util'`) beserta fungsi `isAllowedBoundaryImport(fromType, toType)` menggunakan matriks aturan searah yang melarang `util` dan `ui` meng-import `data-access` atau `feature`.
   - *Kriteria selesai:* `pnpm install && pnpm run typecheck && pnpm test` di dalam `solusi/latihan-1/` lulus tanpa error, dan test `test/boundary-rule.test.ts` memvalidasi minimal pasangan `feature -> data-access` (`true`), `ui -> util` (`true`), `util -> ui` (`false`), serta `ui -> data-access` (`false`).

2. **[Menengah] Latihan 2 · Detektor Circular Dependency Berbasis DFS (`solusi/latihan-2/`):**  
   Buka `src/cycle-detector.ts` dan implementasikan `detectCircularDependencies(graph)` dengan algoritma *depth-first search* (DFS) memakai himpunan `visiting` (call stack aktif) dan `visited` (simpul selesai) agar mampu mendeteksi siklus dua arah maupun transitif sekaligus meloloskan graf DAG searah.
   - *Kriteria selesai:* `pnpm install && pnpm run typecheck && pnpm test` di dalam `solusi/latihan-2/` lulus, graf DAG `feature -> data-access/ui -> util` mengembalikan `false`, dan graf bersiklus `a -> b -> a` mengembalikan `true`.

3. **[Menengah] Latihan 3 · Penjaga Public Entrypoint & Deep-Import (`solusi/latihan-3/`):**  
   Buka `src/entrypoint-guard.ts` dan implementasikan `isPublicEntrypointImport(specifier)` yang menerima alias publik `@fincore/*` dan import lokal `./*`, namun memblokir deep-import yang mengandung segmen `/internal/` atau lompatan relatif `../../../`.
   - *Kriteria selesai:* `pnpm install && pnpm run typecheck && pnpm test` di dalam `solusi/latihan-3/` lulus, `@fincore/shared-ui` mengembalikan `true`, sedangkan `@fincore/transfer/internal/repo` dan `../../../cif/data-access/cif` keduanya mengembalikan `false`.

4. **[Tantangan] Latihan 4 · Perencana Pemecahan `SharedModule` Legacy (`solusi/latihan-4/`):**  
   Buka `src/split-shared-module.ts` dan implementasikan tipe `SymbolKind`, `TargetLib`, serta fungsi `classifySharedSymbol(kind)` yang memetakan setiap simbol dari `SharedModule` lama secara eksaustif (`component` dan `pipe` → `'shared/ui'`, `service` → `'domain/data-access'`, `pure-fn` → `'shared/util'`). Sebagai pengayaan mandiri, coba tambahkan kategori `'directive'` dan `'validator'` pada salinan eksperimen Anda lalu sesuaikan test-nya.
   - *Kriteria selesai:* `pnpm install && pnpm run typecheck && pnpm test` di dalam `solusi/latihan-4/` lulus, seluruh cabang `switch` terketik aman tanpa `default` penyembunyi bug, dan pemetaan `component`, `service`, serta `pure-fn` terverifikasi tepat.

---

## Ringkasan

- Struktur folder berbasis *jenis teknis* (`components/`, `services/`, `helpers/`) gagal pada aplikasi multi-squad karena melenyapkan batas domain dan memicu jaring dependensi kusut.
- Empat kategori library Angular enterprise — `feature`, `data-access`, `ui`, dan `util` — memadatkan prinsip lapisan [FSD](../../../05-lampiran/glosarium.md#fsd) ke alur kerja Standalone, Signals, dan DI modern.
- Kombinasikan batas horizontal (`type:*`) dan vertikal (`scope:*`) untuk membentuk graf DAG searah yang melindungi ownership squad serta memudahkan orkestrasi aturan bisnis seperti maker-checker (`BR-01`) dan masking PII (`BR-04`).
- Jaga [Barrel file](../../../05-lampiran/glosarium.md#barrel-file) tetap tipis per library atau gunakan *secondary entry point* agar bundler ESM terbebas dari [Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency) dan dapat menjalankan [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) secara agresif.
- Jaga `type:util` sebebas mungkin dari `@angular/*` dan state global, serta jaga `type:ui` murni dengan `input()` / `computed()` / `output()` di bawah mode Zoneless + `OnPush`.
- Tegakkan batas modul secara otomatis di CI (`lint:boundaries` ringan untuk tim kecil–menengah, atau `@nx/enforce-module-boundaries` untuk monorepo besar), bukan sekadar berharap pada ketelitian review PR.
- Pensiunkan `SharedModule` dan `CoreModule` legacy secara bertahap (*bottom-up*) dari fungsi murni ke komponen Standalone tanpa menghentikan rilis harian.

---

## Referensi resmi

- [Nx Docs: Enforce Module Boundaries](https://nx.dev/features/enforce-module-boundaries)
- [Feature-Sliced Design Official Documentation](https://feature-sliced.design/)
- [Angular Docs: Style Guide & Project Structure](https://angular.dev/style-guide)
- [Angular Docs: Zoneless Change Detection](https://angular.dev/guide/zoneless)
- [Angular Docs: Build Budgets Configuration](https://angular.dev/tools/cli/build#configuring-size-budgets)

---

## Checkpoint capstone

- [x] Portal FinCore terpecah menjadi library terstruktur (`feature`, `data-access`, `ui`, `util`) dengan pengecekan boundary hijau (`pnpm run lint:boundaries`) pada [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).
- [ ] Seluruh import lintas domain di fitur yang Anda tambahkan pada repositori capstone melewati public entrypoint resmi tanpa jalur relatif `../../../` maupun `/internal/`.
- [ ] Tidak ada [Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency) dan nilai ukuran bundle initial tetap di bawah batas `budgets` pada `angular.json`.

---

**Navigasi:** [← Modul 17: Error Handling & Observability](../../bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md) · [Bagian IV: Arsitektur Skala Besar](../README.md) · [Modul 19: Design Patterns & Clean Architecture →](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) · [Silabus](../../../SILABUS.md)
