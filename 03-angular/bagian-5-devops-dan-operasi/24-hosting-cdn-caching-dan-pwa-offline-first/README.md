# Modul 24 · Hosting, CDN Caching & PWA / Offline-First

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian V:** DevOps & operasi · **Level:** Lanjut · **Estimasi:** ±5 jam
> **Prasyarat:** Menguasai Nginx caching, SignalStore, dan perlindungan PII (Modul 14, 22, 23).

Modul ini membahas perancangan strategi hosting statis, [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) dan [ETag](../../../05-lampiran/glosarium.md#etag) di CDN serta Nginx untuk bundle Angular ber-hash, sekaligus penerapan [PWA](../../../05-lampiran/glosarium.md#pwa) enterprise memakai `@angular/service-worker` (`ngsw-config.json`, `provideServiceWorker`, `SwUpdate`). Anda juga merancang antrean outbox offline yang aman regulasi dengan [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) (`BR-03`) serta bebas PII mentah (`BR-04`) agar portal operasional perbankan FinCore tetap tangguh ketika jaringan kantor cabang terputus.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan kebijakan [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) untuk `index.html`/`ngsw.json` (`no-cache, must-revalidate` atau `no-store`), aset ber-hash (`public, max-age=31536000, immutable`), respons API sensitif (`private, no-store`), serta penggunaan [Vary header](../../../05-lampiran/glosarium.md#vary-header) di CDN dan Nginx.
2. Mengonfigurasi [Service worker](../../../05-lampiran/glosarium.md#service-worker) Angular melalui `ngsw-config.json` dan `provideServiceWorker` dengan `assetGroups` (`prefetch` atau `lazy`) serta `dataGroups` (`freshness` atau `performance`), sekaligus mengorkestrasi pembaruan versi via `SwUpdate` tanpa memutus form transaksi aktif.
3. Merancang dan membangun `OfflineOutboxService` berbasis [Signal](../../../05-lampiran/glosarium.md#signal) (dengan rancangan persistensi [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) di production) yang menegakkan nominal integer Rupiah (`BR-02`), deduplikasi [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) (`BR-03`), serta pemblokiran NIK 16 digit plaintext (`BR-04`).
4. Menguji validasi konfigurasi NGSW, kebijakan header CDN, antrean outbox murni, dan kebijakan prompt reload `SwUpdate` menggunakan Vitest 5 serta skrip verifikasi `uji.ps1`.
5. Mengevaluasi kelemahan pendekatan legacy seperti HTML Application Cache (`app.appcache`), cache-busting query string manual (`?v=123`), dan konfigurasi default `@angular/service-worker` pada aplikasi perbankan multi-tab.

---

## Konsep

### Masalah yang diselesaikan

Aplikasi web perbankan internal seperti **FinCore Portal** (`portal.fincore.test`) harus memenuhi dua tuntutan sekaligus. Di kantor pusat, ratusan teller dan supervisor membuka portal secara serentak pada jam layanan pagi sehingga [TTFB](../../../05-lampiran/glosarium.md#ttfb) dan efisiensi bandwidth menjadi krusial. Tanpa caching agresif, setiap muat ulang menarik ulang ratusan kilobyte bundle JavaScript dan CSS yang tidak berubah antar-rilis.

Sebaliknya, caching yang ceroboh memicu insiden serius. Saat tim merilis patch biaya admin atau alur maker-checker (`BR-01`), browser yang masih memegang `index.html` atau manifest Service Worker lama terus menjalankan kode usang, bahkan gagal memuat chunk hasil [Code splitting](../../../05-lampiran/glosarium.md#code-splitting). Risiko terbesarnya adalah ter-cache-nya respons API nasabah berisi NIK atau saldo di shared cache CDN sehingga data antar-pengguna berpotensi bocor.

Kantor cabang pembantu di wilayah kepulauan juga kerap mengalami putus koneksi VSAT atau 4G selama beberapa menit. Saat jaringan mati, teller tidak boleh kehilangan input, namun aplikasi tetap wajib mencegah transaksi ganda ketika koneksi pulih dan melarang penyimpanan NIK mentah di browser.

Modul ini menyatukan ketiga persoalan tersebut: **hosting dan CDN** mengatur kecepatan distribusi aset statis, **Service Worker Angular** menjaga ketahanan app shell dan pembaruan versi atomik, sedangkan **outbox offline** menyimpan draf tervalidasi secara idempoten dan patuh UU PDP.

### Arsitektur caching berlapis: browser, Service Worker, CDN, dan origin Nginx

Setiap permintaan HTTP pada FinCore Portal melewati empat lapisan cache dengan cakupan berbeda (private versus shared). Memahami batas tiap lapisan mencegah kesalahpahaman umum bahwa `Cache-Control` hanya mengatur browser.

```mermaid
flowchart LR
    A["Browser FinCore (Zoneless)"] --> B["Service Worker (ngsw-worker.js)"]
    B -->|"Asset ber-hash (*.js, *.css)"| C["NGSW Cache (Prefetch / Immutable)"]
    B -->|"index.html & ngsw.json"| D["CDN Edge (cdn.fincore.test)"]
    D -->|"Revalidasi (no-cache / ETag)"| E["Origin Nginx (Non-Root)"]
    B -->|"API Referensi (/api/v1/branches/**)"| F["Strategi Freshness (Timeout 3s)"]
    F --> D
    A -->|"API Sensitif / PII"| G["Bypass Cache (private, no-store)"]
    G --> H["BFF / Core Banking API"]
    A -->|"Koneksi Terputus"| I["OfflineOutboxService (BR-03 & BR-04)"]
```

Lapisan pertama adalah **HTTP Cache browser** (private per profil pengguna) yang mengikuti `Cache-Control` dan validator [ETag](../../../05-lampiran/glosarium.md#etag). Lapisan kedua adalah **Service Worker Cache Storage** milik `ngsw-worker.js` yang berjalan di thread terpisah untuk mem-prefetch app shell, melayani mode offline, dan menukar versi secara atomik.

Lapisan ketiga adalah **CDN edge** (shared cache) yang melayani ribuan pengguna sekaligus; di sini `public`/`private`, `s-maxage`, dan [Vary header](../../../05-lampiran/glosarium.md#vary-header) menentukan keamanan isolasi data. Lapisan keempat adalah **origin Nginx** non-root yang menyajikan artefak `ng build`, mengaktifkan kompresi [Brotli](../../../05-lampiran/glosarium.md#brotli)/Gzip, dan menerapkan SPA fallback `/index.html`.

Dengan [HTTP/2](../../../05-lampiran/glosarium.md#http-2) dan [HTTP/3](../../../05-lampiran/glosarium.md#http-3) berbasis [QUIC](../../../05-lampiran/glosarium.md#quic), banyak chunk kecil ber-hash dapat diunduh paralel secara efisien. Memecah bundle per rute meningkatkan cache hit ratio karena pembaruan satu fitur tidak membatalkan hash chunk fitur lain.

### Strategi Cache-Control, ETag, Vary header, dan content hashing

Kunci dari caching web yang tidak pernah macet adalah memisahkan sumber daya menjadi tiga kelas dengan kontrak kesegaran berbeda. Pendekatan ini pula yang dikodekan langsung di dalam `resolveCdnCachePolicy` pada Latihan 2 modul ini.

**Kelas pertama: aset statis ber-hash (`hashed-bundle`).** Saat `outputHashing: "all"` aktif di `angular.json`, `@angular/build:application` memberi nama berbasis hash isi seperti `main-Q8K4L9X2.js`. Karena URL sama selalu berisi byte identik, berikan `Cache-Control: public, max-age=31536000, immutable` agar browser tidak mengirim revalidasi ulang sehingga [LCP](../../../05-lampiran/glosarium.md#lcp) dan konsumsi bandwidth turun.

**Kelas kedua: app shell dan metadata rilis (`app-shell`).** Berkas `index.html`, `ngsw.json`, `manifest.webmanifest`, dan [Runtime Config](../../../05-lampiran/glosarium.md#runtime-config) (`config.json`) memakai URL tetap. Berikan `Cache-Control: no-cache, must-revalidate` (atau `no-store` untuk `config.json`) agar browser selalu memvalidasi ulang ke server. Dengan [ETag](../../../05-lampiran/glosarium.md#etag), server cukup membalas `304 Not Modified` bila belum ada rilis baru.

**Kelas ketiga: API sensitif dan PII (`pii-api`).** Respons berisi CIF, NIK, saldo, atau antrean maker-checker wajib memakai `Cache-Control: private, no-store` agar tidak tersimpan di shared cache CDN maupun disk browser terminal teller bersama.

Untuk header `Vary`, gunakan `Vary: Accept-Encoding` pada aset terkompresi Brotli/Gzip dan tambahkan `Origin` pada endpoint [CORS](../../../05-lampiran/glosarium.md#cors) lintas subdomain `*.fincore.test`. Hindari `Vary: User-Agent` atau `Vary: Cookie` pada aset statis karena menghancurkan cache hit rate CDN.

| Jenis sumber daya | Pola URL contoh | `Cache-Control` | `ETag` | `Vary` | Boleh di CDN shared cache? |
|---|---|---|---|---|---|
| Bundle JS/CSS ber-hash | `/main-Q8K4L9X2.js` | `public, max-age=31536000, immutable` | Ya | `Accept-Encoding` | Ya |
| Font & gambar ber-hash | `/media/inter-A1B2.woff2` | `public, max-age=31536000, immutable` | Ya | `Accept-Encoding` | Ya |
| App shell & manifest SW | `/index.html`, `/ngsw.json` | `no-cache, must-revalidate` | Ya | `Accept-Encoding` | Hanya dengan revalidasi cepat |
| Runtime config environment | `/config.json` | `no-store` | Tidak wajib | `Origin` (bila lintas origin) | Tidak |
| API referensi cabang (non-PII) | `/api/v1/branches/**` | `public, max-age=60, stale-while-revalidate=300` | Ya | `Accept-Encoding` | Ya (bila benar-benar publik/internal sama) |
| API nasabah, saldo, & mutasi | `/api/v1/customers/**` | `private, no-store` | Tidak disarankan | `Origin, Authorization` | Tidak pernah |

### Anatomi @angular/service-worker: ngsw-config.json dan siklus hidup SwUpdate

Angular menyediakan [Service worker](../../../05-lampiran/glosarium.md#service-worker) resmi melalui `@angular/service-worker`. Saat `ng build` dijalankan dengan `"serviceWorker": "ngsw-config.json"` di `angular.json`, CLI menghitung hash SHA-1 seluruh aset statis lalu menghasilkan manifest `ngsw.json` dan worker `ngsw-worker.js` di `dist/fincore-m24/browser/`.

`ngsw-config.json` membagi sumber daya ke dua blok utama. Pertama, `assetGroups` untuk berkas milik aplikasi sendiri:
- `prefetch`: seluruh berkas diunduh saat instalasi atau deteksi versi baru. Cocok untuk group `app` (`/index.html`, `/*.css`, `/*.js`) agar siap dipakai offline.
- `lazy`: berkas baru di-cache saat pertama kali diminta. Cocok untuk ikon sekunder atau ilustrasi agar instalasi awal tetap hemat kuota cabang.

Kedua, `dataGroups` untuk respons API eksternal dengan dua strategi:
- `freshness` (network-first): mencoba jaringan dulu hingga batas `timeout` (misalnya `3s` pada `fincore-branch-ref`), lalu fallback ke cache selama belum melewati `maxAge` (`1h`). Cocok untuk data referensi cabang.
- `performance` (cache-first): mengembalikan cache langsung selama `maxAge` belum habis. Berbahaya untuk saldo, limit kredit, atau status persetujuan maker-checker karena bisa menampilkan data usang.

Pembaruan versi di `@angular/service-worker` bersifat **atomik**: bila unduhan satu chunk `v2` gagal di tengah jalan, worker menahan `v1` agar tidak terjadi kombinasi campuran yang memicu `ChunkLoadError`.

```mermaid
sequenceDiagram
    participant U as Teller (Browser)
    participant A as AppComponent / Signal
    participant SW as ngsw-worker.js
    participant S as Server / CDN
    U->>A: Buka portal.fincore.test
    SW->>S: Fetch ngsw.json (no-cache)
    S-->>SW: Hash manifest baru (v2)
    SW-->>A: Event VERSION_DETECTED
    SW->>S: Download chunk v2 yang berubah
    S-->>SW: 200 OK (seluruh hash cocok)
    SW-->>A: Event VERSION_READY
    A->>A: Cek hasUnsavedTransactionForm()
    alt Form transaksi aktif
        A-->>U: Tunda banner reload (aman)
    else Tidak ada draf terbuka
        A-->>U: Tampilkan tombol Muat Ulang Versi Baru
        U->>SW: activateUpdate() + location.reload()
    end
```

Karena itu, layanan `SwUpdate` wajib dihubungkan ke state form aplikasi. Reload paksa saat teller sedang menginput nominal besar akan menghapus state in-memory dan berisiko memicu entri ulang ganda. Kebijakan eksplisit seperti `shouldPromptReload(eventType, hasUnsavedTransactionForm)` pada Latihan 4 memastikan banner reload hanya muncul ketika aman.

### Antrean outbox offline di IndexedDB dengan Idempotency key dan kepatuhan UU PDP

Caching aset statis membuat halaman portal tetap bisa dibuka saat jaringan mati, tetapi belum menjawab kebutuhan operasional utama: bagaimana petugas cabang tetap dapat merekam draf transaksi tervalidasi ketika koneksi putus sementara? Pola arsitektur standar untuk masalah ini adalah **Transactional Outbox di sisi client**.

Alih-alih membiarkan permintaan `POST` gagal begitu saja lalu meminta pengguna mengklik ulang atau mengetik dari awal, aplikasi menulis draf operasi ke dalam antrean lokal yang tervalidasi secara ketat. Pada contoh implementasi ringkas di folder `kode/`, `OfflineOutboxService` memakai [Signal](../../../05-lampiran/glosarium.md#signal) Angular untuk menjaga kesederhanaan, determinisme pengujian di Vitest 5, serta integrasi langsung dengan komponen `OnPush` [Zoneless](../../../05-lampiran/glosarium.md#zoneless). Pada deployment production nyata, sumber penyimpanan belakang Signal tersebut diikat ke [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) asinkron agar antrean tetap bertahan ketika browser tertutup atau komputer cabang mengalami restart mendadak.

Tiga aturan domain FinCore wajib ditegakkan langsung pada pintu masuk (`enqueue`) antrean outbox:

1. **Integritas nominal integer (`BR-02`):** Nominal transaksi (`amountIdr`) wajib bilangan bulat positif (`Number.isInteger(draft.amountIdr) && draft.amountIdr > 0`). Memakai floating-point seperti `0.1 + 0.2` dalam draf offline dapat menghasilkan selisih sen atau rupiah saat rekonsiliasi batch selesai. Di lapisan tampilan, nominal tersebut diformat memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar tetap terbaca alami tanpa mengotori nilai model.
2. **Idempotensi pengiriman ulang (`BR-03`):** Setiap draf wajib membawa `idempotencyKey` unik (UUID v4 yang dibangkitkan sekali saat form siap di-submit, bukan tiap klik). Saat terjadi klik ganda atau retry `flushWhenOnline`, backend dan antrean client mendeduplikasi berdasarkan key tersebut agar mutasi hanya dieksekusi satu kali.
3. **Perlindungan PII sesuai [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-04`):** Karena perangkat cabang dipakai lintas shift, menyimpan NIK 16 digit plaintext di browser membuka risiko kebocoran saat perangkat hilang atau terkena [XSS](../../../05-lampiran/glosarium.md#xss). Karena itu, `OfflineOutboxService` menolak pola 16 digit NIK pada `note` dan `cif`.

Untuk siklus flush, setiap item baru dihapus setelah `sender(item)` sukses (HTTP `2xx`). Kegagalan bisnis permanen (`422`) dipindahkan ke daftar dead-letter untuk tinjauan manual agar tidak memicu retry tanpa akhir, sedangkan `409 Conflict` karena `idempotencyKey` sudah diproses server dianggap sukses idempoten yang aman dibersihkan.

### Perbandingan strategi penyimpanan browser dan isolasi data sensitif

Developer yang baru membangun fitur offline-first sering kali bingung memilih antara `localStorage`, `sessionStorage`, `Cache Storage`, dan `IndexedDB`. Keempatnya memiliki karakteristik performa, kapasitas, serta profil risiko berbeda yang perlu dicocokkan dengan sifat data FinCore.

| Mekanisme storage | Sifat eksekusi | Perkiraan kapasitas | Cocok untuk | Dilarang untuk |
|---|---|---|---|---|
| [Web Storage](../../../05-lampiran/glosarium.md#web-storage) (`localStorage`) | Sinkron (memblokir main thread) | ±5 MB | Preferensi tema, kerapatan tabel non-sensitif | Token sesi, NIK, antrean transaksi |
| `sessionStorage` | Sinkron, terhapus saat tab ditutup | ±5 MB | Filter UI sementara per tab | Antrean offline lintas restart, PII |
| Cache Storage (Service Worker) | Asinkron, berbasis `Request`/`Response` | Besar (berbasis kuota origin) | App shell ber-hash, referensi cabang read-only | Respons API nasabah, `POST` mutasi |
| [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) | Asinkron, transaksional NoSQL | Ratusan MB (kuota origin) | Antrean outbox offline tervalidasi, metadata sinkronisasi | NIK/password plaintext, rahasia kriptografi |

Perhatikan juga batas keamanan terhadap serangan [XSS](../../../05-lampiran/glosarium.md#xss). Seluruh storage di atas dapat dibaca oleh JavaScript yang berjalan di origin yang sama. Oleh sebab itu, pertahanan berlapis berupa header [CSP](../../../05-lampiran/glosarium.md#csp) ketat, Trusted Types (seperti yang dipelajari pada Modul 15), serta pembersihan menyeluruh seluruh `caches` dan object store IndexedDB saat tombol logout diklik merupakan syarat mutlak sebelum aplikasi PWA perbankan dinyatakan layak production.

### Legacy Bridge Note

Dalam praktik pemeliharaan aplikasi perbankan legacy di Indonesia, Anda hampir pasti akan menemui tiga pola lama yang menghambat rilis cepat dan stabilitas cache:

1. **HTML Application Cache (`<html manifest="app.appcache">`):** Sebelum Service Worker distandarkan, banyak aplikasi internal memakai AppCache. Kelemahan fatalnya adalah perilaku implisit yang sering mengunci pengguna pada versi HTML usang secara permanen: pembaruan manifest tidak bisa langsung diaktifkan, satu berkas gagal diunduh membatalkan seluruh cache secara senyap, dan menghapus AppCache yang rusak sering mengharuskan tim helpdesk menghapus data browser manual di puluhan cabang. Fitur ini sudah dihapus dari browser modern dan digantikan sepenuhnya oleh `@angular/service-worker` atau [Workbox](../../../05-lampiran/glosarium.md#workbox).
2. **Cache-busting query string manual (`app.js?v=20240115`):** Aplikasi Angular lama atau jQuery era terdahulu sering menambahkan parameter versi manual di `index.html`. Selain rawan lupa dinaikkan saat patch darurat, beberapa corporate proxy lama menolak menyimpan URL ber-query-string sehingga efisiensi CDN anjlok. Build system `@angular/build:application` modern menyelesaikan masalah ini otomatis lewat `outputHashing: "all"` yang menyematkan hash langsung di nama file.
3. **Bake-in `environment.prod.ts` dan `@angular/service-worker` konfigurasi default:** Pada repositori `NgModule` klasik dengan `SharedModule` raksasa dan inheritance class service bertumpuk, developer kerap menaruh URL API per lingkungan di `environment.prod.ts` lalu mengaktifkan `ng add @angular/pwa` tanpa meninjau `ngsw-config.json`. Akibatnya, `SharedModule` membuat bundle awal raksasa yang di-prefetch seluruhnya meski pengguna hanya membuka satu menu, `environment.prod.ts` memaksa rebuild berbeda untuk staging vs production, dan konfigurasi default tanpa aturan `dataGroups` maupun `navigationUrls` berisiko mengintersep URL `/api/**` atau endpoint callback OIDC Keycloak. Dengan arsitektur Angular 22 standalone, lazy loading per rute, `provideAppInitializer` runtime config, dan `ngsw-config.json` yang ketat, seluruh jebakan legacy tersebut dapat disingkirkan secara sistematis.

---

## Praktik

Pada bagian ini kita menelusuri seluruh berkas nyata di folder `./kode/` langkah demi langkah. Setiap blok kode menampilkan isi berkas yang persis sama dengan repositori pendamping agar Anda dapat mencocokkan perilaku runtime, konfigurasi Angular CLI, dan pengujian Vitest 5 secara presisi.

### Langkah 1 · Memeriksa dependensi dan konfigurasi build Angular 22

Langkah pertama adalah memastikan paket `@angular/service-worker` memiliki versi mayor dan patch yang selaras dengan `@angular/core` (`22.3.3`) serta toolchain TypeScript `6.0.3` dan Vitest `5.1.2`. Perbedaan versi antara `@angular/service-worker` dan `@angular/build` dapat menghasilkan skema `ngsw.json` yang tidak cocok dengan runtime worker.

```jsonc
// File: kode/package.json
{
  "name": "fincore-m24-pwa-offline",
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
    "@angular/service-worker": "22.3.3",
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

Selanjutnya periksa `angular.json`. Tiga pengaturan kunci untuk hosting dan PWA berada pada konfigurasi `production`: [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) (`maximumWarning: "500kB"`, `maximumError: "1MB"`), `outputHashing: "all"` agar setiap bundle JS/CSS mendapat content hash unik untuk caching `immutable`, serta `serviceWorker: "ngsw-config.json"` agar build otomatis menghasilkan `ngsw.json` dan `ngsw-worker.js`.

```jsonc
// File: kode/angular.json
{
  "$schema": "./node_modules/@angular/cli/lib/config/schema.json",
  "version": 1,
  "cli": {
    "analytics": false,
    "packageManager": "pnpm"
  },
  "newProjectRoot": "projects",
  "projects": {
    "fincore-m24": {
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
              "outputHashing": "all",
              "serviceWorker": "ngsw-config.json"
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
              "buildTarget": "fincore-m24:build:production"
            },
            "development": {
              "buildTarget": "fincore-m24:build:development"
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

Pastikan pula TypeScript berjalan pada mode strict penuh termasuk `strictTemplates: true` dan `strictInjectionParameters: true` di `tsconfig.json`. Konfigurasi ini memastikan kesalahan akses tipe pada template atau injeksi service terdeteksi sebelum artefak di-build ke CDN.

```jsonc
// File: kode/tsconfig.json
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

### Langkah 2 · Merancang ngsw-config.json untuk app shell dan API referensi cabang

Berkas `ngsw-config.json` menentukan secara eksplisit aset mana yang disimpan di perangkat cabang dan endpoint API mana yang boleh menerima fallback cache singkat. Di sini group `app` memakai `prefetch` untuk `/index.html`, `/*.css`, dan `/*.js`. Sementara itu, `dataGroups` hanya membuka caching `freshness` untuk `/api/v1/branches/**` dengan batas `maxSize: 20`, `maxAge: "1h"`, dan `timeout: "3s"`. Endpoint nasabah, mutasi, dan autentikasi sengaja **tidak** didaftarkan agar tidak pernah tersimpan di Cache Storage browser.

```jsonc
// File: kode/ngsw-config.json
{
  "$schema": "./node_modules/@angular/service-worker/config/schema.json",
  "index": "/index.html",
  "assetGroups": [
    {
      "name": "app",
      "installMode": "prefetch",
      "resources": {
        "files": ["/index.html", "/*.css", "/*.js"]
      }
    }
  ],
  "dataGroups": [
    {
      "name": "fincore-branch-ref",
      "urls": ["/api/v1/branches/**"],
      "cacheConfig": {
        "strategy": "freshness",
        "maxSize": 20,
        "maxAge": "1h",
        "timeout": "3s"
      }
    }
  ]
}
```

Ketika Anda memperluas konfigurasi ini untuk portal FinCore penuh yang memiliki ikon, terjemahan, atau halaman panduan bantuan, tambahkan `assetGroups` terpisah bernama `assets` dengan `installMode: "lazy"` dan `updateMode: "prefetch"`. Dengan pemisahan tersebut, pemuatan awal tetap ringan sementara pembaruan aset yang sudah pernah diakses tetap disinkronkan di latar belakang.

### Langkah 3 · Mendaftarkan provideServiceWorker dalam aplikasi Zoneless

Registrasi Service Worker pada Angular 22 standalone dilakukan lewat fungsi provider `provideServiceWorker` di `src/app/app.config.ts`. Perhatikan dua detail penting: opsi `enabled: !isDevMode()` mencegah Service Worker meng-cache berkas lokal saat `ng serve` sehingga alur development tidak terganggu, dan `registrationStrategy: 'registerWhenStable:30000'` menunda registrasi hingga aplikasi selesai melakukan rendering awal (atau paling lambat 30 detik) agar tidak berebut bandwidth dengan pemuatan [LCP](../../../05-lampiran/glosarium.md#lcp).

```ts
// File: src/app/app.config.ts
import {
  type ApplicationConfig,
  isDevMode,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
```

Entry point `src/main.ts` dan shell HTML `src/index.html` tetap ramping karena seluruh kapabilitas Service Worker dan change detection Zoneless disuntikkan via `appConfig`.

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => {
  console.error('Gagal bootstrap FinCore M24:', err);
});
```

```html
<!-- File: src/index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>FinCore M24 · Hosting, CDN &amp; PWA Offline Outbox</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <fc-root></fc-root>
  </body>
</html>
```

```css
/* File: src/styles.css */
:root {
  font-family: system-ui, -apple-system, sans-serif;
}
```

### Langkah 4 · Membangun OfflineOutboxService yang menegakkan BR-02, BR-03, dan BR-04

Service `OfflineOutboxService` mengemas seluruh invariant bisnis antrean offline dalam satu titik. Nilai `queueSignal` bersifat privat dan diekspos keluar hanya melalui `this.queue = this.queueSignal.asReadonly()` agar komponen UI tidak dapat memutasi array antrean secara langsung tanpa melewati validasi aturan bisnis.

```ts
// File: src/app/core/offline-outbox.service.ts
import { Injectable, signal } from '@angular/core';

export interface OfflineDraftItem {
  readonly idempotencyKey: string;
  readonly cif: string;
  readonly amountIdr: number;
  readonly note: string;
}

@Injectable({ providedIn: 'root' })
export class OfflineOutboxService {
  private readonly queueSignal = signal<readonly OfflineDraftItem[]>([]);
  readonly queue = this.queueSignal.asReadonly();

  enqueue(draft: OfflineDraftItem): boolean {
    if (!Number.isInteger(draft.amountIdr) || draft.amountIdr <= 0) {
      throw new Error('BR-02: Nominal draf offline wajib integer positif.');
    }
    if (/\b\d{16}\b/.test(draft.note) || /\b\d{16}\b/.test(draft.cif)) {
      throw new Error(
        'BR-04: Dilarang menyimpan NIK 16 digit plaintext di outbox offline.'
      );
    }
    if (
      this.queueSignal().some((q) => q.idempotencyKey === draft.idempotencyKey)
    ) {
      return false;
    }
    this.queueSignal.update((list) => [...list, draft]);
    return true;
  }

  async flushWhenOnline(
    sender: (item: OfflineDraftItem) => Promise<void>
  ): Promise<number> {
    const pending = [...this.queueSignal()];
    let sent = 0;
    for (const item of pending) {
      await sender(item);
      this.queueSignal.update((list) =>
        list.filter((q) => q.idempotencyKey !== item.idempotencyKey)
      );
      sent += 1;
    }
    return sent;
  }
}
```

Perhatikan beberapa pilihan desain penting pada implementasi di atas:
- Nilai balik `boolean` pada `enqueue` membedakan penolakan keras akibat pelanggaran aturan keamanan/domain (`throw new Error` untuk `BR-02` dan `BR-04`) dari deduplikasi normal yang sifatnya idempoten (`return false` saat `idempotencyKey` sudah terdaftar).
- Pada `flushWhenOnline`, kita menyalin array `const pending = [...this.queueSignal()]` terlebih dahulu lalu menghapus item satu per satu setelah `await sender(item)` sukses. Jika item ke-2 gagal karena koneksi tiba-tiba putus kembali, item ke-1 sudah terhapus dengan bersih dan item ke-2 beserta sisanya tetap aman di antrean untuk percobaan berikutnya.
- Saat mengintegrasikannya dengan [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) di production, cukup tambahkan adaptor repository asinkron yang dipanggil sebelum mengubah `queueSignal`, sehingga antrean tetap terisolasi dari detail library browser.

### Langkah 5 · Menampilkan status antrean reaktif dengan OnPush dan Signal

Komponen root `AppComponent` menggunakan `ChangeDetectionStrategy.OnPush` dan membaca `outbox.queue().length` secara langsung di template. Di mode Zoneless Angular 22, pembacaan Signal di dalam template otomatis mendaftarkan komponen sebagai konsumen reaktif: setiap kali `enqueue` atau `flushWhenOnline` memperbarui `queueSignal`, hanya view komponen yang terdampak yang di-render ulang tanpa perlu `Zone.js` maupun pemanggilan manual `markForCheck()`.

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { OfflineOutboxService } from './core/offline-outbox.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M24 · Hosting, CDN &amp; PWA Offline Outbox</h1>
      <p data-testid="outbox-count">
        Antrean offline: {{ outbox.queue().length }}
      </p>
    </main>
  `,
})
export class AppComponent {
  readonly outbox = inject(OfflineOutboxService);
}
```

### Langkah 6 · Menulis pengujian integrasi Vitest 5 dan skrip verifikasi

Pengujian otomatis di `src/app/app.component.spec.ts` memverifikasi perilaku krusial di lingkungan Zoneless dengan `TestBed`: penolakan NIK 16 digit (`BR-04`), deduplikasi `idempotencyKey` (`BR-03`), dan pengurasan antrean via `flushWhenOnline`.

```ts
// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { OfflineOutboxService } from './core/offline-outbox.service';

describe('Modul 24 · PWA Offline Outbox (BR-03 & BR-04)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('mendeduplikasi idempotencyKey BR-03, menolak NIK BR-04, dan mem-flush saat online', async () => {
    const outbox = TestBed.inject(OfflineOutboxService);
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    expect(() =>
      outbox.enqueue({
        idempotencyKey: 'KEY-BAD',
        cif: 'CIF-01',
        amountIdr: 50000,
        note: 'NIK 3171000000000001',
      })
    ).toThrow(/BR-04/);

    expect(
      outbox.enqueue({
        idempotencyKey: 'KEY-1',
        cif: 'CIF-01',
        amountIdr: 250000,
        note: 'Setoran cabang',
      })
    ).toBe(true);
    expect(
      outbox.enqueue({
        idempotencyKey: 'KEY-1',
        cif: 'CIF-01',
        amountIdr: 250000,
        note: 'Duplikat klik',
      })
    ).toBe(false);
    expect(outbox.queue()).toHaveLength(1);

    const flushed = await outbox.flushWhenOnline(async () => {});
    expect(flushed).toBe(1);
    expect(outbox.queue()).toHaveLength(0);
  });
});
```

Skrip `uji.ps1` mengotomatisasi tujuh pemeriksaan: versi Node.js (>= 26) dan pnpm (>= 10), build production `kode/` penghasil `ngsw.json` dan `ngsw-worker.js`, `typecheck`, Vitest 5 pada `kode/` dan `solusi/latihan-1..4`, header `File:`, serta kebersihan encoding bebas BOM/NUL.

```powershell
# File: uji.ps1
$ErrorActionPreference = 'Stop'

Write-Host "=== Menguji Modul 24 Angular (PWA Service Worker & Offline Outbox) ===" -ForegroundColor Cyan

$nodeMajor = [int]((node -v).TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 26) { throw "Node.js >= 26 wajib terpasang (ditemukan $(node -v))." }
$pnpmMajor = [int]((pnpm -v).Split('.')[0])
if ($pnpmMajor -lt 10) { throw "pnpm >= 10 wajib terpasang (ditemukan $(pnpm -v))." }
Write-Host "LULUS  [1/7] Node.js $(node -v) dan pnpm $(pnpm -v)" -ForegroundColor Green

$modulDir = Split-Path -Parent $PSScriptRoot
Push-Location $PSScriptRoot
try {
  pnpm install --frozen-lockfile --silent
  if ($LASTEXITCODE -ne 0) { throw "pnpm install gagal di kode/" }
  pnpm run build
  if ($LASTEXITCODE -ne 0) { throw "ng build gagal di kode/" }
  pnpm run typecheck
  if ($LASTEXITCODE -ne 0) { throw "tsc --noEmit gagal di kode/" }
  pnpm test
  if ($LASTEXITCODE -ne 0) { throw "ng test gagal di kode/" }
  Write-Host "LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)" -ForegroundColor Green
} finally {
  Pop-Location
}

1..4 | ForEach-Object {
  $latihanDir = Join-Path $modulDir "solusi\latihan-$_"
  if (-not (Test-Path (Join-Path $latihanDir "pnpm-lock.yaml"))) {
    throw "pnpm-lock.yaml wajib ada di solusi/latihan-$_"
  }
  Push-Location $latihanDir
  try {
    pnpm install --frozen-lockfile --silent
    if ($LASTEXITCODE -ne 0) { throw "pnpm install gagal di latihan-$_" }
    pnpm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "typecheck gagal di latihan-$_" }
    pnpm test
    if ($LASTEXITCODE -ne 0) { throw "test gagal di latihan-$_" }
  } finally {
    Pop-Location
  }
}
Write-Host "LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)" -ForegroundColor Green

$extRegex = '\.(ts|tsx|css|html|js|mjs)$'
$roots = @($PSScriptRoot) + (1..4 | ForEach-Object { Join-Path $modulDir "solusi\latihan-$_" })
foreach ($root in $roots) {
  $files = Get-ChildItem -Path $root -Recurse -File | Where-Object {
    $_.FullName -notmatch '\\(node_modules|dist|\.angular)\\' -and $_.Name -match $extRegex
  }
  foreach ($f in $files) {
    $rel = [IO.Path]::GetRelativePath($root, $f.FullName).Replace('\', '/')
    $firstLine = (Get-Content -Path $f.FullName -TotalCount 1)
    if ($firstLine -notmatch [regex]::Escape("File: $rel")) {
      throw "Header 'File: $rel' tidak ditemukan pada baris 1 berkas $($f.FullName)"
    }
  }
}
Write-Host "LULUS  [4/7] Header File: di semua berkas kode" -ForegroundColor Green

foreach ($root in $roots) {
  $allFiles = Get-ChildItem -Path $root -Recurse -File | Where-Object {
    $_.FullName -notmatch '\\(node_modules|dist|\.angular)\\'
  }
  foreach ($f in $allFiles) {
    $bytes = [IO.File]::ReadAllBytes($f.FullName)
    if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
      throw "UTF-8 BOM ditemukan pada $($f.FullName)"
    }
    if ($bytes -contains 0) {
      throw "Byte NUL ditemukan pada $($f.FullName)"
    }
  }
}
Write-Host "LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL" -ForegroundColor Green

$required = @(
  "pnpm-lock.yaml",
  "angular.json",
  "ngsw-config.json",
  "tsconfig.json",
  "src\app\core\offline-outbox.service.ts",
  "src\app\app.config.ts",
  "src\app\app.component.spec.ts"
)
foreach ($r in $required) {
  if (-not (Test-Path (Join-Path $PSScriptRoot $r))) {
    throw "Berkas wajib hilang: $r"
  }
}
Write-Host "LULUS  [6/7] Struktur kode/, ngsw-config.json & pnpm-lock.yaml lengkap" -ForegroundColor Green

$cfgSrc = Get-Content -Path (Join-Path $PSScriptRoot "src\app\app.config.ts") -Raw
if ($cfgSrc -notmatch 'provideServiceWorker') {
  throw "provideServiceWorker wajib terdaftar di app.config.ts"
}
if (-not (Test-Path (Join-Path $PSScriptRoot "dist\fincore-m24\browser\ngsw.json")) -or -not (Test-Path (Join-Path $PSScriptRoot "dist\fincore-m24\browser\ngsw-worker.js"))) {
  throw "Artefak Service Worker (ngsw.json dan ngsw-worker.js) wajib dihasilkan oleh ng build"
}
Write-Host "LULUS  [7/7] Service Worker & Offline Outbox BR-03/BR-04 terverifikasi" -ForegroundColor Green
Write-Host "SEMUA LULUS (7/7 pemeriksaan Modul 24 Angular)." -ForegroundColor Cyan
```

### Menjalankan dan menguji

Masuk ke direktori `kode/` dan jalankan rangkaian perintah PowerShell berikut untuk menginstal dependensi, mem-build artefak Service Worker production, memeriksa tipe, menjalankan unit test Vitest 5, serta menjalankan verifikasi penuh seluruh modul:

```powershell
cd 03-angular/bagian-5-devops-dan-operasi/24-hosting-cdn-caching-dan-pwa-offline-first/kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1` adalah seluruh tujuh pemeriksaan hijau beserta kepastian bahwa berkas `dist\fincore-m24\browser\ngsw.json` dan `dist\fincore-m24\browser\ngsw-worker.js` benar-benar terbentuk:

```text
=== Menguji Modul 24 Angular (PWA Service Worker & Offline Outbox) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, ngsw-config.json & pnpm-lock.yaml lengkap
LULUS  [7/7] Service Worker & Offline Outbox BR-03/BR-04 terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 24 Angular).
```

---

## Konvensi & best practice production

Pada lingkungan hosting Nginx dan CDN FinCore Portal, header HTTP tidak boleh diserahkan ke nilai default server. Terapkan pemisahan lokasi eksplisit di konfigurasi Nginx (atau edge cache rules CDN yang setara):

```nginx
# File: deploy/nginx-fincore.conf (contoh referensi konfigurasi production)
server {
    listen 8080;
    server_name portal.fincore.test;
    root /usr/share/nginx/html;
    index index.html;

    # Aset statis ber-hash dari ng build (outputHashing: all)
    location ~* \.(?:js|css|woff2|svg|png)$ {
        add_header Cache-Control "public, max-age=31536000, immutable" always;
        add_header Vary "Accept-Encoding" always;
        try_files $uri =404;
    }

    # App shell, manifest PWA, dan Service Worker wajib revalidasi
    location ~* ^/(?:index\.html|ngsw\.json|ngsw-worker\.js|manifest\.webmanifest)$ {
        add_header Cache-Control "no-cache, must-revalidate" always;
        try_files $uri =404;
    }

    # Runtime config (Modul 22) tidak boleh di-cache sama sekali
    location = /config.json {
        add_header Cache-Control "no-store" always;
        try_files $uri =404;
    }

    # SPA fallback untuk deep-link Angular Router
    location / {
        add_header Cache-Control "no-cache, must-revalidate" always;
        try_files $uri /index.html;
    }
}
```

> [!IMPORTANT]
> **Di production:** Wajib terapkan pembersihan menyeluruh client-side state ketika sesi berakhir (logout manual atau timeout idle 15 menit): hapus object store outbox non-pending yang terkait pengguna lama, panggil `caches.delete(...)` untuk data group berbasis API, dan pastikan endpoint `/api/**` yang memuat PII selalu mengembalikan `Cache-Control: private, no-store`. Aktifkan pula pemantauan [RUM](../../../05-lampiran/glosarium.md#rum) berbasis [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry) untuk metrik [LCP](../../../05-lampiran/glosarium.md#lcp), [INP](../../../05-lampiran/glosarium.md#inp), [CLS](../../../05-lampiran/glosarium.md#cls), rasio `VERSION_INSTALLATION_FAILED`, serta umur rata-rata item tertahan di antrean outbox agar regresi caching atau gangguan jaringan cabang terdeteksi sebelum pengguna melapor ke helpdesk.

Selain konfigurasi header di atas, biasakan lima praktik operasional berikut pada pipeline rilis Anda:

- **Pertahankan file chunk versi sebelumnya selama masa transisi rolling deploy:** Saat deployment `v2` baru saja menyala di origin dan CDN mulai meng-invalidasi `index.html`, pengguna yang masih membuka tab `v1` mungkin melakukan navigasi lazy route yang mencoba memuat chunk `v1`. Menyimpan aset ber-hash dari 1–2 rilis terakhir di object storage CDN (misalnya selama 7 hari) mencegah lonjakan `404 ChunkLoadError` bagi tab yang berumur panjang.
- **Jangan pernah menaruh `ngsw-worker.js` di balik caching `immutable`:** Jika `ngsw-worker.js` atau `ngsw.json` diberi `max-age=31536000`, browser akan kehilangan kemampuan mendeteksi rilis baru selama satu tahun penuh tanpa intervensi manual `safety-worker.js`.
- **Periksa `navigationUrls` pada `ngsw-config.json`:** Jika aplikasi berbagi domain yang sama dengan endpoint backend OIDC seperti `/oauth2/**`, `/auth/**`, atau dokumentasi `/swagger/**`, kecualikan pola tersebut (`"!/auth/**"`, `"!/api/**"`) agar Service Worker tidak mengembalikan `index.html` sebagai respons palsu ketika pengguna login.
- **Sediakan `safety-worker.js` sebagai prosedur kill-switch:** Simpan pemahaman tim on-call tentang cara mendaftarkan `safety-worker.js` bawaan `@angular/service-worker` untuk mencabut registrasi worker yang bermasalah secara cepat apabila terjadi insiden fatal pada konfigurasi `ngsw-config.json`.
- **Selaraskan `Vary` dan kompresi CDN:** Aktifkan [Brotli](../../../05-lampiran/glosarium.md#brotli) di CDN edge untuk teks (`js`, `css`, `html`, `json`, `svg`) dan verifikasi melalui `curl -I` bahwa respons benar-benar menyertakan `Content-Encoding: br` dan `Vary: Accept-Encoding`.

---

## Kesalahan umum (anti-pattern)

Bagian ini menyoroti empat kesalahan implementasi caching dan PWA yang paling sering memicu insiden di lingkungan perbankan internal maupun aplikasi enterprise berskala besar.

### 1. Memberi `max-age` panjang ke `index.html` dan `ngsw.json`

**Kode salah (Nginx):**

```nginx
location / {
    add_header Cache-Control "public, max-age=604800";
    try_files $uri /index.html;
}
```

**Akibatnya:** Setelah tim merilis perbaikan celah keamanan atau perubahan validasi nominal `BR-02`, browser cabang tetap memakai `index.html` dan `ngsw.json` lama hingga tujuh hari penuh. Ketika chunk versi lama sudah dibersihkan dari server, pengguna yang membuka rute lazy langsung mendapati layar putih akibat `404`.

**Kode benar:** Pisahkan `index.html` serta `ngsw.json` dengan `Cache-Control: no-cache, must-revalidate`, dan hanya berikan `public, max-age=31536000, immutable` kepada aset yang benar-benar memiliki hash konten pada nama berkasnya.

### 2. Meng-cache endpoint API nasabah dengan `dataGroups` atau header CDN `public`

**Kode salah (`ngsw-config.json`):**

```jsonc
"dataGroups": [
  {
    "name": "all-api",
    "urls": ["/api/**"],
    "cacheConfig": {
      "strategy": "performance",
      "maxSize": 100,
      "maxAge": "1d"
    }
  }
]
```

**Akibatnya:** Seluruh data sensitif termasuk profil nasabah, NIK, saldo, dan antrean persetujuan maker-checker (`BR-01`) tersimpan di disk browser selama satu hari penuh dan dibaca dengan strategi cache-first. Seorang supervisor dapat melihat status transaksi yang sebenarnya sudah disetujui atau ditolak oleh checker lain, bahkan data nasabah berisiko bocor ke operator shift berikutnya pada komputer bersama.

**Kode benar:** Batasi `dataGroups` hanya pada endpoint referensi publik/internal non-PII dengan strategi `freshness` serta `maxAge` singkat (seperti `/api/v1/branches/**` dengan `maxAge: "1h"` dan `timeout: "3s"`). Pastikan server selalu menandai API PII dengan `Cache-Control: private, no-store`.

### 3. Memaksa `location.reload()` seketika pada `VERSION_READY` tanpa memeriksa form aktif

**Kode salah:**

```ts
// Anti-pattern: mengganggu teller di tengah input transaksi
swUpdate.versionUpdates.subscribe((evt) => {
  if (evt.type === 'VERSION_READY') {
    window.location.reload();
  }
});
```

**Akibatnya:** Di tengah jam sibuk layanan cabang, deployment patch di kantor pusat memicu reload mendadak pada ratusan komputer teller secara serentak. Draf transaksi yang belum sempat dikirim lenyap dari memori, dan sebagian petugas menginput ulang transaksi secara tergesa-gesa tanpa sadar apakah pengiriman sebelumnya sudah diproses.

**Kode benar:** Terapkan pengecekan kondisi form seperti pada `shouldPromptReload` (Latihan 4) — tunda prompt atau tampilkan notifikasi non-intrusif di sudut layar sehingga teller sendiri yang memilih kapan memanggil `swUpdate.activateUpdate()` setelah seluruh formulir selesai disimpan.

### 4. Menyimpan NIK plaintext dan mengabaikan `idempotencyKey` pada outbox offline

**Kode salah:**

```ts
// Anti-pattern: melanggar BR-03 dan BR-04
localStorage.setItem(
  'offline-queue',
  JSON.stringify([{ cif: '3171000000000001', amount: 250000.5 }])
);
```

**Akibatnya:** Tiga aturan bisnis dilanggar sekaligus: nominal pecahan floating-point melanggar `BR-02`, ketiadaan `idempotencyKey` memicu risiko duplikasi transfer saat jaringan cabang berkedip (`BR-03`), dan penyimpanan NIK 16 digit plaintext di `localStorage` sinkron melanggar `BR-04` serta [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

**Kode benar:** Gunakan `OfflineOutboxService` yang menolak nilai non-integer dan pola 16 digit NIK, melakukan deduplikasi berdasarkan `idempotencyKey`, dan pada implementasi production menyimpan data secara asinkron di [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) terstruktur.

> [!WARNING]
> **Jebakan:** Banyak tim menguji aplikasi PWA hanya lewat mode `ng serve` lalu heran karena Service Worker tidak pernah aktif atau `dataGroups` terlihat tidak bekerja. Ingat bahwa `provideServiceWorker` di `src/app/app.config.ts` memakai `enabled: !isDevMode()`. Untuk menguji perilaku nyata `ngsw-worker.js`, `ngsw.json`, serta simulasi mode offline DevTools, Anda **wajib** menjalankan `pnpm run build` lalu menyajikan isi folder `dist/fincore-m24/browser/` melalui HTTP server statis lokal (seperti Nginx Docker atau `npx http-server`) pada `localhost` atau HTTPS.

---

## Di dunia nyata

Bayangkan skenario operasional pada **Bank Nusantara Digital** (bank fiktif edukasi untuk domain `*.fincore.test`). Pada pagi hari tanggal gajian, lebih dari 180 kantor cabang pembantu di wilayah Indonesia Tengah dan Timur membuka FinCore Portal secara bersamaan. Sebanyak 15 kantor cabang pembantu di wilayah kepulauan mengandalkan koneksi satelit VSAT dengan latensi rata-rata 650 ms dan sering mengalami putus koneksi 2–4 menit ketika hujan lebat.

Sebelum perbaikan caching dan PWA diterapkan, setiap kali teller membuka ulang tab karena halaman macet, browser menarik ulang bundle penuh sekitar 600 kB melalui tautan VSAT yang lambat. Rata-rata [LCP](../../../05-lampiran/glosarium.md#lcp) di cabang terpencil menembus 9 detik, dan beberapa laporan insiden mencatat transaksi setoran ganda karena teller mengira klik pertama tidak terkirim ketika layar berhenti merespons.

Setelah arsitektur Modul 24 diterapkan secara bertahap pada `portal.fincore.test`:

- Aset JavaScript dan CSS ber-hash di-cache di CDN edge regional (`cdn.fincore.test`) dengan `Cache-Control: public, max-age=31536000, immutable` dan kompresi Brotli, serta di-prefetch oleh `@angular/service-worker`. Pembukaan portal pagi hari menjadi instan karena browser hanya melakukan revalidasi kecil terhadap `index.html` dan `ngsw.json`.
- Data referensi cabang dan kode unit kerja (`/api/v1/branches/**`) dilayani lewat strategi `freshness` dengan `timeout: "3s"`, sehingga daftar cabang tetap tersedia ketika satelit mengalami lonjakan latensi.
- Ketika koneksi benar-benar putus, petugas `TELLER_MAKER` masih dapat merekam draf validasi lokal ke `OfflineOutboxService` dengan nominal integer Rupiah (misalnya `Rp 1.500.000` disimpan sebagai `1500000` dan diformat dengan `Intl.NumberFormat('id-ID')`), membawa `idempotencyKey` unik (`BR-03`), dan secara otomatis memblokir NIK 16 digit agar tidak pernah menetap di browser (`BR-04`).
- Ketika koneksi kembali normal, outbox mengirim draf berurutan ke BFF (`api.fincore.test`). Persetujuan transaksi bernilai besar tetap mewajibkan alur dual control maker-checker (`BR-01`) oleh `SUPERVISOR_CHECKER` saat koneksi online — tindakan otorisasi final **tidak pernah** dijalankan offline karena keputusan risiko dan verifikasi saldo real-time wajib berasal dari server core banking.
- Saat tim platform merilis patch keamanan pukul 11.00 WIB, `SwUpdate` mengunduh chunk baru di latar belakang secara senyap tanpa mengganggu teller yang sedang memproses antrean. Banner pembaruan baru tampil setelah form transaksi kosong dan petugas menekan tombol konfirmasi reload.

Hasilnya adalah keseimbangan sehat antara kecepatan di kantor pusat, ketahanan di daerah jaringan tidak stabil, serta kepatuhan penuh terhadap prinsip keamanan data dan audit perbankan.

---

## Latihan

Empat latihan berikut mengisolasi logika inti hosting, CDN caching, dan PWA dalam fungsi murni yang diuji memakai Vitest 5. Bandingkan hasil pekerjaan Anda dengan implementasi acuan di folder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`.

1. **[Dasar] Latihan 1 · Validator `ngsw-config.json` (`solusi/latihan-1/`):** Implementasikan fungsi `validateNgswConfig(cfg)` di `src/ngsw-validator.ts` untuk memvalidasi secara cepat di CI bahwa konfigurasi Service Worker memiliki `index: '/index.html'` dan daftar `assetGroups` tidak kosong. Gunakan berkas referensi `solusi/latihan-1/src/ngsw-validator.ts` dan test `solusi/latihan-1/test/ngsw-validator.test.ts`.
   - *Kriteria selesai:* `validateNgswConfig({ index: '/index.html', assetGroups: [{ name: 'app' }] })` mengembalikan `true`, kasus `index` selain `'/index.html'` atau `assetGroups` kosong mengembalikan `false`, serta `pnpm run typecheck && pnpm test` di folder `solusi/latihan-1/` lulus 100%.

2. **[Menengah] Latihan 2 · Kebijakan `Cache-Control` CDN (`solusi/latihan-2/`):** Bangun fungsi `resolveCdnCachePolicy(resourceKind)` di `src/cdn-policy.ts` yang memetakan tiga jenis sumber daya (`'hashed-bundle'`, `'app-shell'`, `'pii-api'`) ke header `Cache-Control` yang tepat untuk CDN dan Nginx. Verifikasi dengan `solusi/latihan-2/test/cdn-policy.test.ts`.
   - *Kriteria selesai:* `'hashed-bundle'` mengembalikan `'public, max-age=31536000, immutable'`, `'app-shell'` mengembalikan `'no-cache, must-revalidate'`, `'pii-api'` mengembalikan `'private, no-store'`, serta `pnpm run typecheck && pnpm test` di folder `solusi/latihan-2/` lulus 100%.

3. **[Menengah] Latihan 3 · Enqueue outbox murni `BR-03` & `BR-04` (`solusi/latihan-3/`):** Rancang fungsi pure immutable `enqueueOfflineDraft(queue, item)` di `src/outbox-enqueue.ts` yang menolak `item.note` berisi pola NIK 16 digit (`BR-04`) dan mengembalikan referensi array lama tanpa duplikasi bila `item.idempotencyKey` sudah ada (`BR-03`). Uji dengan `solusi/latihan-3/test/outbox-enqueue.test.ts`.
   - *Kriteria selesai:* Entri dengan `idempotencyKey` duplikat tidak menambah panjang antrean (tidak memutasi array input), entri dengan string 16 digit melempar `Error` berpesan `BR-04`, serta `pnpm run typecheck && pnpm test` di folder `solusi/latihan-3/` lulus 100%.

4. **[Tantangan] Latihan 4 · Kebijakan prompt reload `SwUpdate` (`solusi/latihan-4/`):** Implementasikan fungsi `shouldPromptReload(eventType, hasUnsavedTransactionForm)` di `src/sw-update-policy.ts` yang hanya mengizinkan aplikasi menawarkan prompt reload ketika event bernilai `'VERSION_READY'` dan tidak ada formulir transaksi aktif yang belum tersimpan. Uji dengan `solusi/latihan-4/test/sw-update-policy.test.ts`.
   - *Kriteria selesai:* Hanya kombinasi `('VERSION_READY', false)` yang mengembalikan `true`; seluruh kombinasi lain (`VERSION_DETECTED`, `VERSION_INSTALLATION_FAILED`, atau `hasUnsavedTransactionForm: true`) mengembalikan `false`, serta `pnpm run typecheck && pnpm test` di folder `solusi/latihan-4/` lulus 100%.

---

## Ringkasan

- Pisahkan sumber daya web menjadi tiga kebijakan caching tegas: bundle ber-hash (`public, max-age=31536000, immutable`), app shell dan manifest (`no-cache, must-revalidate`), serta API sensitif/PII (`private, no-store`).
- Gunakan [ETag](../../../05-lampiran/glosarium.md#etag) untuk validasi bersyarat `304 Not Modified` pada `index.html`/`ngsw.json` serta pasang `Vary: Accept-Encoding` (dan `Origin` bila lintas origin) agar CDN tidak menukar varian respons antar-klien.
- `@angular/service-worker` memakai `ngsw-config.json` untuk menyusun manifest hash atomik: pakai `prefetch` untuk app shell inti (`app`), `lazy` untuk aset sekunder, dan `freshness` dengan timeout singkat hanya pada API referensi non-PII.
- Selalu daftarkan `provideServiceWorker` dengan `enabled: !isDevMode()` dan kelola pembaruan versi lewat `SwUpdate` agar reload aplikasi tidak memutus pengisian form transaksi aktif.
- Bangun antrean outbox offline yang menegakkan nominal integer Rupiah (`BR-02`), deduplikasi [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) (`BR-03`), serta pemblokiran penyimpanan NIK 16 digit plaintext (`BR-04` / UU PDP).
- Uji perilaku nyata Service Worker dari hasil build production (`dist/fincore-m24/browser/`) melalui server statis lokal karena `ng serve` menonaktifkan registrasi worker.
- Hindari warisan legacy seperti HTML AppCache, query string cache-busting manual (`?v=123`), dan pemetaan `dataGroups` generik `/api/**` yang berisiko menyimpan data sensitif.

---

## Referensi resmi

- [Angular Docs: Service Workers & PWA](https://angular.dev/ecosystem/service-workers)
- [Angular Docs: Service Worker Configuration (`ngsw-config.json`)](https://angular.dev/ecosystem/service-workers/config)
- [Angular Docs: Communicating with the Service Worker (`SwUpdate`)](https://angular.dev/ecosystem/service-workers/communications)
- [MDN Web Docs: HTTP Caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching)
- [MDN Web Docs: Cache-Control Header](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)
- [MDN Web Docs: IndexedDB API](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)
- [web.dev: Progressive Web Apps](https://web.dev/explore/progressive-web-apps)

---

## Checkpoint capstone

Checklist integrasi modul ini pada [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md):

- [x] `@angular/service-worker` dan antrean outbox offline tervalidasi terpasang pada [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).
- [ ] Pastikan konfigurasi header CDN dan Nginx untuk `portal.fincore.test` telah memisahkan aset ber-hash (`immutable`), `index.html`/`ngsw.json` (`no-cache, must-revalidate`), `config.json` (`no-store`), dan API PII (`private, no-store`) sebelum tahap uji penetrasi akhir.

---

**Navigasi:** [← Modul 23: CI/CD, Security & Feature Flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Bagian V: DevOps & Operasi](../README.md) · [Modul 25: Internationalization & Multi-Timezone →](../../bagian-6-integrasi-dan-topik-khusus/25-internationalization-format-indonesia-dan-multi-timezone/README.md) · [Silabus](../../../SILABUS.md)
