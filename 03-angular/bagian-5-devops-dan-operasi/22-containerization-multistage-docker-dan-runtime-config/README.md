# Modul 22 · Containerization, Multi-Stage Docker & Runtime Config

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian V:** DevOps & operasi · **Level:** Lanjut · **Estimasi:** ±4 jam
> **Prasyarat:** Menguasai `appConfig`, `HttpClient`, dan arsitektur modular (Modul 01, 09, 18–20).

Modul ini membahas cara mengemas portal **FinCore** berbasis Angular 22 ke dalam container Docker multi-stage yang ramping, deterministik, dan berjalan sebagai user non-root (baik Nginx untuk SPA murni maupun Node.js untuk `@angular/ssr`). Anda juga akan merancang mekanisme **build once, deploy anywhere** menggunakan [Runtime config](../../../05-lampiran/glosarium.md#runtime-config) (`/config.json`) yang dimuat dan divalidasi sebelum aplikasi melakukan bootstrap melalui `provideAppInitializer()`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan dua topologi container Angular 22 untuk production — server statis Nginx non-root (`nginxinc/nginx-unprivileged`) bagi aplikasi SPA ([CSR](../../../05-lampiran/glosarium.md#csr)) dan runtime Node.js non-root bagi aplikasi hybrid `@angular/ssr` — berdasarkan kebutuhan [SSR](../../../05-lampiran/glosarium.md#ssr), latensi, serta beban operasi.
2. Merancang `Dockerfile` multi-stage yang memanfaatkan cache layer `pnpm`, memisahkan artefak build dari runtime image, mengecualikan berkas sensitif melalui `.dockerignore`, serta menjalankan proses sebagai user non-root dengan `HEALTHCHECK` yang akurat.
3. Mengimplementasikan pemuatan dan validasi skema [Runtime config](../../../05-lampiran/glosarium.md#runtime-config) (`/config.json`) secara fail-fast menggunakan `provideAppInitializer()`, `HttpClient`, dan Signal read-only sehingga satu digest image Docker dapat di-deploy ke Development, Staging, UAT, dan Production tanpa rebuild.
4. Mengonfigurasi `nginx.conf` untuk fallback routing SPA (`try_files`), header [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) yang memisahkan berkas mutable (`/config.json`, `/index.html`) dari asset immutable ber-hash (`.js`, `.css`), kompresi gzip atau [Brotli](../../../05-lampiran/glosarium.md#brotli), serta security headers seperti [CSP](../../../05-lampiran/glosarium.md#csp).
5. Mengaudit kepatuhan keamanan container, kebijakan caching, dan prinsip build-once pada proyek Angular menggunakan test otomatis di Vitest 5.
6. Memigrasi aplikasi Angular legacy yang masih mengandalkan `fileReplacements` (`environment.prod.ts`) dan `APP_INITIALIZER` lama menuju pola runtime configuration modern yang aman terhadap audit kepatuhan.

---

## Konsep

### Masalah yang diselesaikan

Saat masih dijalankan di laptop lewat `ng serve`, batas antara build-time dan runtime terasa kabur. URL backend lokal dan flag fitur bisa diubah langsung di TypeScript lalu HMR menyegarkan browser seketika. Situasi berubah total ketika portal **FinCore** harus melewati Development, Staging, UAT, dan Production:

1. **Artifact drift antar-lingkungan.** Memakai `fileReplacements` di `angular.json` memaksa CI menjalankan `ng build` terpisah per lingkungan. Byte JavaScript yang lolos UAT **bukan** artefak yang sama dengan yang di-deploy ke Production, sehingga perbedaan flag atau versi dependency minor dapat memicu bug yang tak pernah terlihat saat pengujian.
2. **Container gemuk dan berisiko.** Membungkus Angular dalam satu stage image `node` penuh (berisi `node_modules`, compiler TypeScript, `.git`, dan file test) lalu menjalankannya sebagai `root` menghasilkan image 600 MB–1 GB, memperlambat autoscaling pod, dan memperluas permukaan serangan CVE.

Multi-stage Docker menyelesaikan masalah kedua dengan membuang toolchain build dari image akhir. Runtime config menyelesaikan masalah pertama dengan menjadikan output `ng build` netral terhadap lingkungan: parameter publik yang berubah antar-cluster dipasok dari luar saat container berjalan.

### Build once, deploy anywhere dengan `provideAppInitializer()`

Prinsip Continuous Delivery menuntut artefak yang diuji identik bit-per-bit dengan artefak yang dirilis. Dalam Docker dan Kubernetes, identitas artefak itu dikunci oleh digest SHA-256 di registry, bukan tag mengambang seperti `:latest`.

```mermaid
flowchart LR
    A["Build Sekali (ng build di Stage 1)"] --> B["Image Tunggal Netral (Digest SHA-256)"]
    B --> C["Staging: Mount ConfigMap /config.json"]
    B --> D["UAT: Mount ConfigMap /config.json"]
    B --> E["Production: Mount ConfigMap /config.json"]
    C --> F["provideAppInitializer -> Validasi -> Signal Siap"]
    D --> F
    E --> F
```

Mengapa pemuatan config harus lewat `provideAppInitializer()`, bukan `ngOnInit()` di komponen akar?

- **Mencegah race condition saat bootstrap.** Jika guard `CanMatchFn` atau `HttpInterceptorFn` berjalan lebih dulu sebelum `/config.json` selesai di-fetch, request pertama berisiko dikirim ke URL `undefined`.
- **Fail-fast sebelum UI di-render.** Ketika `Promise` dari `provideAppInitializer()` di-reject (misalnya `/config.json` bernilai `404`, JSON rusak, atau `apiBaseUrl` bukan `https://`), Angular menghentikan bootstrap secara eksplisit sehingga probe Kubernetes segera menangkap error.
- **Selaras dengan Signals dan Zoneless.** Tanpa `APP_INITIALIZER` lama yang bersifat `multi: true`, Angular 22 menyimpan hasil validasi di `signal<FinCoreRuntimeConfig | null>(null)` read-only sehingga seluruh consumer membacanya secara sinkron.

> [!NOTE]
> Memilih `/config.json` dibanding `/env.js` (`window.__ENV__`): file JSON statis lebih aman di bawah [CSP](../../../05-lampiran/glosarium.md#csp) ketat karena tidak menambah `script-src` maupun variabel global `window`, serta mudah diuji memakai `HttpTestingController`. Trade-off-nya adalah satu HTTP round-trip kecil saat boot, yang praktis terabaikan di jaringan korporat HTTP/2. Jika aplikasi publik B2C menuntut nol round-trip tambahan, gunakan `/env.js` ber-cache `no-store` atau [SSR](../../../05-lampiran/glosarium.md#ssr) dengan [TransferState](../../../05-lampiran/glosarium.md#transfer-state).

Ingat batasan keamanan utama: **`/config.json` diunduh oleh browser dan bersifat publik.** Jangan pernah menaruh client secret, private key, atau kredensial database di dalamnya; seluruh secret wajib tetap di sisi [BFF](../../../05-lampiran/glosarium.md#bff) atau API gateway.

### Topologi container: Nginx non-root vs Node.js `@angular/ssr`

Angular 22 menghasilkan struktur output berbeda sesuai mode rendering Anda:

1. **SPA murni ([CSR](../../../05-lampiran/glosarium.md#csr)):** `ng build` menghasilkan berkas statis di `dist/<project>/browser/`. **Nginx non-root** (`nginxinc/nginx-unprivileged:1.27-alpine`) adalah pilihan terbaik untuk FinCore Portal karena sangat ramping, hemat RAM, dan tidak membawa interpreter JavaScript di server.
2. **Hybrid / [SSR](../../../05-lampiran/glosarium.md#ssr) (`@angular/ssr`):** Build ikut memproduksi `dist/<project>/server/server.mjs` untuk rendering server dan [Hydration](../../../05-lampiran/glosarium.md#hydration). Jalankan dengan **Node.js non-root** (`USER node`), baca konfigurasi server dari `process.env`, lalu teruskan subset publik ke browser.

| Kriteria | Nginx non-root (SPA / CSR) | Node.js non-root (`@angular/ssr`) |
|---|---|---|
| Isi image runtime | `dist/.../browser` + `nginx.conf` | `dist/.../browser` + `dist/.../server` + dep minimal |
| Ukuran tipikal | ±25–50 MB | ±150–280 MB |
| RAM idle per pod | ±10–25 MB | ±80–200 MB |
| Cocok untuk | Back-office & portal internal (FinCore) | Katalog publik & halaman SEO/LCP kritis |
| Sumber runtime config | Mount `/config.json` / ConfigMap | `process.env` + subset publik ke client |
| Risiko CVE runtime | Sangat rendah | Sedang (perlu patching Node.js & server deps) |

```dockerfile
# Ilustrasi stage runtime Node.js non-root untuk aplikasi @angular/ssr
FROM node:26-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist/fincore-portal ./dist/fincore-portal
USER node
EXPOSE 4000
CMD ["node", "dist/fincore-portal/server/server.mjs"]
```

### Multi-stage Docker, layer cache, dan `.dockerignore`

Setiap instruksi di `Dockerfile` menciptakan layer read-only yang di-cache BuildKit. Begitu satu layer berubah, seluruh layer di bawahnya di-build ulang.

```mermaid
flowchart TB
    subgraph S1["Stage 1: builder (node:26-alpine)"]
        L1["COPY package.json pnpm-lock.yaml"] --> L2["RUN pnpm install --frozen-lockfile"]
        L2 --> L3["COPY . . (source code & config)"]
        L3 --> L4["RUN pnpm run build -> dist/fincore-m22/browser"]
    end
    subgraph S2["Stage 2: runtime (nginxinc/nginx-unprivileged:1.27-alpine)"]
        R1["COPY nginx.conf"]
        R2["COPY --from=builder dist/.../browser"]
        R3["USER 101 + EXPOSE 8080 + HEALTHCHECK"]
        R1 --> R2 --> R3
    end
    L4 -. "Hanya artefak statis" .-> R2
```

Urutan instruksi stage `builder` menjaga kecepatan dan reproduksibilitas CI:

1. **Kunci versi `pnpm`** melalui `corepack prepare pnpm@10.15.0 --activate` agar resolusi lockfile seragam antara mesin lokal dan runner CI.
2. **Salin manifest lebih dulu** (`package.json`, `pnpm-lock.yaml`) sebelum `COPY . .` supaya perubahan rutin di `src/` tidak memicu `pnpm install` ulang.
3. **Wajib `--frozen-lockfile`** agar build gagal bila lockfile tidak sinkron, mencegah upgrade diam-diam di server CI.
4. **Buang toolchain di stage kedua** sehingga `node_modules`, TypeScript, dan `src/` tidak pernah masuk ke image production.

Lengkapi dengan `.dockerignore` agar `node_modules/` lokal, `.git/`, `.angular/`, `.env*`, `dist/`, dan laporan test tidak ikut dikirim sebagai build context atau membocorkan berkas rahasia:

```text
node_modules
dist
.angular
.git
.gitignore
*.log
.env
.env.*
coverage
playwright-report
test-results
README.md
```

### Hardening non-root dan `readOnlyRootFilesystem`

Image Nginx standar berjalan sebagai `root` (UID `0`) dan mengikat port `80` (privileged port `< 1024`). Menambahkan `USER 101` ke image `nginx` biasa akan langsung gagal (`permission denied`) pada `/var/cache/nginx` dan `/var/run/nginx.pid`. Karena itulah kita memakai `nginxinc/nginx-unprivileged:1.27-alpine` yang kepemilikan foldernya sudah disiapkan untuk UID `101` dan mendengarkan di port `8080`. Image ini lolos kebijakan Kubernetes `PodSecurity: restricted` tanpa `chmod 777`.

Bila cluster mengaktifkan `readOnlyRootFilesystem: true`, pasang volume `emptyDir` kecil pada `/tmp`, `/var/cache/nginx`, dan `/var/run`. Untuk probe container, gunakan loopback IPv4 `http://127.0.0.1:8080/config.json` (bukan `localhost` yang di Alpine dapat mengarah ke IPv6 `::1`) agar `HEALTHCHECK` sekaligus memastikan Nginx hidup dan `/config.json` terbaca oleh UID `101`.

### Konfigurasi Nginx: routing SPA, Cache-Control, kompresi, dan keamanan

- **Fallback routing (`try_files`):** Untuk rute bersih `PathLocationStrategy` seperti `/customers/CIF-00123`, `try_files $uri $uri/ /index.html;` mengarahkan request yang bukan berkas fisik ke `/index.html` sehingga Angular Router mengambil alih tanpa `404`.
- **Dua kutub [Cache-Control](../../../05-lampiran/glosarium.md#cache-control):** Berkas mutable (`/config.json` dan `/index.html`) wajib memakai `no-store, must-revalidate` agar perubahan ConfigMap maupun hash rilis baru langsung terlihat. Sebaliknya, `.js`/`.css` ber-hash (`outputHashing: "all"`) memakai `public, max-age=31536000, immutable` agar browser dan CDN menyimpannya satu tahun tanpa validasi [ETag](../../../05-lampiran/glosarium.md#etag).
- **Kompresi & [Vary](../../../05-lampiran/glosarium.md#vary-header):** Aktifkan `gzip` pada tipe teks (`text/plain`, `text/css`, `application/javascript`, `application/json`) dan pastikan CDN atau modul `ngx_brotli` menyajikan kompresi [Brotli](../../../05-lampiran/glosarium.md#brotli) dengan header `Vary: Accept-Encoding` agar proxy tidak salah menyajikan payload.
- **Security headers:** Tambahkan header baseline berikut guna melindungi data PII ([UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)):

```nginx
# Ilustrasi security headers pada block server/location
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
add_header Content-Security-Policy "default-src 'self'; connect-src 'self' https://api.fincore.test; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'self';" always;
```

> [!TIP]
> Direktif `add_header` di blok `location` Nginx **menimpa** seluruh `add_header` dari blok `server`. Simpan security headers dalam snippet terpisah lalu `include` di setiap `location` yang juga menetapkan `Cache-Control`.

### Supply chain hygiene: Source map, SBOM, dan kontrak bisnis

Jangan salin berkas [Source map](../../../05-lampiran/glosarium.md#source-map) `.js.map` ke image production. Jika perlu pelacakan error, hasilkan dengan opsi `hidden: true` di CI, unggah ke server observabilitas internal, lalu hapus sebelum stage runtime. Image ramping juga menekan jumlah temuan CVE dan menyederhanakan pembuatan [SBOM](../../../05-lampiran/glosarium.md#sbom) CycloneDX/SPDX.

Untuk parameter domain publik seperti ambang tampilan maker-checker (`BR-01`), simpan nominal dalam **integer Rupiah** dan format di UI memakai `Intl.NumberFormat('id-ID', ...)` (penegakan hukum otorisasi tetap di backend):

```json
{
  "apiBaseUrl": "https://api.fincore.test",
  "environment": "production",
  "branchRegion": "Asia/Jakarta",
  "approvalThresholdIdr": 100000000
}
```

### Legacy Bridge Note

Pada repository Angular v14–v16 lama, Anda umumnya menemui empat hambatan migrasi:

1. **`fileReplacements` (`environment.prod.ts`):** Jembatani bertahap dengan mengubah `environment.ts` menjadi façade pembaca `RuntimeConfigService`, menambahkan `public/config.json` + `provideAppInitializer()`, lalu hapus `fileReplacements` setelah tidak ada impor tersisa.
2. **`APP_INITIALIZER` (`multi: true`) di `NgModule`:** Ganti seluruh provider lama dengan satu `provideAppInitializer(() => inject(RuntimeConfigService).loadConfig())` di `app.config.ts` agar selaras dengan arsitektur standalone dan [Zoneless](../../../05-lampiran/glosarium.md#zoneless).
3. **`SharedModule` raksasa & Angular CLI multi-app tanpa Nx boundaries:** Terapkan multi-stage Docker sebagai langkah cepat pertama, lalu pisahkan library secara bertahap (Modul 18) agar setiap image tidak membangun seluruh kode monorepo.
4. **`@angular/service-worker` konfigurasi default:** Pastikan `ngsw-config.json` mengecualikan `/config.json` dari cache agresif agar Service Worker tidak menimpa header `no-store` dari Nginx.

---

## Praktik

Pada bagian praktik ini, kita menelusuri implementasi nyata di direktori `./kode/` untuk proyek `fincore-m22`. Seluruh potongan kode berikut diambil verbatim dari file sumber agar Anda bisa melihat bagaimana konfigurasi Angular, container Docker, server Nginx, dan pengujian Vitest 5 saling terhubung.

### Langkah 1 · Memahami konfigurasi `angular.json` untuk build produksi

Sebelum menyusun `Dockerfile`, pastikan konfigurasi build di `angular.json` memang memproduksi bundel ber-hash, membatasi ukuran output dengan [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget), menyalin isi folder `public/` ke root hasil build, dan **bebas** dari `fileReplacements`. Cuplikan inti `kode/angular.json` menampilkan pengaturan tersebut:

```json
// File: angular.json (cuplikan konfigurasi build & assets)
"build": {
  "builder": "@angular/build:application",
  "options": {
    "browser": "src/main.ts",
    "tsConfig": "tsconfig.app.json",
    "assets": [{ "glob": "**/*", "input": "public" }],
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
    }
  },
  "defaultConfiguration": "production"
}
```

*(Catatan: baris komentar `// File:` di atas hanya penanda lokasi berkas; berkas `angular.json` asli merupakan JSON murni tanpa komentar.)*

Karena `"assets": [{ "glob": "**/*", "input": "public" }]` aktif dan `defaultConfiguration` bernilai `"production"`, perintah `pnpm run build` otomatis menyalin `public/config.json` ke `dist/fincore-m22/browser/config.json` berdampingan dengan `index.html` dan seluruh file `.js`/`.css` ber-hash.

### Langkah 2 · Menyediakan default `/config.json` untuk development & simulasi lokal

Folder `public/` menyimpan berkas konfigurasi bawaan yang dipakai selama development lokal maupun sebagai nilai default aman saat container dijalankan tanpa volume mount tambahan. Berikut isi `kode/public/config.json`:

```json
// File: public/config.json
{
  "apiBaseUrl": "https://api.fincore.internal",
  "environment": "staging",
  "branchRegion": "Asia/Jakarta"
}
```

*(Catatan: baris `// File:` di atas adalah penanda lokasi berkas; file asli `kode/public/config.json` berformat JSON murni. Di contoh dokumentasi baru kita memakai domain `*.fincore.test`, sedangkan berkas pendamping lokal menyimpan placeholder `.internal`.)*

Ketika image ini di-deploy ke UAT atau Production di Kubernetes, tim DevOps cukup me-mount ConfigMap lingkungan target langsung ke jalur `/usr/share/nginx/html/config.json` di dalam container. Tidak ada satu baris TypeScript pun yang perlu di-compile ulang.

### Langkah 3 · Merancang `RuntimeConfigService` dan validator skema fail-fast

Mempercayai payload jaringan mentah begitu saja menggunakan type assertion (`as FinCoreRuntimeConfig`) berisiko tinggi karena kesalahan ketik pada ConfigMap YAML baru ketahuan belakangan di tengah transaksi nasabah. Pada `kode/src/app/core/runtime-config.service.ts`, kita menulis validator runtime `validateRuntimeConfig` berbasis `unknown` yang mempersempit tipe secara eksplisit:

```ts
// File: src/app/core/runtime-config.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface FinCoreRuntimeConfig {
  readonly apiBaseUrl: string;
  readonly environment: 'development' | 'staging' | 'production';
  readonly branchRegion: string;
}

export function validateRuntimeConfig(raw: unknown): FinCoreRuntimeConfig {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Runtime /config.json wajib berupa objek JSON.');
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj['apiBaseUrl'] !== 'string' ||
    !obj['apiBaseUrl'].startsWith('https://')
  ) {
    throw new Error('apiBaseUrl pada /config.json wajib memakai HTTPS.');
  }
  const env = obj['environment'];
  if (env !== 'development' && env !== 'staging' && env !== 'production') {
    throw new Error('environment pada /config.json tidak valid.');
  }
  if (typeof obj['branchRegion'] !== 'string' || !obj['branchRegion']) {
    throw new Error('branchRegion wajib diisi.');
  }
  return {
    apiBaseUrl: obj['apiBaseUrl'],
    environment: env,
    branchRegion: obj['branchRegion'],
  };
}

@Injectable({ providedIn: 'root' })
export class RuntimeConfigService {
  private readonly http = inject(HttpClient);
  private readonly configSignal = signal<FinCoreRuntimeConfig | null>(null);

  readonly config = this.configSignal.asReadonly();

  async loadConfig(): Promise<void> {
    const raw = await firstValueFrom(this.http.get('/config.json'));
    this.configSignal.set(validateRuntimeConfig(raw));
  }
}
```

Beberapa detail penting yang layak diperhatikan pada berkas tersebut:

- Seluruh properti interface ditandai `readonly` agar tidak ada komponen yang secara tidak sengaja memutasi konfigurasi global saat runtime.
- `noPropertyAccessFromIndexSignature: true` di `tsconfig.json` TypeScript 6 memaksa akses indeks `obj['apiBaseUrl']`, membuat pemeriksaan properti dinamis terlihat eksplisit saat code review.
- `configSignal` bersifat `private`; konsumen luar hanya bisa membaca `config` (`Signal<FinCoreRuntimeConfig | null>`).
- `loadConfig()` mengubah Observable dingin dari `HttpClient.get('/config.json')` menjadi `Promise` melalui `firstValueFrom()` sehingga error validasi maupun error HTTP otomatis me-reject `Promise` bootstrap.

### Langkah 4 · Mendaftarkan `provideAppInitializer()` pada `app.config.ts` dan mengonsumsinya di `AppComponent`

Selanjutnya, kita mengaitkan `RuntimeConfigService.loadConfig()` ke dalam siklus bootstrap Angular 22 melalui `provideAppInitializer()` di `kode/src/app/app.config.ts`:

```ts
// File: src/app/app.config.ts
import { provideHttpClient, withFetch } from '@angular/common/http';
import {
  type ApplicationConfig,
  inject,
  provideAppInitializer,
  provideZonelessChangeDetection,
} from '@angular/core';
import { RuntimeConfigService } from './core/runtime-config.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideHttpClient(withFetch()),
    provideAppInitializer(() => inject(RuntimeConfigService).loadConfig()),
  ],
};
```

Perhatikan urutan dan pilihan provider:

- `provideZonelessChangeDetection()` menghilangkan ketergantungan pada `Zone.js`.
- `provideHttpClient(withFetch())` memanfaatkan Fetch API modern (juga kompatibel bila di kemudian hari Anda mengaktifkan SSR).
- `provideAppInitializer(() => inject(RuntimeConfigService).loadConfig())` dijalankan dalam injection context Angular sehingga `inject()` bekerja langsung tanpa parameter `deps`.

Di `kode/src/app/app.component.ts`, komponen akar memakai `ChangeDetectionStrategy.OnPush` dan membaca `runtime.config()` langsung menggunakan control flow `@if`:

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RuntimeConfigService } from './core/runtime-config.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M22 · Docker &amp; Runtime Config</h1>
      @if (runtime.config(); as cfg) {
        <p data-testid="env-info">
          {{ cfg.environment }} · {{ cfg.apiBaseUrl }} · {{ cfg.branchRegion }}
        </p>
      }
    </main>
  `,
})
export class AppComponent {
  readonly runtime = inject(RuntimeConfigService);
}
```

### Langkah 5 · Menyusun `Dockerfile` multi-stage non-root dan `nginx.conf`

Setelah aplikasi siap menerima konfigurasi runtime, kita membungkus hasil build ke dalam container multi-stage di `kode/Dockerfile`:

```dockerfile
# File: Dockerfile
FROM node:26-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.15.0 --activate
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/fincore-m22/browser /usr/share/nginx/html
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/config.json || exit 1
```

Seluruh detail hardening terpasang ringkas dalam 14 baris: pemisahan stage `builder` dan runtime, kunci versi `pnpm`, `pnpm install --frozen-lockfile`, base image unprivileged Nginx, `USER 101`, port non-privileged `8080`, dan `HEALTHCHECK` lokal melalui IPv4 loopback `127.0.0.1`.

Konfigurasi server statis pasangannya berada di `kode/nginx.conf`:

```nginx
# File: nginx.conf
server {
  listen 8080;
  server_name _;
  root /usr/share/nginx/html;
  index index.html;

  gzip on;
  gzip_types text/plain text/css application/javascript application/json;

  location = /config.json {
    add_header Cache-Control "no-store, must-revalidate";
  }

  location = /index.html {
    add_header Cache-Control "no-store, must-revalidate";
  }

  location ~* \.(js|css)$ {
    add_header Cache-Control "public, max-age=31536000, immutable";
  }

  location / {
    try_files $uri $uri/ /index.html;
    add_header Cache-Control "no-store, must-revalidate";
  }
}
```

Perhatikan bagaimana modifier exact-match `location = /config.json` dan `location = /index.html` dievaluasi oleh Nginx lebih dulu sebelum regex `\.(js|css)$` maupun prefix fallback `/`. Dengan begitu, baik request langsung ke `/index.html` maupun rute SPA seperti `/customers/CIF-001` sama-sama mendapatkan `Cache-Control: no-store, must-revalidate`.

### Langkah 6 · Menguji `provideAppInitializer()` dengan Vitest 5 & `HttpTestingController`

Kita perlu membuktikan secara otomatis bahwa `ApplicationInitStatus` benar-benar menunggu respons `/config.json` sebelum `AppComponent` di-render. Berkas `kode/src/app/app.component.spec.ts` menunjukkan pola pengujiannya:

```ts
// File: src/app/app.component.spec.ts
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import {
  ApplicationInitStatus,
  inject,
  provideAppInitializer,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { RuntimeConfigService } from './core/runtime-config.service';

describe('Modul 22 · provideAppInitializer & Runtime /config.json', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAppInitializer(() => inject(RuntimeConfigService).loadConfig()),
      ],
    }).compileComponents();
  });

  it('memuat dan memvalidasi /config.json sebelum komponen utama di-render', async () => {
    const httpTesting = TestBed.inject(HttpTestingController);
    const initStatus = TestBed.inject(ApplicationInitStatus);

    const req = httpTesting.expectOne('/config.json');
    req.flush({
      apiBaseUrl: 'https://prod-api.fincore.id',
      environment: 'production',
      branchRegion: 'Asia/Jakarta',
    });

    await initStatus.donePromise;
    httpTesting.verify();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="env-info"]')
        ?.textContent
    ).toContain('https://prod-api.fincore.id');
  });
});
```

Kunci dari pengujian ini adalah `await initStatus.donePromise` setelah memanggil `req.flush(...)` dan sebelum memanggil `TestBed.createComponent(AppComponent)`. Jika Anda tidak mem-flush request `/config.json`, `initStatus.donePromise` tidak akan selesai, membuktikan secara konkret bahwa proses bootstrap menunggu pemuatan runtime config.

### Menjalankan dan menguji

Jalankan perintah verifikasi berikut dari dalam direktori `kode/` menggunakan PowerShell:

```powershell
Set-Location .\03-angular\bagian-5-devops-dan-operasi\22-containerization-multistage-docker-dan-runtime-config\kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Contoh keluaran yang diharapkan saat seluruh tujuh pemeriksaan pada `uji.ps1` lulus:

```text
=== Menguji Modul 22 Angular (Docker Non-Root & Runtime Config) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, Dockerfile, nginx.conf & pnpm-lock.yaml lengkap
LULUS  [7/7] Multi-stage Docker non-root & provideAppInitializer terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 22 Angular).
```

Bila Docker daemon tersedia di mesin lokal Anda, Anda juga dapat memvalidasi image secara nyata dengan membangun sekali lalu menjalankan dua instance berbeda memakai file config yang di-mount (satu untuk staging dan satu untuk simulasi production):

```powershell
docker build -t fincore-portal:m22-local .
docker run --rm -p 8081:8080 -v "${PWD}\public\config.json:/usr/share/nginx/html/config.json:ro" fincore-portal:m22-local
```

Kunjungi `http://127.0.0.1:8081` di browser, lalu buka tab Network pada DevTools: periksa bahwa `/config.json` dan dokumen `/` mengembalikan `Cache-Control: no-store, must-revalidate`, sementara file `main-*.js` mengembalikan `Cache-Control: public, max-age=31536000, immutable`.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah membangun ulang image Angular per lingkungan dan jangan pernah menyimpan secret di `config.json` maupun `environment.prod.ts`. Kunci promosi container berdasarkan digest SHA-256 (`image@sha256:...`), jalankan server sebagai user non-root (`USER 101` untuk Nginx atau `USER node` untuk SSR), aktifkan `readOnlyRootFilesystem: true` di orchestrator bila memungkinkan, dan terapkan `Cache-Control: no-store, must-revalidate` untuk `/config.json` serta `/index.html`.

Berikut konvensi operasional yang sebaiknya Anda standarkan lintas tim frontend dan platform engineering:

1. **Struktur `Dockerfile` dan `.dockerignore` standar.** Selalu pisahkan stage `builder` dan stage runtime. Pasang `COPY package.json pnpm-lock.yaml ./` sebelum `COPY . .`, gunakan `--frozen-lockfile`, dan pastikan `.dockerignore` membuang `.env*`, `.git/`, `node_modules/`, serta hasil test.
2. **Pinning base image dan pelacakan versi.** Hindari tag mengambang seperti `node:alpine` atau `nginx:latest` karena pembaruan major diam-diam bisa memutus build CI di tengah minggu. Gunakan minimal versi minor eksplisit (seperti `nginxinc/nginx-unprivileged:1.27-alpine`) dan perbarui rutin melalui bot otomatis seperti Renovate atau Dependabot.
3. **Read-only ConfigMap dan restart terkontrol.** Mount `/config.json` dengan opsi `:ro` (read-only) melalui Kubernetes ConfigMap. Karena `ConfigMap` subpath mount (`subPath: config.json`) di Kubernetes tidak otomatis memperbarui file di dalam container yang sudah berjalan, catat hash ConfigMap pada anotasi `pod.template.metadata.annotations` di `Deployment` agar perubahan konfigurasi otomatis memicu rolling update tanpa downtime.
4. **Pemisahan security headers melalui `include`.** Letakkan header `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, dan [CSP](../../../05-lampiran/glosarium.md#csp) dalam file snippet terpisah lalu `include` di setiap blok `location` yang juga memanggil `add_header Cache-Control`, guna menghindari jebakan penimpaan header bawaan Nginx.
5. **Validasi runtime config sebelum trafik masuk.** Selain validasi di browser (`validateRuntimeConfig`), jalankan validasi JSON Schema pada manifest ConfigMap di pipeline GitOps (misalnya via `ajv` atau OPA/Kyverno) sehingga URL `http://` tidak terenkripsi atau field `environment` yang typo tertolak bahkan sebelum pod sempat di-deploy.
6. **Observabilitas versi rilis di runtime config.** Sertakan metadata non-sensitif seperti `appVersion` atau `buildSha` (dapat ditanamkan sekali saat build melalui `--build-arg`) agar saat operator cabang melaporkan bug, tim support dapat melihat versi image exact yang sedang berjalan di samping nama lingkungan dari `/config.json`.
7. **Kepatuhan zona waktu dan format bisnis.** Bila konfigurasi runtime memuat `branchRegion` (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`) sesuai aturan `BR-05`, validasi nilainya terhadap daftar zona waktu IANA yang diizinkan (`Intl.supportedValuesOf('timeZone')`) agar API backend tetap berbasis UTC ISO-8601 sementara browser mengonversi tampilan tanggal bisnis secara deterministik.
8. **Kebijakan [Source map](../../../05-lampiran/glosarium.md#source-map) aman.** Hasilkan `.js.map` dalam mode `hidden`, unggah ke platform error tracking internal untuk keperluan triase insiden, lalu pastikan nol berkas `.map` tersisa di dalam `/usr/share/nginx/html`.

| Lapisan | Kebijakan wajib production | Cara verifikasi otomatis |
|---|---|---|
| Dockerfile | Multi-stage, `--frozen-lockfile`, `USER` non-root, tanpa `chmod 777` | Auditor Dockerfile / Hadolint / Trivy config scan |
| Angular build | Tanpa `fileReplacements` environment, `outputHashing: "all"`, budget aktif | Pemeriksa `angular.json` + `ng build` di CI |
| Runtime config | HTTPS wajib, validasi tipe `unknown`, tanpa secret | Unit test Vitest + JSON Schema validation di GitOps |
| Nginx caching | `no-store` pada `/config.json` & `/index.html`, `immutable` pada JS/CSS ber-hash | Test curl/Playwright header assertion di smoke test |
| Keamanan runtime | `readOnlyRootFilesystem`, tanpa `.js.map` publik, security headers lengkap | Security header scanner + Kubernetes PodSecurity |

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Salah satu insiden paling sering terjadi pada Nginx SPA bukan berasal dari kode Angular, melainkan dari perilaku pewarisan `add_header` Nginx dan cache `/index.html` di CDN. Begitu Anda menulis satu `add_header` baru di dalam blok `location`, seluruh `add_header` keamanan (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`) yang ditulis di level `server` langsung hilang tanpa error maupun warning!

Berikut empat anti-pattern nyata yang paling sering merusak reliabilitas maupun keamanan container Angular:

### 1. Menanamkan URL backend dan secret di `environment.prod.ts` via `fileReplacements`

**Kode salah:**

```ts
// Anti-pattern: membakar URL environment dan secret ke dalam bundel JS
export const environment = {
  production: true,
  apiBaseUrl: 'https://uat-api.fincore.test',
  clientSecret: 'super-secret-oauth-value',
};
```

**Akibatnya:** Pertama, `clientSecret` langsung terbaca oleh siapa saja di bundel JavaScript browser. Kedua, tim terpaksa me-build ulang image berbeda untuk Staging, UAT, dan Production sehingga image yang sudah diuji UAT tidak identik dengan Production. Ketiga, satu kesalahan memilih flag konfigurasi CI bisa membuat portal Production diam-diam menembak backend UAT.

**Kode benar:** Simpan seluruh secret di [BFF](../../../05-lampiran/glosarium.md#bff) / backend, lalu sediakan konfigurasi publik di `/config.json` yang dimuat melalui `provideAppInitializer()` dan divalidasi oleh `validateRuntimeConfig` (seperti di `kode/src/app/core/runtime-config.service.ts`).

### 2. Single-stage Dockerfile sebagai `root` dengan `chmod 777`

**Kode salah:**

```dockerfile
# Anti-pattern: single-stage gemuk, berjalan sebagai root, izin terbuka lebar
FROM node:26
WORKDIR /app
COPY . .
RUN pnpm install
RUN pnpm run build
RUN chmod 777 -R /app/dist
CMD ["npx", "http-server", "dist/fincore-m22/browser", "-p", "80"]
```

**Akibatnya:** Image akhir berukuran lebih dari 900 MB karena membawa seluruh toolchain Node.js, `node_modules`, dan source code TypeScript. Proses berjalan memakai server dev/utilitas yang tidak dirancang untuk traffic production, menggunakan UID `0` (`root`), serta ditolak oleh kebijakan `PodSecurity: restricted` pada cluster Kubernetes enterprise. Penggunaan `chmod 777` juga membuka izin tulis dan eksekusi ke seluruh user di dalam container.

**Kode benar:** Gunakan multi-stage `Dockerfile` dengan `nginxinc/nginx-unprivileged:1.27-alpine`, salin hanya hasil `dist/.../browser` dari stage `builder`, jalankan dengan `USER 101`, dan gunakan port unprivileged `8080` seperti pada `kode/Dockerfile`.

### 3. Meng-cache `/index.html` dan `/config.json` secara agresif (atau lupa `add_header` inheritance)

**Kode salah:**

```nginx
# Anti-pattern: header keamanan tertimpa dan index.html ter-cache setahun
server {
  listen 8080;
  add_header X-Frame-Options "DENY" always;
  add_header X-Content-Type-Options "nosniff" always;

  location / {
    try_files $uri $uri/ /index.html;
    add_header Cache-Control "public, max-age=31536000";
  }
}
```

**Akibatnya:** Dua bug sekaligus meledak di production. Pertama, header `X-Frame-Options` dan `X-Content-Type-Options` lenyap dari seluruh respons karena blok `location /` mendefinisikan `add_header` sendiri. Kedua, browser menyimpan `index.html` dan `/config.json` hingga satu tahun penuh — setelah rollout rilis baru, pengguna memuat `index.html` lama yang meminta file `main-HASHLAMA.js` yang sudah tidak ada di pod baru, menyebabkan layar putih permanen hingga pengguna menekan hard refresh manual.

**Kode benar:** Pisahkan `location = /config.json` dan `location = /index.html` dengan `no-store, must-revalidate`, terapkan `public, max-age=31536000, immutable` hanya pada `location ~* \.(js|css)$`, dan ulangi atau `include` seluruh security headers di dalam setiap blok `location` yang menulis `add_header`.

### 4. Menelan error pemuatan `/config.json` (silent fallback)

**Kode salah:**

```ts
// Anti-pattern: silent catch menyembunyikan ConfigMap rusak
async loadConfig(): Promise<void> {
  try {
    const raw = await firstValueFrom(this.http.get('/config.json'));
    this.configSignal.set(raw as FinCoreRuntimeConfig);
  } catch {
    this.configSignal.set({
      apiBaseUrl: 'https://api.fincore.test',
      environment: 'production',
      branchRegion: 'Asia/Jakarta',
    });
  }
}
```

**Akibatnya:** Ketika ConfigMap di cluster Staging rusak atau hilang saat deployment, aplikasi tetap boot tanpa crash dan diam-diam menembak URL Production hardcoded! Pada aplikasi core banking, satu request koreksi saldo atau mutasi percobaan dari tim QA yang nyasar ke server Production adalah insiden kepatuhan berat.

**Kode benar:** Biarkan error HTTP maupun kegagalan `validateRuntimeConfig` me-reject `Promise` pada `provideAppInitializer()` sehingga aplikasi gagal bootstrap secara eksplisit (fail-fast) dan probe monitoring langsung menangkap kegagalan sebelum pod menerima trafik.

---

## Di dunia nyata

Pada operasional **FinCore Portal** milik sebuah bank digital fiktif (`*.fincore.test`), proses rilis portal back-office biasanya melewati gerbang persetujuan ketat dari tim QA, tim Security, dan Change Advisory Board (CAB). Regulasi internal menuntut prinsip **same artifact promotion**: paket perangkat lunak yang telah ditandatangani dalam Berita Acara UAT tidak boleh di-compile ulang ketika jendela rilis malam hari tiba.

Bayangkan skenario rilis rutin `fincore-portal` untuk fitur persetujuan transaksi bernilai besar (**dual control maker-checker `BR-01`**) dan peningkatan masking tampilan NIK (**audit trail PII `BR-04`**):

1. **Build sekali di CI (Senin):** Pipeline membangun satu image Docker multi-stage dari commit rilis, memindai kerentanan layer Alpine & Nginx, menghasilkan [SBOM](../../../05-lampiran/glosarium.md#sbom), lalu mendorongnya ke registry internal dengan digest tetap (misalnya `registry.fincore.test/fincore-portal@sha256:9f3a...e12c`).
2. **Validasi Staging & UAT (Selasa–Kamis):** Cluster UAT menarik digest `sha256:9f3a...e12c` yang sama dan me-mount ConfigMap UAT (`/config.json` mengarah ke `https://uat-api.fincore.test`, `branchRegion: "Asia/Jakarta"`). Tim bisnis menguji alur maker-checker dengan contoh batas nominal persetujuan cabang Rp100.000.000 (disimpan sebagai integer `100000000` dan diformat di UI melalui `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`), serta memastikan NIK nasabah tetap ter-mask secara default.
3. **Promosi ke Production (Jumat malam):** Tim SRE tidak menekan tombol rebuild. Mereka hanya memperbarui referensi digest `sha256:9f3a...e12c` pada manifest Deployment Production yang sudah terhubung ke ConfigMap Production (`https://api.fincore.test`). Total waktu pembaruan pod hanya sekitar 15 detik karena image Nginx non-root sangat ringan.
4. **Skenario rollback atau perubahan endpoint gateway:** Suatu ketika terjadi migrasi DNS dari `https://api.fincore.test` ke gateway aktif-pasif `https://api-dr.fincore.test` saat pemeliharaan pusat data. Tim platform cukup memperbarui ConfigMap `/config.json` dan memicu rolling restart pod tanpa menunggu pipeline TypeScript build 6 menit maupun pengulangan uji regresi kode UI. Karena `/config.json` disajikan dengan `Cache-Control: no-store, must-revalidate`, browser teller cabang yang me-refresh sesi langsung terhubung ke gateway baru.

Di skenario lain, tim juga menguji ketahanan terhadap salah konfigurasi cabang regional (aturan `BR-05`). Ketika seorang engineer baru tidak sengaja memasukkan URL `http://api.fincore.test` (tanpa TLS) di ConfigMap cabang WITA (`Asia/Makassar`), validator fail-fast di `validateRuntimeConfig()` langsung menggagalkan bootstrap pada lingkungan canary sebelum satu pun traffic pengguna riil dialihkan ke pod tersebut.

---

## Latihan

Seluruh latihan di bawah memiliki paket mandiri lengkap dengan `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, implementasi solusi, dan pengujian Vitest 5 di folder `./solusi/latihan-1/` sampai `./solusi/latihan-4/`. Cobalah merancang solusinya terlebih dahulu sebelum membandingkan dengan kode referensi.

1. **`[Dasar]` Latihan 1 · Parser & Validator Skema `/config.json` (`./solusi/latihan-1/`)**
   Implementasikan fungsi `parseRuntimeConfig(raw: unknown)` pada `src/runtime-config-parser.ts` yang memvalidasi payload JSON bertipe `unknown`, memastikan `apiBaseUrl` berupa string berawalan `https://`, serta membatasi nilai `env` hanya pada `'staging'` atau `'production'`. Tambahkan pengujian kasus edge seperti `null`, array, object kosong, dan URL `http://` di `test/runtime-config-parser.test.ts`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-1/` lulus tanpa error; payload HTTPS valid mengembalikan objek `RuntimeConfig` terketik rapi, sedangkan URL `http://` plaintext maupun `env` tidak dikenal melempar `Error` deskriptif.

2. **`[Menengah]` Latihan 2 · Resolver Header `Cache-Control` Nginx (`./solusi/latihan-2/`)**
   Bangun fungsi murni `resolveNginxCacheHeader(path: string)` pada `src/nginx-cache.ts` yang memetakan aturan caching sesuai kebijakan Nginx production: `no-store, must-revalidate` untuk `/config.json` dan `/index.html`, `public, max-age=31536000, immutable` untuk berkas `.js`/`.css` ber-hash, serta fallback aman (`public, max-age=3600`) untuk asset statis lainnya.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-2/` lulus 100%; path `/config.json` dan `/index.html` menghasilkan direktif yang mengandung `no-store`, sedangkan path `/main-ABC123.js` menghasilkan direktif yang mengandung `immutable`.

3. **`[Menengah]` Latihan 3 · Auditor Keamanan `Dockerfile` (`./solusi/latihan-3/`)**
   Rancang fungsi `auditDockerfileSecurity(dockerfileContent: string)` pada `src/docker-audit.ts` yang memeriksa minimal dua instruksi `FROM` (multi-stage build), keberadaan instruksi `USER` non-root (bukan `root` dan bukan `0`), serta menolak keberadaan perintah tidak aman `chmod 777`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-3/` lulus; Dockerfile multi-stage dengan `USER 101` mengembalikan `true`, sedangkan Dockerfile single-stage, `USER root`, atau `chmod 777` mengembalikan `false`.

4. **`[Tantangan]` Latihan 4 · Pemeriksa Kepatuhan Build-Once (`./solusi/latihan-4/`)**
   Implementasikan fungsi `isBuildOnceCompliant(angularJsonText: string)` pada `src/build-once.ts` untuk mendeteksi pemakaian `fileReplacements` pada konfigurasi `angular.json` sebagai bagian dari quality gate CI. Sebagai pengayaan opsional di proyek nyata Anda, perluas pemeriksa agar mem-parse JSON terlebih dahulu dan membedakan `fileReplacements` khusus file `environment.*.ts` dari kebutuhan pengujian atau lokalisasi.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-4/` lulus; teks `angular.json` tanpa `fileReplacements` mengembalikan `true`, sedangkan konfigurasi yang masih mengandung `fileReplacements` mengembalikan `false`.

---

## Ringkasan

- Prinsip **build once, deploy anywhere** memastikan satu digest image Docker yang lolos pengujian UAT adalah artefak identik bit-per-bit yang di-deploy ke Production tanpa rebuild ulang per lingkungan.
- `provideAppInitializer()` di Angular 22 menggantikan `APP_INITIALIZER` lama untuk memuat dan memvalidasi `/config.json` secara fail-fast ke dalam Signal read-only sebelum komponen akar maupun guard dijalankan.
- Runtime config publik (`/config.json`) hanya boleh memuat parameter non-rahasia seperti URL API, nama environment, dan `branchRegion`; seluruh secret tetap wajib disimpan di sisi [BFF](../../../05-lampiran/glosarium.md#bff) atau backend.
- Untuk aplikasi SPA internal seperti FinCore Portal, topologi **Nginx non-root** (`nginxinc/nginx-unprivileged:1.27-alpine`, `USER 101`, port `8080`) jauh lebih ramping, cepat, dan aman dibanding Node.js; gunakan runtime Node.js non-root hanya saat mengaktifkan `@angular/ssr`.
- Urutan instruksi multi-stage `Dockerfile` (`COPY package.json pnpm-lock.yaml` sebelum `COPY . .`, `pnpm install --frozen-lockfile`, `.dockerignore` ketat) menjaga cache layer CI tetap cepat sekaligus menghasilkan image akhir bebas `node_modules` dan source TypeScript.
- Strategi `Cache-Control` wajib memisahkan berkas mutable (`/config.json` dan `/index.html` dengan `no-store, must-revalidate`) dari asset immutable ber-hash (`.js`/`.css` dengan `public, max-age=31536000, immutable`), sembari mewaspadai penimpaan `add_header` di dalam blok `location` Nginx.
- Hindari anti-pattern silent fallback, `USER root`, `chmod 777`, ekspos `.js.map` publik, dan `fileReplacements` environment legacy dengan mengunci pemeriksaan otomatis di CI melalui Vitest 5 dan `uji.ps1`.

---

## Referensi resmi

- [Angular Docs · `provideAppInitializer`](https://angular.dev/api/core/provideAppInitializer)
- [Angular Docs · Deployment & Server-Side Rendering](https://angular.dev/tools/cli/deployment)
- [Angular Docs · `@angular/core/testing` & `ApplicationInitStatus`](https://angular.dev/api/core/ApplicationInitStatus)
- [Docker Docs · Multi-stage builds](https://docs.docker.com/build/building/multi-stage/)
- [Docker Docs · Best practices for building images](https://docs.docker.com/build/building/best-practices/)
- [Nginx Docs · Unprivileged Docker Images & `ngx_http_headers_module`](https://nginx.org/en/docs/http/ngx_http_headers_module.html)
- [MDN Web Docs · `Cache-Control` header](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)
- [MDN Web Docs · Content Security Policy (CSP)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
- [web.dev · HTTP caching best practices](https://web.dev/articles/http-cache)

---

## Checkpoint capstone

Verifikasi kesiapan Milestone **M4** pada [Capstone FinCore Portal](../../capstone-fincore-portal/README.md) setelah menyelesaikan modul ini:

- [x] Image Docker Nginx non-root (`USER 101`, port `8080`, `HEALTHCHECK`) dan `provideAppInitializer` pemuat `/config.json` terpasang di [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).
- [x] Konfigurasi `nginx.conf` menerapkan `try_files` SPA fallback, `Cache-Control: no-store, must-revalidate` untuk `/config.json` dan `/index.html`, serta `immutable` untuk asset `.js`/`.css` ber-hash.
- [ ] Uji promosi lokal menggunakan satu image build yang sama dengan dua berkas `/config.json` berbeda (`staging` vs `production` di domain simulasi `*.fincore.test`, termasuk validasi `branchRegion` sesuai `BR-05`) untuk memastikan pergantian konfigurasi berlangsung tanpa rebuild.
- [ ] Lengkapi security headers (`CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) di seluruh blok `location` Nginx serta pastikan tidak ada secret maupun batas otoritatif maker-checker (`BR-01`) atau PII nasabah (`BR-04`) yang bocor ke berkas konfigurasi publik.

---

**Navigasi:** [← Modul 21: Micro-Frontends & Strangler Fig](../../bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) · [Bagian V: DevOps & Operasi](../README.md) · [Modul 23: CI/CD, Security & Feature Flags →](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Silabus](../../../SILABUS.md)
