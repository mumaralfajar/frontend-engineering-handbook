# Modul 16 · End-to-End Testing, Visual Regression & CI Gates

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
> **Prasyarat:** Menguasai Vitest 5, Testing Trophy, dan alur maker-checker FinCore (Modul 13–15).

Menjaga kualitas rilis portal operasional **FinCore** secara otomatis melalui [Playwright](../../../05-lampiran/glosarium.md#playwright) dengan pola [Page Object Model](../../../05-lampiran/glosarium.md#page-object-model) dan [Web-first assertions](../../../05-lampiran/glosarium.md#web-first-assertions), pengendalian visual regression yang deterministik, penegakan [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di `angular.json`, coverage gate [Vitest](../../../05-lampiran/glosarium.md#vitest) 5, serta audit aksesibilitas [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA (`axe-core`) sebagai gerbang pull request sebelum kode di-merge ke cabang utama.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi [Playwright](../../../05-lampiran/glosarium.md#playwright) untuk menguji alur maker-checker FinCore (`BR-01`) dari browser nyata serta membedakan risiko menjalankan E2E terhadap dev server dibanding production build Angular (`ng build`).
2. Merancang [Page Object Model](../../../05-lampiran/glosarium.md#page-object-model) berbasis peran ARIA dan label aksesibel (`getByRole`, `getByLabel`, `getByText`) dengan [Web-first assertions](../../../05-lampiran/glosarium.md#web-first-assertions) yang bebas `waitForTimeout()`.
3. Menegakkan [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) (`initial` dan `anyComponentStyle`) di `angular.json` serta memverifikasi dampak ukuran chunk terhadap performa terminal operasional cabang.
4. Menerapkan strategi visual regression testing yang tahan noise (masking data dinamis, font konsisten, animasi nonaktif, dan zona waktu terkunci) tanpa memicu false positive berulang di CI.
5. Mengonfigurasi gerbang coverage Vitest dan audit aksesibilitas [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA (`axe-core`) yang memblokir pelanggaran `serious` dan `critical`, sekaligus memigrasi skenario legacy dari Protractor serta Karma/Jasmine.

---

## Konsep

### Masalah yang diselesaikan

Unit test dan component test di lingkungan [Happy DOM](../../../05-lampiran/glosarium.md#happy-dom) atau `jsdom` tidak menjamin aplikasi berjalan benar di browser pengguna. Beberapa kegagalan kritis baru muncul ketika seluruh modul dirangkai dan di-compile menjadi bundel produksi.

Pertama, konfigurasi build dan CSS dapat rusak tanpa terdeteksi. Pergantian token warna bisa menurunkan kontras tombol persetujuan di bawah ambang baca, atau impor satu library tanggal sebesar 400 kB ke root chunk dapat memperlambat pembukaan halaman CIF di cabang berjaringan lambat. `jsdom` tidak menghitung layout piksel maupun ukuran artefak JavaScript hasil Ahead-of-Time compilation (`AOT`).

Kedua, alur maker-checker FinCore (`BR-01`) memerlukan verifikasi lintas elemen UI nyata: tombol `Ajukan Transaksi` memicu perubahan [Signal](../../../05-lampiran/glosarium.md#signal) dari `DRAFT` ke `PENDING_APPROVAL`, tombol `Setujui Checker` menjadi aktif, dan live region `[role="status"]` di dalam [Landmark HTML](../../../05-lampiran/glosarium.md#landmark-html) diperbarui tanpa `Zone.js`. Kesalahan bundling atau urutan provider [Zoneless](../../../05-lampiran/glosarium.md#zoneless) hanya tampak pada runtime browser.

Ketiga, tanpa gerbang CI otomatis, standar kualitas cepat terkikis saat tenggat rilis mendekat. Review manual rentan melewatkan penurunan coverage cabang otorisasi, selector rapuh, pelanggaran keyboard, atau kebocoran PII ke artefak log/trace yang melanggar `BR-04` dan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp). CI gates mengubah kesepakatan tim menjadi kontrak objektif yang dijalankan pada setiap pull request.

### Posisi E2E dalam Testing Trophy dan Arsitektur CI Gates

Dalam [Testing Trophy](../../../05-lampiran/glosarium.md#testing-trophy), pengujian end-to-end (E2E) menempati lapisan teratas: jumlah skenarionya ramping, tetapi bernilai bisnis tinggi. Kita tidak mengulang seluruh variasi validasi field di browser nyata karena lebih lambat dari unit atau component test; E2E difokuskan pada jalur kritis seperti pengajuan maker dan otorisasi checker.

Urutan gerbang CI mengikuti prinsip *fail fast*: pemeriksaan paling murah berjalan lebih dulu. `tsc --noEmit` dengan `strictTemplates: true` selesai dalam hitungan detik dan menangkap error tipe template. Berikutnya `ng build` memvalidasi kompilasi AOT sekaligus bundle budget, lalu Vitest 5 menguji logika domain dan ambang coverage. Baru setelah itu CI menyalakan Chromium headless untuk Playwright, snapshot visual, dan audit `axe-core`.

```mermaid
flowchart LR
    A["tsc --noEmit (Type Check)"] --> B["ng build (Bundle Budget)"]
    B --> C["Vitest 5 (Coverage Gate)"]
    C --> D["Playwright E2E (POM + Visual)"]
    D --> E["Audit WCAG 2.2 AA (axe-core)"]
```

Dengan arsitektur berlapis ini, sebuah pull request yang gagal kompilasi tipe atau membengkakkan ukuran bundel tidak akan membuang waktu runner CI selama beberapa menit untuk mengunduh browser atau me-render screenshot. Setiap gerbang juga memiliki alasan penolakan yang jelas sehingga engineer dapat langsung memperbaiki akar masalah tanpa menebak-nebak laporan gabungan yang kabur.

| Gerbang CI | Alat Utama | Masalah yang Ditangkap | Biaya Waktu Tipikal | Target Utama |
|---|---|---|---|---|
| Static analysis | TypeScript 6 (`tsc --noEmit`) | Salah tipe, nullability, template binding tidak valid | Detik | `strict` + `strictTemplates` |
| Production build & budget | Angular CLI (`@angular/build:application`) | Error AOT, bloat chunk awal, CSS komponen membengkak | Puluhan detik | `initial <= 500kB`, `anyComponentStyle <= 8kB` |
| Unit & component + coverage | Vitest 5 + `TestBed` Zoneless | Regresi logika bisnis, state Signal, cabang tidak teruji | Detik | Baris `>= 80%`, cabang `>= 75%` |
| E2E & visual regression | Playwright (`@playwright/test`) | Alur user rusak, regresi layout/CSS nyata, tombol terblokir | 1–3 menit | Jalur kritis (`BR-01`, navigasi) |
| Audit aksesibilitas | `axe-core` lewat Playwright | Kontras rendah, label form hilang, landmark tidak lengkap | Termasuk di E2E | Nol temuan `serious` dan `critical` |

Trade-off utama saat merancang CI gates adalah menyeimbangkan ketelitian dengan waktu tunggu developer. Ambang yang terlalu longgar membuat gerbang kehilangan taring karena regresi tetap lolos; sebaliknya, suite E2E yang terlalu gemuk dan rapuh (*flaky*) membuat tim mulai mengabaikan sinyal merah atau menekan tombol *re-run* berulang kali hingga kepercayaan terhadap CI runtuh.

### Playwright, Auto-Waiting, dan Web-First Assertions

Salah satu sumber *flakiness* paling terkenal dalam sejarah pengujian web adalah ketidakcocokan antara kecepatan eksekusi skrip test dan sifat asinkron browser. Ketika sebuah skrip menekan tombol `Ajukan Transaksi` di Angular Zoneless, aplikasi memperbarui nilai Signal, menjadwalkan siklus [Change detection](../../../05-lampiran/glosarium.md#change-detection) lokal, memutasi DOM, dan mungkin menunggu respons HTTP dari BFF atau mock server. Jika skrip test membaca teks DOM satu milidetik terlalu cepat, assertion akan gagal meski aplikasi sebenarnya bekerja normal.

Pendekatan lama menambal jeda asinkron dengan timer tidur statis (`sleep(2000)` atau `waitForTimeout(2000)`). Cara ini bermasalah ganda: tetap bisa gagal saat beban CPU runner melonjak, namun selalu membuang waktu ketika halaman sebenarnya siap dalam 30 milidetik.

Playwright menyelesaikan persoalan ini lewat **auto-waiting** dan **[Web-first assertions](../../../05-lampiran/glosarium.md#web-first-assertions)**. Sebelum `.click()` atau `.fill()`, Playwright memeriksa *actionability*: elemen terpasang di DOM, terlihat, stabil dari animasi, tidak tertutup modal lain, dan tidak `disabled`. Sementara itu, `await expect(locator).toContainText('APPROVED')` melakukan polling reaktif hingga kondisi terpenuhi atau timeout habis.

```mermaid
sequenceDiagram
    participant T as Playwright Test
    participant P as "MakerCheckerPage (POM)"
    participant B as "Browser (Angular Zoneless)"
    T->>P: submitTransferAsMaker()
    P->>B: click button "Ajukan Transaksi"
    B->>B: signal.set('PENDING_APPROVAL') dan render ulang
    T->>P: expectStatus('PENDING_APPROVAL')
    loop Auto-waiting hingga timeout
        P->>B: cek text role="status"
    end
    B-->>P: "Status: PENDING_APPROVAL"
    P-->>T: Assertion lulus deterministik
```

Di samping auto-waiting, Playwright menjalankan setiap `test(...)` di dalam **BrowserContext** yang terisolasi—setara dengan profil incognito terpisah yang ringan. Cookie sesi, `localStorage`, `sessionStorage`, dan cache memori tidak pernah bocor dari satu skenario ke skenario lain meskipun keduanya berbagi satu proses browser yang sama. Properti ini krusial di portal FinCore untuk mencegah test role `CHECKER` secara tidak sengaja mewarisi cookie sesi role `MAKER` dari test sebelumnya.

### Page Object Model (POM) dan Strategi Locator Semantik

Ketika puluhan skenario E2E mengakses DOM secara langsung dengan selector yang tersebar di banyak file spec, satu perubahan kecil pada struktur HTML atau label tombol akan memicu efek domino di seluruh repository. Pola **[Page Object Model (POM)](../../../05-lampiran/glosarium.md#page-object-model)** merangkum cara berinteraksi dengan satu halaman atau komponen fitur ke dalam class khusus. File spec hanya membaca maksud bisnis tingkat tinggi—misalnya "ajukan transfer sebagai maker lalu setujui sebagai checker"—sementara detail teknis locator terisolasi di satu tempat.

Keputusan desain terpenting di dalam POM adalah bagaimana kita memilih locator. Selector berbasis struktur DOM atau class utilitas CSS (seperti `div.card > div:nth-child(2) > button.btn-primary`) sangat rapuh karena terikat langsung pada keputusan styling visual. Refactoring Tailwind CSS atau pergantian pembungkus `<div>` dapat mematahkan lusinan test tanpa ada satu pun perilaku fungsional yang rusak.

Sebaliknya, Playwright mendorong strategi locator yang meniru cara pengguna nyata dan teknologi bantu (seperti screen reader) menemukan elemen melalui pohon aksesibilitas ([ARIA](../../../05-lampiran/glosarium.md#aria)):

1. `getByRole(role, { name })` menjadi pilihan utama karena sekaligus memverifikasi semantik HTML dan nama aksesibel tombol, heading, landmark, atau status region.
2. `getByLabel(text)` dipakai untuk input form seperti nomor rekening, nominal Rupiah, atau alasan audit, sekaligus membuktikan elemen `<label>` terhubung benar ke kontrol input.
3. `getByText(text)` dipakai untuk konten non-interaktif yang harus dibaca pengguna.
4. `getByTestId(id)` menjadi katup pengaman terakhir ketika tidak ada peran ARIA atau teks stabil yang unik, misalnya badge ID internal yang berubah setiap eksekusi.

Dengan demikian, menulis locator berbasis `getByRole` memberi keuntungan ganda: test menjadi tahan refactoring CSS sekaligus secara implisit bertindak sebagai kontrak aksesibilitas dasar. Apabila seseorang mengganti `<button>Ajukan Transaksi</button>` menjadi `<div (click)="submitMaker()">Ajukan Transaksi</div>`, test POM akan langsung gagal karena elemen `div` tidak memiliki peran semantik `button` yang dapat dioperasikan dengan keyboard `Enter` atau `Space`.

### Visual Regression Testing yang Deterministik

Fungsionalitas yang benar tidak selalu berarti tampilan yang benar. Sebuah perubahan CSS global pada `styles.css` dapat menghilangkan garis fokus keyboard, membuat angka saldo `Rp 25.000.000` terpotong (*clipping*) di layar laptop 1366×768 milik teller cabang, atau menumpuk dialog konfirmasi di bawah sticky header akibat konflik `stacking context`. Pengujian visual regression menangkap kerusakan semacam ini dengan membandingkan screenshot halaman hasil build terbaru terhadap gambar referensi (*golden baseline*) secara piksel demi piksel menggunakan `await expect(page).toHaveScreenshot()`.

Lima sumber noise utama visual regression beserta mitigasinya:

- **Perbedaan OS dan anti-aliasing font:** Font sistem (`system-ui`) di-render berbeda di Windows, macOS, dan Linux. Kunci baseline di container Linux identik (image Playwright resmi di CI) dan kemas font secara lokal (*self-hosted*).
- **Animasi CSS aktif:** Aktifkan `animations: 'disabled'` pada `toHaveScreenshot()` dan hormati `@media (prefers-reduced-motion: reduce)` agar posisi akhir stabil.
- **Data dinamis (jam, UUID, referensi):** Gunakan `page.clock`, data fixture deterministik (nominal integer `25_000_000` diformat via `Intl.NumberFormat('id-ID', ...)`), atau `mask: [locator]`.
- **Caret berkedip:** Lepas fokus input atau atur `caret: 'hide'`.
- **Toleransi piksel terukur:** Gunakan `maxDiffPixelRatio` kecil (misalnya `0.005`) hanya untuk area non-kritis; jaga komponen nominal saldo dan pesan otorisasi tetap ketat.

Aspek penting lain dari visual regression adalah ukuran cakupan. Memotret seluruh halaman panjang secara penuh (`fullPage: true`) pada setiap kombinasi state justru mahal untuk dirawat dan sering patah akibat perubahan teks copywriting yang tidak disengaja. Jauh lebih efektif untuk memfokuskan snapshot pada keadaan layar utama yang bernilai tinggi: shell navigasi utama, modal otorisasi maker-checker, tabel mutasi dengan format Rupiah rata kanan, serta keadaan error validasi form.

### Bundle Budget Angular CLI dan Coverage Gate Vitest

Kecepatan aplikasi web operasional sangat dipengaruhi oleh ukuran JavaScript dan CSS yang harus diunduh, di-parse, dan dieksekusi oleh browser sebelum interaksi pertama berjalan. Pada mesin teller cabang yang sering berupa PC spesifikasi menengah dengan koneksi VPN internal, setiap tambahan ratusan kilobyte bundel awal memperburuk metrik [LCP](../../../05-lampiran/glosarium.md#lcp) dan [INP](../../../05-lampiran/glosarium.md#inp) dalam [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals).

Angular CLI menyediakan dukungan bawaan untuk **[Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget)** langsung di dalam konfigurasi `budgets` pada `angular.json`. Dua jenis batas yang paling relevan untuk portal FinCore adalah:

- **`initial`:** membatasi total ukuran seluruh JavaScript dan CSS yang wajib diunduh saat aplikasi pertama kali dibuka. Di modul ini, `maximumWarning` ditetapkan pada `350kB` dan `maximumError` pada `500kB`. Peringatan muncul saat ukuran melampaui batas warning agar tim sempat merencanakan [Code splitting](../../../05-lampiran/glosarium.md#code-splitting) atau `@defer`, sementara build CI otomatis gagal bila menyentuh batas error.
- **`anyComponentStyle`:** membatasi ukuran stylesheet terkompilasi per komponen (`maximumWarning: 4kB`, `maximumError: 8kB`). Batas ini mendorong penggunaan token desain bersama dan mencegah developer menempelkan ratusan baris CSS duplikat atau gambar base64 besar ke dalam style satu komponen.

Perlu dicatat bahwa ukuran budget yang diukur Angular CLI adalah ukuran file mentah (*raw*) hasil optimasi dan minifikasi sebelum kompresi HTTP Brotli/Gzip (kecuali Anda meninjau laporan *estimated transfer size*). Karena itu, menjaga batas `initial` tetap ketat memaksa tim memanfaatkan [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) dan lazy route (`loadComponent` / `loadChildren`). Jika sebuah fitur pelaporan PDF atau grafik berat dibutuhkan di satu halaman khusus, fitur tersebut dipecah ke lazy chunk tersendiri alih-alih membebani halaman login dan antrean maker-checker.

Di sisi lain, **coverage gate Vitest** bertindak sebagai jaring pengaman terhadap berkurangnya kedalaman pengujian logika. Ada dua metrik yang penting dipantau bersamaan: *line coverage* dan *branch coverage*. *Line coverage* tinggi tidak cukup jika *branch coverage* rendah—misalnya fungsi `approveChecker()` terlihat tersentuh 100% barisnya oleh skenario *happy path*, tetapi cabang penolakan ketika `makerId === checkerId` atau status masih `DRAFT` tidak pernah diuji. Karena itu, CI gate kita memeriksa keduanya sekaligus (misalnya minimal `80%` baris dan `75%` cabang). Coverage tetap bukan tujuan akhir; angka 85% tanpa assertion bermakna tidak lebih baik dari 75% yang menguji seluruh aturan bisnis `BR-01` dan batas tepi nilai Rupiah.

### Audit Aksesibilitas WCAG 2.2 AA dan Keamanan PII pada Artefak CI

Aksesibilitas bukanlah bonus estetika, melainkan kebutuhan operasional dan kepatuhan. Operator back-office FinCore sering memproses ratusan transaksi sehari memakai navigasi keyboard cepat, sementara standar internasional **[WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA** mewajibkan struktur heading logis, landmark semantik (`<main>`, `<nav>`, `<header>`), rasio kontras warna teks minimal `4.5:1` untuk teks normal, label form eksplisit, serta pengumuman perubahan status dinamis via `role="status"` atau `aria-live="polite"`.

Integrasi engine `axe-core` (melalui paket `@axe-core/playwright`) ke dalam suite E2E memungkinkan pemeriksaan otomatis terhadap puluhan aturan WCAG setiap kali suatu halaman atau dialog selesai di-render. Tidak semua temuan `axe-core` memiliki bobot risiko sama; `axe-core` membagi tingkat dampak menjadi `minor`, `moderate`, `serious`, dan `critical`. Di CI gate FinCore, pelanggaran `serious` (seperti rasio kontras gagal atau tombol tanpa nama aksesibel) dan `critical` (seperti form input tanpa label atau jebakan fokus keyboard) langsung memblokir merge pull request, sementara temuan `minor` atau `moderate` dapat dilaporkan sebagai peringatan terjadwal selama proses remediasi agar tim tidak lumpuh saat migrasi halaman legacy. Perlu diingat bahwa audit otomatis `axe-core` hanya menangkap sekitar 30–57% masalah aksesibilitas; verifikasi manual urutan fokus `Tab`, fokus kembali setelah dialog ditutup, serta dukungan screen reader tetap diperlukan untuk komponen kompleks.

Selain aksesibilitas, aspek keamanan yang sering dilupakan pada pipeline E2E dan visual regression adalah **kebocoran PII pada artefak CI**. Playwright memiliki fitur hebat seperti trace viewer (`trace: 'on-first-retry'`), perekaman video, dan screenshot kegagalan yang biasanya diunggah ke storage CI selama 7–30 hari agar developer bisa men-debug test merah. Apabila suite E2E dijalankan menggunakan data nasabah nyata—seperti NIK 16 digit, NPWP, nama lengkap, atau token cookie sesi—maka seluruh PII tersebut akan tersalin permanen di artefak build CI yang dapat diakses lebih banyak pihak dan berisiko melanggar aturan audit trail `BR-04` serta [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

Oleh karena itu, pipeline pengujian FinCore wajib memakai data fiktif sintetik sepenuhnya (domain `*.test`, nomor rekening placeholder, email `maker@fincore.test`, dan CIF dummy), tidak pernah mengarahkan Playwright ke database produksi, serta mematikan penyimpanan trace berlebih pada rute yang menampilkan simulasi kredensial atau token.

### Legacy Bridge Note

Tim legacy Angular v12 ke bawah kerap mewarisi **Protractor** (resmi dihentikan) dan **Karma/Jasmine**. Pola `browser.sleep(2000)`, `browser.waitForAngular()`, serta locator `by.model(...)`/`by.binding(...)` bergantung pada `Zone.js` sehingga tidak relevan pada Angular 22 Zoneless. Migrasikan skenario lama bertahap ke POM Playwright (`getByRole`, `getByLabel`, dan web-first assertions), sementara unit test Karma dipindahkan ke `@angular/build:unit-test` berbasis Vitest 5. Untuk kode legacy yang masih memakai class interceptor lama, `bypassSecurityTrustHtml`, atau `ErrorHandler` berisiko membocorkan PII ke log, tambahkan assertion E2E negatif agar `console.error` dan DOM bebas data nasabah mentah.

---

## Praktik

Project pendamping Modul 16 di folder `./kode/` berisi aplikasi Angular 22 Zoneless minimalis yang mensimulasikan alur maker-checker FinCore lengkap dengan konfigurasi budget bundel ketat, unit test Vitest, serta suite Playwright berbasis POM. Kita akan menelusuri setiap berkas inti secara berurutan agar Anda melihat bagaimana tiap gerbang CI terhubung satu sama lain.

### Langkah 1 · Konfigurasi Bundle Budget dan Unit Test di `angular.json`

Titik kendali utama untuk gerbang build dan test di Angular CLI berada di `angular.json`. Perhatikan bagian `configurations.production.budgets` yang menetapkan batas ukuran `initial` dan `anyComponentStyle`, sekaligus `defaultConfiguration: "production"` sehingga perintah `pnpm run build` otomatis menerapkan optimasi AOT, `outputHashing: "all"`, dan pemeriksaan budget tanpa flag tambahan. Pada bagian `architect.test`, proyek ini juga telah memakai builder `@angular/build:unit-test` yang mengintegrasikan Vitest 5 langsung dengan compiler Angular.

```json
// File: angular.json
{
  "$schema": "./node_modules/@angular/cli/lib/config/schema.json",
  "version": 1,
  "cli": {
    "analytics": false,
    "packageManager": "pnpm"
  },
  "newProjectRoot": "projects",
  "projects": {
    "fincore-m16": {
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
                  "maximumWarning": "350kB",
                  "maximumError": "500kB"
                },
                {
                  "type": "anyComponentStyle",
                  "maximumWarning": "4kB",
                  "maximumError": "8kB"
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
              "buildTarget": "fincore-m16:build:production"
            },
            "development": {
              "buildTarget": "fincore-m16:build:development"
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

### Langkah 2 · Gerbang TypeScript Ketat dan Dependensi Proyek

Gerbang paling cepat sebelum build adalah pemeriksaan tipe statis TypeScript 6.0 dengan `strict: true` dan `strictTemplates: true`. Konfigurasi `tsconfig.json` memastikan seluruh ekspresi di dalam template Angular—seperti pemanggilan signal `status()` dan binding `[disabled]`—diperiksa tipenya saat compile sehingga bug tidak menunggu sampai runtime browser.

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

Daftar skrip CI dan versi toolchain dapat kita periksa langsung di `package.json`. Setiap perintah terpisah dengan jelas—`build`, `typecheck`, `test`, dan `test:e2e`—sehingga mudah dipanggil satu per satu oleh workflow CI maupun skrip verifikasi lokal.

```json
// File: package.json
{
  "name": "fincore-m16-e2e-ci-gates",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "ng serve",
    "build": "ng build",
    "typecheck": "tsc --noEmit",
    "test": "ng test --no-watch --no-progress",
    "test:e2e": "playwright test"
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
    "@playwright/test": "1.66.0",
    "@types/node": "22.15.3",
    "jsdom": "26.1.0",
    "typescript": "6.0.3",
    "vitest": "5.1.2"
  }
}
```

### Langkah 3 · Komponen Maker-Checker Zoneless dan Kontrak Semantik

Aplikasi di `src/app/app.config.ts` mengaktifkan `provideZonelessChangeDetection()` agar seluruh pembaruan tampilan murni digerakkan oleh perubahan Signal tanpa `Zone.js`.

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

Pada `src/app/app.component.ts`, perhatikan bagaimana markup semantik `<main>`, `<p role="status">`, dan `<button type="button">` sekaligus memenuhi dua tujuan: membuat UI ramah screen reader sekaligus memberi anchor stabil bagi Playwright POM. Atribut `data-testid="tx-status"` tetap tersedia sebagai identitas sekunder bila diperlukan, namun pengujian utama memprioritaskan peran ARIA `status` dan nama tombol.

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M16 · E2E Playwright &amp; CI Gates</h1>
      <p role="status" data-testid="tx-status">Status: {{ status() }}</p>
      <button type="button" (click)="submitMaker()">Ajukan Transaksi</button>
      <button
        type="button"
        [disabled]="status() !== 'PENDING_APPROVAL'"
        (click)="approveChecker()"
      >
        Setujui Checker
      </button>
    </main>
  `,
})
export class AppComponent {
  readonly status = signal<'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED'>('DRAFT');

  submitMaker(): void {
    this.status.set('PENDING_APPROVAL');
  }

  approveChecker(): void {
    if (this.status() === 'PENDING_APPROVAL') {
      this.status.set('APPROVED');
    }
  }
}
```

### Langkah 4 · Unit & Component Test Vitest untuk Kontrak UI

Sebelum browser dijalankan, `src/app/app.component.spec.ts` memverifikasi keberadaan landmark `main`, atribut `[role="status"]`, dan transisi state `DRAFT` → `PENDING_APPROVAL` → `APPROVED` menggunakan `await fixture.whenStable()` yang cocok untuk mode Zoneless. Pengujian di level ini memberi umpan balik dalam hitungan detik.

```ts
// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 16 · Maker-Checker Flow & Semantik A11y', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('menyediakan landmark main/status dan menjalankan alur DRAFT -> PENDING_APPROVAL -> APPROVED', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('main')).not.toBeNull();
    const statusEl = fixture.nativeElement.querySelector('[role="status"]');
    expect(statusEl?.textContent).toContain('DRAFT');

    fixture.componentInstance.submitMaker();
    await fixture.whenStable();
    expect(statusEl?.textContent).toContain('PENDING_APPROVAL');

    fixture.componentInstance.approveChecker();
    await fixture.whenStable();
    expect(statusEl?.textContent).toContain('APPROVED');
  });
});
```

### Langkah 5 · Konfigurasi Playwright, Page Object Model, dan Spec E2E

Berkas `playwright.config.ts` di folder `kode/` mengatur direktori test, `baseURL`, strategi perekaman trace (`on-first-retry`), serta blok `webServer`. Pada latihan lokal ini, `webServer.command` memakai `pnpm ng serve --port 4200` dengan `reuseExistingServer: true` agar iterasi pengembangan cepat. Perlu diingat untuk lingkungan CI produksi, Anda sebaiknya mengganti perintah ini agar menyajikan hasil `ng build` (`dist/fincore-m16/browser`) melalui server statis ringan dan mengubah `reuseExistingServer: !process.env.CI` sehingga yang diuji benar-benar artefak AOT yang telah di-minify dan di-hash.

```ts
// File: playwright.config.ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://127.0.0.1:4200',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'pnpm ng serve --port 4200',
    url: 'http://127.0.0.1:4200',
    reuseExistingServer: true,
  },
});
```

Selanjutnya, `e2e/maker-checker.pom.ts` merangkum aksi domain maker-checker dan assertion status ke dalam class `MakerCheckerPage`. Seluruh interaksi memakai `getByRole()` tanpa satu pun selector CSS atau `waitForTimeout()`.

```ts
// File: e2e/maker-checker.pom.ts
import { expect, type Page } from '@playwright/test';

export class MakerCheckerPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/');
  }

  async submitTransferAsMaker(): Promise<void> {
    await this.page.getByRole('button', { name: 'Ajukan Transaksi' }).click();
  }

  async approveAsChecker(): Promise<void> {
    await this.page.getByRole('button', { name: 'Setujui Checker' }).click();
  }

  async expectStatus(status: string): Promise<void> {
    await expect(this.page.getByRole('status')).toContainText(status);
  }
}
```

Terakhir, `e2e/maker-checker.spec.ts` tampil sangat ringkas dan terbaca seperti spesifikasi bisnis karena detail mekanisme DOM telah diisolasi di dalam POM.

```ts
// File: e2e/maker-checker.spec.ts
import { expect, test } from '@playwright/test';
import { MakerCheckerPage } from './maker-checker.pom';

test('alur maker-checker FinCore dan landmark WCAG dasar', async ({ page }) => {
  const pom = new MakerCheckerPage(page);
  await pom.goto();
  await expect(page.getByRole('main')).toBeVisible();
  await pom.submitTransferAsMaker();
  await pom.expectStatus('PENDING_APPROVAL');
  await pom.approveAsChecker();
  await pom.expectStatus('APPROVED');
});
```

### Menjalankan dan menguji

Masuk ke folder `kode/` lalu jalankan rangkaian verifikasi lokal memakai PowerShell untuk memastikan instalasi terkunci, build produksi beserta bundle budget, pemeriksaan tipe TypeScript 6, dan unit test Vitest lulus. Skrip `uji.ps1` juga otomatis memvalidasi keempat solusi latihan (`solusi/latihan-1..4`), konsistensi header `File:`, encoding tanpa UTF-8 BOM, kelengkapan berkas wajib, serta keberadaan konfigurasi budget `anyComponentStyle`.

```powershell
cd 03-angular/bagian-3-production-ready/16-end-to-end-testing-visual-regression-dan-ci-gates/kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan saat menjalankan `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 16 Angular (Playwright E2E, Budgets & CI Gates) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build + budget, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, Playwright POM & pnpm-lock.yaml lengkap
LULUS  [7/7] Bundle budget & Playwright POM terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 16 Angular).
```

Untuk menjalankan suite Playwright di browser Chromium secara interaktif atau headless (setelah binary browser terpasang via `pnpm exec playwright install chromium`):

```powershell
pnpm run test:e2e
```

---

## Konvensi & best practice production

Standar berikut menjaga agar gerbang CI FinCore tetap cepat, dapat dipercaya, dan relevan saat jumlah fitur dan anggota tim berkembang:

- **Uji artefak produksi, bukan dev server:** Di pipeline CI, jalankan `ng build` terlebih dahulu lalu sajikan direktori `dist/fincore-m16/browser` memakai server statis lokal. Konfigurasi `ng serve` menyertakan optimasi berbeda, tidak mengeksekusi minifikasi agresif, dan tidak mencerminkan bundel yang benar-benar di-deploy ke environment `staging.fincore.test` maupun produksi.
- **Aktifkan `forbidOnly` dan retry terbatas di CI:** Pada `playwright.config.ts` produksi, pasang `forbidOnly: !!process.env.CI` agar `test.only(...)` yang tertinggal tidak pernah meloloskan pull request dengan 99% skenario dilewati. Batasi `retries: process.env.CI ? 2 : 0` dan aktifkan `trace: 'on-first-retry'` agar jejak kegagalan hanya direkam saat terjadi anomali tanpa membebani performa eksekusi normal.
- **Isolasi data dan jaringan eksternal:** Untuk pengujian visual dan alur UI deterministik, gunakan fixture statis atau intercept request via `page.route(...)` (atau [MSW](../../../05-lampiran/glosarium.md#msw) untuk layer API kontrak) dengan data fiktif domain `*.test`. Jangan pernah mengandalkan data staging bersama yang bisa diubah paralel oleh QA lain atau tim backend.
- **Kunci environment visual di container resmi:** Simpan dan bandingkan screenshot golden baseline di dalam container Linux yang dipin versinya (misalnya image Playwright sesuai versi `@playwright/test` di `package.json`). Hindari memperbarui baseline dari laptop macOS atau Windows developer langsung ke repositori karena perbedaan rendering font akan merusak semua run Linux CI.
- **Kelola kelonggaran budget secara transparan:** Apabila penambahan library baru benar-benar mendorong `initial` melampaui `350kB`, tim wajib mendiskusikan opsi lazy loading (`@defer` atau `loadComponent`) dan mencatat alasannya dalam pull request atau ADR, alih-alih diam-diam menaikkan `maximumError` menjadi `2MB`.
- **Tentukan kebijakan aksesibilitas bertahap untuk kode lama:** Pada fitur baru FinCore, blokir merge untuk temuan `axe-core` berlevel `serious` dan `critical`. Untuk halaman warisan besar, isolasi exemption per ID aturan sementara dalam tiket utang teknis berbatas waktu agar aturan global tidak dimatikan seluruhnya.
- **Atur retensi artefak trace dan sanitasi log:** Tetapkan masa kedaluwarsa (*retention*) artefak screenshot, video, dan trace di CI maksimal 7–14 hari, serta pastikan fixture selalu memakai data dummy agar artefak kegagalan tidak mengandung PII asli sesuai `BR-04` dan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

> [!IMPORTANT]
> **Di production:** Jadikan seluruh gerbang inti—`tsc --noEmit`, `ng build` dengan bundle budget aktif, unit test Vitest + coverage gate, Playwright E2E jalur kritis terhadap artefak produksi, dan audit `axe-core`—sebagai *required status checks* pada branch protection `main`. Selain itu, jalankan suite visual regression pada container Linux identik dengan versi font yang dikemas lokal, serta wajibkan peninjauan manusia ketika file baseline screenshot diperbarui dalam sebuah pull request.

---

## Kesalahan umum (anti-pattern)

Berikut empat jebakan yang paling sering merusak efektivitas pengujian E2E dan CI gates pada aplikasi Angular produksi:

### 1. Memakai `waitForTimeout()` untuk menunggu transisi UI

**Kode salah:**

```ts
await page.getByRole('button', { name: 'Ajukan Transaksi' }).click();
await page.waitForTimeout(2000);
const text = await page.getByRole('status').textContent();
expect(text).toContain('PENDING_APPROVAL');
```

**Akibatnya:** Selalu menunggu penuh 2 detik meski Angular Zoneless selesai me-render dalam 20 milidetik, dan tetap gagal acak (*flaky*) saat CPU CI sibuk melebihi 2 detik.

**Kode benar:**

```ts
await page.getByRole('button', { name: 'Ajukan Transaksi' }).click();
await expect(page.getByRole('status')).toContainText('PENDING_APPROVAL');
```

### 2. Menggunakan selector CSS struktural yang rapuh di dalam POM

**Kode salah:**

```ts
await page.locator('main > div:nth-child(2) > button.btn-primary').click();
```

**Akibatnya:** Rapuh terhadap refactor `<div>` atau class CSS, namun tetap lulus meski tag `<button>` diganti `<div>` yang rusak aksesibilitas keyboardnya.

**Kode benar:**

```ts
await page.getByRole('button', { name: 'Ajukan Transaksi' }).click();
```

### 3. Mengambil screenshot visual tanpa menonaktifkan animasi atau me-mask data dinamis

**Kode salah:**

```ts
await page.goto('/mutasi');
await expect(page).toHaveScreenshot('mutasi-halaman.png');
```

**Akibatnya:** Timestamp real-time, nomor referensi acak, atau transisi opacity memicu diff palsu hampir di setiap pull request hingga developer terbiasa menimpa baseline tanpa inspeksi.

**Kode benar:**

```ts
await page.goto('/mutasi');
await expect(page).toHaveScreenshot('mutasi-halaman.png', {
  animations: 'disabled',
  caret: 'hide',
  mask: [page.getByTestId('audit-timestamp'), page.getByTestId('tx-reference')],
});
```

### 4. Menonaktifkan bundle budget atau menumpuk `anyComponentStyle` demi cepat lulus CI

**Kode salah:**

```json
{
  "type": "initial",
  "maximumWarning": "2MB",
  "maximumError": "5MB"
}
```

**Akibatnya:** Bundel awal membengkak setiap kuartal akibat impor library yang gagal di-tree-shake sehingga waktu muat serta LCP/INP di komputer teller cabang memburuk tanpa alarm CI.

**Kode benar:**

```json
{
  "budgets": [
    { "type": "initial", "maximumWarning": "350kB", "maximumError": "500kB" },
    { "type": "anyComponentStyle", "maximumWarning": "4kB", "maximumError": "8kB" }
  ]
}
```

> [!WARNING]
> **Jebakan:** Jangan pernah menyimpan atau mengunggah artefak screenshot, video, maupun Playwright trace yang merekam data nasabah asli atau kredensial staging aktif ke penyimpanan CI bersama. Selain itu, hindari memperbarui golden baseline screenshot secara otomatis di CI setiap kali terjadi kegagalan visual—otomasi semacam itu melumpuhkan seluruh fungsi visual regression karena secara membabi buta mengesahkan bug tampilan sebagai desain baru.

---

## Di dunia nyata

Bayangkan tim frontend operasional **FinCore Portal** mengelola rilis mingguan ke puluhan kantor cabang yang menjalankan aplikasi pada komputer workstation berjaringan intranet VPN dengan bandwidth terbatas. Setiap minggu, tim memodifikasi tabel mutasi nasabah CIF, layar verifikasi batas nominal Rupiah (misalnya persetujuan transfer integer `250_000_000` yang diformat via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`), serta modal otorisasi ganda maker-checker (`BR-01`).

Pada satu rilis tanpa CI gates yang ketat, dua masalah kecil dapat bergabung menjadi insiden operasional serius. Pertama, sebuah komponen pratinjau ekspor mutasi mengimpor library PDF secara statis ke root module sehingga ukuran initial chunk melonjak tajam dari 280 kB menjadi lebih dari 650 kB—tidak terasa di laptop developer modern, tetapi membuat browser teller cabang membeku beberapa detik setiap kali membuka portal di pagi hari. Kedua, perbaikan kontras tema gelap pada `styles.css` tanpa sengaja mengubah kontras tombol `Setujui Checker` menjadi abu-abu tipis di layar monitor cabang dengan pencahayaan terang, sementara perubahan layout flexbox memotong dua digit terakhir pada kolom nominal saldo.

Dengan memasang pipeline gerbang CI seperti pada modul ini, kedua kelas insiden tersebut berhenti di level pull request sebelum pernah mencapai `staging.fincore.test`. Build produksi Angular langsung menolak lonjakan chunk di atas `500kB` dan mengarahkan tim memuat library PDF secara lazy melalui `import()` atau `@defer`. Suite Playwright dengan POM mengonfirmasi transisi `DRAFT` → `PENDING_APPROVAL` → `APPROVED` memakai data fiktif `maker@fincore.test` dan `checker@fincore.test` tanpa kebocoran PII (`BR-04`). Pemeriksaan visual regression dengan snapshot yang di-mask pada timestamp menangkap pemotongan digit nominal Rupiah, sementara audit `axe-core` menolak rasio kontras tombol yang turun di bawah standar WCAG 2.2 AA. Hasilnya, rilis mingguan tetap cepat tanpa mengorbankan ketenangan auditor maupun produktivitas petugas cabang.

---

## Latihan

Keempat latihan berikut mengimplementasikan fungsi penentu keputusan (*policy engine*) kecil yang dapat langsung dipakai di dalam skrip gerbang CI. Seluruh solusi lengkap beserta unit test Vitest tersedia di subfolder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`.

1. **[Dasar] Latihan 1 · Evaluator Bundle Budget Angular CLI (`solusi/latihan-1/`):**
   Implementasikan fungsi `evaluateBundleBudget(initialKb, maxWarningKb = 350, maxErrorKb = 500)` di `src/bundle-budget.ts` yang mengembalikan `'PASS'`, `'WARN'`, atau `'FAIL'` sesuai batas ukuran initial chunk pada `angular.json`. Pastikan nilai tepat di batas warning atau error tetap ditangani dengan perbandingan `>` yang konsisten.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1/` lulus untuk kasus `240` (`PASS`), `380` (`WARN`), dan `520` (`FAIL`).

2. **[Dasar] Latihan 2 · Gerbang Coverage Vitest (`solusi/latihan-2/`):**
   Bangun fungsi `evaluateCoverageGate(linesPct, branchesPct, minLines = 80, minBranches = 75)` di `src/coverage-gate.ts` yang menolak pull request (`false`) apabila coverage baris maupun coverage cabang jatuh di bawah ambang minimum. Kedua metrik wajib lulus bersamaan.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2/` lulus serta memverifikasi kombinasi `(85, 80)` bernilai `true`, sedangkan `(78, 82)` dan `(90, 70)` bernilai `false`.

3. **[Menengah] Latihan 3 · Validator Locator Page Object Playwright (`solusi/latihan-3/`):**
   Rancang fungsi `isAccessiblePlaywrightCall(snippet)` di `src/pom-policy.ts` untuk pemeriksaan kebijakan statis ringan di CI. Fungsi ini wajib menolak potongan kode yang mengandung `waitForTimeout` dan hanya menerima pemanggilan locator semantik (`getByRole(`, `getByLabel(`, atau `getByText(`).
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3/` lulus untuk pengujian `page.getByRole('button', { name: 'Kirim' })` (`true`) dan `page.waitForTimeout(2000)` (`false`).

4. **[Menengah] Latihan 4 · Filter Gerbang Pelanggaran WCAG `axe-core` (`solusi/latihan-4/`):**
   Implementasikan interface `AxeViolation` dan fungsi `hasBlockingA11yViolation(violations)` di `src/a11y-gate.ts` yang mengembalikan `true` jika terdapat minimal satu temuan `axe-core` dengan dampak `'serious'` atau `'critical'`, sementara meloloskan temuan `'minor'` dan `'moderate'`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4/` lulus serta memastikan temuan `minor` mengembalikan `false` dan temuan `serious` mengembalikan `true`.

---

## Ringkasan

- CI gates menyusun urutan pemeriksaan dari yang tercepat dan termurah hingga yang paling menyeluruh: `tsc --noEmit` (`strictTemplates: true`) → `ng build` dengan bundle budget → Vitest 5 dengan coverage gate → Playwright E2E + visual regression → audit aksesibilitas `axe-core`.
- **Auto-waiting** dan **web-first assertions** Playwright menggantikan `sleep()` dan `waitForTimeout()`, menghilangkan sumber utama *flakiness* pada aplikasi Angular Zoneless berbasis Signals.
- **[Page Object Model (POM)](../../../05-lampiran/glosarium.md#page-object-model)** memisahkan alur skenario bisnis dari detail DOM dan memprioritaskan locator berbasis pohon aksesibilitas (`getByRole`, `getByLabel`, `getByText`).
- **Visual regression testing** harus deterministik: jalankan di container Linux seragam, nonaktifkan animasi (`animations: 'disabled'`), sembunyikan caret, kunci font dan waktu, serta mask elemen dinamis seperti timestamp audit trail.
- **[Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget)** di `angular.json` (`initial` dan `anyComponentStyle`) melindungi terminal cabang dari pembengkakan JavaScript/CSS dan mendorong code splitting (`loadComponent` atau `@defer`).
- **Coverage gate Vitest** perlu memantau *line coverage* dan *branch coverage* sekaligus agar cabang penolakan transaksi dan kasus tepi tidak terlewat.
- Seluruh suite E2E, visual snapshot, dan artefak trace wajib memakai data sintetik domain `*.test` tanpa PII asli (`BR-04` / UU PDP) serta memblokir pelanggaran `axe-core` tingkat `serious` dan `critical`.

---

## Referensi resmi

- [Angular Docs · Configuring Size Budgets](https://angular.dev/tools/cli/build#configuring-size-budgets)
- [Angular Docs · Testing (Unit Test Builder & Vitest)](https://angular.dev/guide/testing)
- [Playwright Docs · Page Object Models](https://playwright.dev/docs/pom)
- [Playwright Docs · Assertions & Auto-Waiting](https://playwright.dev/docs/test-assertions)
- [Playwright Docs · Visual Comparisons](https://playwright.dev/docs/test-snapshots)
- [Vitest Docs · Coverage Guide](https://vitest.dev/guide/coverage.html)
- [Deque · axe-core & Accessibility Testing dengan Playwright](https://playwright.dev/docs/accessibility-testing)
- [UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (JDIH BPK)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

---

## Checkpoint capstone

- [x] Suite Playwright E2E, budget bundel `angular.json`, dan audit aksesibilitas WCAG 2.2 AA terpasang di [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md).
- [ ] Konfigurasi `playwright.config.ts` di pipeline CI capstone telah diarahkan ke static preview server hasil `ng build` dengan `forbidOnly: !!process.env.CI` dan `reuseExistingServer: !process.env.CI`.
- [ ] Seluruh fixture E2E dan artefak trace/screenshot capstone terverifikasi bebas PII asli sesuai aturan `BR-04` dan UU PDP (domain `*.test`).

---

**Navigasi:** [← Modul 15: Testing Piramida](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) · [Bagian III: Production-Ready](../README.md) · [Modul 17: Error Handling & Observability →](../17-error-handling-observability-dan-monitoring-web/README.md) · [Silabus](../../../SILABUS.md)
