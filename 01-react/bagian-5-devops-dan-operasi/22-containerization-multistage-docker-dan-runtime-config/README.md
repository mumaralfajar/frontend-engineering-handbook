# Modul 22 · Containerization, Multi-Stage Docker & Runtime Config

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian V:** DevOps & operasi · **Level:** Lanjut · **Estimasi:** ±4 jam  
> **Prasyarat:** Menguasai build Vite, dasar HTTP header, serta konsep arsitektur produksi React dari Bagian I–IV.

Modul ini memandu Anda merancang artefak container frontend yang ringkas, terisolasi sebagai user non-root, dan mematuhi prinsip Build Once, Deploy Anywhere agar satu image yang sudah lolos pengujian di staging dapat dipromosikan langsung ke production tanpa proses build ulang. Seluruh pola diterapkan secara nyata pada **AntreRapi Console**, termasuk mekanisme injeksi `window.__ENV__`, kebijakan cache berjenjang di Nginx, validasi fail-fast di browser, serta jalur migrasi aman dari konfigurasi build-time legacy.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Merancang** multi-stage `Dockerfile` (`deps` → `builder` → `runner`) dengan build context ramping (`.dockerignore`) dan image akhir berbasis `nginxinc/nginx-unprivileged` non-root (`USER 101`) yang beroperasi di port `8080`.
2. **Membedakan** implikasi operasional, keamanan, dan integritas rilis antara build-time variable (`VITE_*` / `REACT_APP_*`) dan pola [Runtime Config](../../../05-lampiran/glosarium.md#runtime-config) berbasis `window.__ENV__` via `/env.js`.
3. **Mengonfigurasi** Nginx production untuk SPA routing fallback (`try_files`), probe `/healthz`, kebijakan [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) yang memisahkan `/env.js`, `/index.html`, dan `/assets/`, serta pengulangan security header seperti [CSP](../../../05-lampiran/glosarium.md#csp) di setiap blok `location`.
4. **Membuat** generator `/env.js` yang aman dari injeksi string JavaScript dan secara aktif menolak paparan variabel sensitif (`SECRET`, `PRIVATE_KEY`, `PASSWORD`, `ACCESS_TOKEN`, `API_KEY`).
5. **Menguji** validator `window.__ENV__` di sisi browser yang menegakkan protokol HTTPS di luar `localhost`, menormalkan URL, serta membekukan objek konfigurasi (`Object.freeze`) secara fail-fast.
6. **Mengaudit** kesiapan container legacy dan menyusun strategi migrasi bertahap dari rebuild per environment menuju runtime config tunggal tanpa memutus kode yang sudah berjalan.

---

## Konsep

### Masalah yang diselesaikan

Saat aplikasi React berbasis Vite selesai dibangun pada tahap awal, proses deployment sering terlihat sederhana: jalankan `vite build`, lalu sajikan folder `dist/` melalui server statis atau CDN. Masalah sesungguhnya muncul begitu aplikasi memasuki siklus operasional SaaS multi-tenant seperti AntreRapi Console yang memiliki banyak environment (development, QA, staging, pre-production, production) dan kebutuhan kepatuhan keamanan ketat.

Ada dua persoalan struktural yang kerap menghambat tim frontend di ekosistem container seperti Docker dan Kubernetes.

Pertama, **pembengkakan dan luasnya permukaan serangan image container**. Pola `Dockerfile` satu tahap berbasis `node:26` menyalin source code serta `node_modules`, menjalankan `pnpm run build`, lalu tetap menyalakan server web di dalam image Node.js yang sama. Hasilnya adalah image lebih dari 1 GB padahal artefak statis produksi AntreRapi di `dist/` hanya sekitar 224 KB (`index.html`, `env.js`, CSS, dan bundle JavaScript). Image tersebut ikut membawa compiler TypeScript, test runner, dan dependensi pengembangan yang memperlambat autoscaling, memperbanyak temuan CVE, serta memperbesar risiko eksploitasi bila berjalan sebagai `root`.

Kedua, **keterikatan artefak pada satu environment (rebuild per environment)**. Di [Vite](../../../05-lampiran/glosarium.md#vite), `import.meta.env.VITE_*` diganti statis menjadi string literal saat bundling [Rolldown](../../../05-lampiran/glosarium.md#rolldown). Jika tim menanamkan `https://staging-api.antrerapi.test` untuk staging lalu melakukan `docker build` ulang untuk production, maka **image yang diuji QA bukanlah image yang dipakai pengguna akhir**. Perbedaan kecil pada resolusi dependensi atau cache layer CI dapat memicu bug baru, dan rollback melambat karena tim harus membangun ulang artefak hanya untuk memutar balik konfigurasi.

Multi-stage Docker dan runtime config memisahkan total tahap build dari tahap runtime, lalu menyuntikkan konfigurasi environment tepat saat container menyala.

### Multi-stage build dan anatomi image runner minimal

Mental model paling bersih untuk multi-stage `Dockerfile` frontend adalah **lini perakitan pabrik**. Ruang perakitan (`deps` dan `builder`) berisi perkakas berat seperti Node.js 26, pnpm, TypeScript 7, dan `devDependencies`. Ketika produk jadi (`dist/`) selesai dikemas, kita hanya memindahkannya ke kotak distribusi kecil (`runner`) berbasis Nginx untuk menyajikan berkas statis.

Tiga stage dalam proyek referensi AntreRapi bekerja sebagai berikut:

1. **Stage `deps` (`node:26-alpine`):** Mengaktifkan pnpm terpin lewat Corepack, hanya menyalin `package.json` dan `pnpm-lock.yaml`, lalu menjalankan `pnpm install --frozen-lockfile`. Pemisahan dari `COPY . .` memanfaatkan **layer caching** Docker berbasis checksum file, sehingga perubahan kode di `src/` tidak memicu instalasi ulang paket.
2. **Stage `builder` (`FROM deps`):** Menyalin source code (yang sudah disaring `.dockerignore`) dan menjalankan `pnpm run typecheck && pnpm run build`. Error TypeScript 7 atau Vite 8 langsung menggagalkan build CI sebelum image produksi terbentuk. Seluruh source `.ts`/`.tsx`, `test/`, dan `node_modules` berhenti di stage ini.
3. **Stage `runner` (`nginxinc/nginx-unprivileged:1.27-alpine`):** Image minimal Alpine yang menjalankan Nginx tanpa `root`. Hanya `dist/`, `nginx/default.conf`, dan `nginx/40-generate-env.sh` yang disalin ke dalamnya.

```mermaid
flowchart LR
    CTX["Build Context (.dockerignore)"] --> S1["Stage 1: deps (node:26-alpine + pnpm)"]
    S1 --> S2["Stage 2: builder (typecheck + vite build)"]
    S2 -->|"COPY /app/dist"| S3["Stage 3: runner (nginx-unprivileged UID 101)"]
    CONF["nginx/default.conf + 40-generate-env.sh"] --> S3
    ENV["Runtime ENV (ANTRERAPI_*)"] -->|"Container Startup"| GEN["/docker-entrypoint.d/40-generate-env.sh"]
    GEN -->|"Menulis"| FILE["/usr/share/nginx/html/env.js"]
    S3 --> PORT["HTTP :8080 (/healthz, /env.js, /assets/)"]
    FILE --> PORT
```

Peran `.dockerignore` sering diremehkan padahal sangat krusial bagi kecepatan dan keamanan. Tanpa `.dockerignore`, Docker daemon akan mengompresi dan mengirim folder `node_modules/` lokal, `.git/`, `coverage/`, hingga artefak `.vite/` ke build context. Selain memperlambat build hingga hitungan menit, menyalin `.git/` atau file `.log` lokal berisiko mencemari layer intermediate dengan riwayat commit atau data debug sensitif.

### Prinsip least privilege: user non-root, port unprivileged, dan read-only mindset

Dalam orkestrator seperti Kubernetes, OpenShift, atau Amazon ECS, menjalankan container sebagai `root` (UID `0`) adalah risiko keamanan serius. Bila terjadi container breakout, hak akses `root` memperbesar peluang eskalasi terhadap kernel host maupun volume yang di-mount. Image `nginx:alpine` klasik memakai `root` hanya untuk mengikat port privileged di bawah `1024` (`80`/`443`). Padahal di arsitektur produksi, terminasi TLS hampir selalu ditangani Ingress Controller atau Load Balancer di luar container frontend.

Dengan `nginxinc/nginx-unprivileged:1.27-alpine`, Nginx berjalan sebagai UID `101` (`nginx`). Konsekuensinya:

- **Port listening di atas `1024`:** Nginx memakai `listen 8080;` dan `Dockerfile` mencantumkan `EXPOSE 8080`. Ingat bahwa `EXPOSE` bersifat dokumentatif; port aktual selalu ditentukan oleh directive `listen` di Nginx.
- **Kepemilikan berkas saat startup:** Entrypoint `40-generate-env.sh` menulis `/usr/share/nginx/html/env.js` saat boot, sehingga UID `101` wajib punya izin tulis. Karena itu `Dockerfile` sementara berpindah ke `USER root` hanya untuk `chmod +x` dan `chown -R 101:101 /usr/share/nginx/html`, lalu segera kembali ke `USER 101`.
- **Kesiapan `readOnlyRootFilesystem`:** Pada cluster Kubernetes berprofil keamanan ketat (`restricted`), penulisan ke `/usr/share/nginx/html/env.js` akan gagal kecuali Anda me-mount `emptyDir` pada path target (atau mengarahkan `ANTRERAPI_ENV_OUT` ke direktori writable serta memasang `emptyDir` di `/tmp` dan `/var/cache/nginx`).

Penyesuaian kecil ini menghemat banyak rework saat audit keamanan enterprise atau migrasi platform container.

### Build-time baking versus runtime configuration (`window.__ENV__`)

Untuk memahami prinsip Build Once, Deploy Anywhere (Twelve-Factor App: Store config in the environment), kita perlu membandingkan siklus hidup nilai konfigurasi pada dua pendekatan berikut.

Pada build-time baking (`import.meta.env.VITE_*` atau `process.env.REACT_APP_*`), bundler memperlakukan variabel environment seperti konstanta compile-time:

```ts
const apiBase = import.meta.env.VITE_API_BASE_URL;
```

Saat `vite build` selesai, ekspresi tersebut digantikan string literal `"https://staging-api.antrerapi.test"`. Anda tidak dapat mengubahnya lewat `docker run -e ...` maupun ConfigMap Kubernetes karena file statis tidak membaca environment variable OS.

Pada pola [Runtime Config](../../../05-lampiran/glosarium.md#runtime-config), artefak `dist/assets/` bersifat **environment-agnostic** tanpa satu pun URL environment tertanam. Alurnya terbagi tiga tahap:

1. **Container startup:** Image Nginx mengeksekusi script executable di `/docker-entrypoint.d/` sebelum menerima trafik. Script `40-generate-env.sh` membaca variabel `ANTRERAPI_*` lalu menulis `/usr/share/nginx/html/env.js` yang mengisi `window.__ENV__ = Object.freeze({...})`.
2. **HTML bootstrap:** `index.html` memuat `<script src="/env.js"></script>` secara sinkron di `<head>`, **sebelum** `src/main.tsx`, agar `window.__ENV__` pasti tersedia sejak baris pertama kode React tanpa request `fetch('/config.json')` asinkron.
3. **Inisialisasi React:** Modul `src/config/runtime-env.ts` membaca dan memvalidasi `window.__ENV__` secara ketat lalu mengembalikan objek `RuntimeEnv` yang dibekukan (`Object.freeze`).

```mermaid
sequenceDiagram
    participant Orch as Orkestrator (Docker / K8s)
    participant EP as 40-generate-env.sh
    participant NG as Nginx (:8080)
    participant BR as Browser (AntreRapi)
    participant App as React (src/main.tsx)

    Orch->>EP: Start container + ENV ANTRERAPI_*
    EP->>NG: Tulis /usr/share/nginx/html/env.js
    BR->>NG: GET /klinik-sehat/booking/123
    NG-->>BR: 200 index.html (no-cache, must-revalidate)
    BR->>NG: GET /env.js (sinkron di head)
    NG-->>BR: 200 window.__ENV__ (no-store, max-age=0)
    BR->>NG: GET /assets/index-hash.js
    NG-->>BR: 200 Bundle JS (max-age=31536000, immutable)
    BR->>App: Eksekusi main.tsx & getRuntimeEnv()
    App-->>BR: UI aktif memakai apiBaseUrl valid (atau alert fail-fast)
```

Mari kita bandingkan kedua pendekatan tersebut dari sudut pandang operasional jangka panjang:

| Aspek | Build-Time (`VITE_*` / `REACT_APP_*`) | Runtime Config (`window.__ENV__` via `/env.js`) |
| :--- | :--- | :--- |
| **Jumlah image untuk 3 environment** | 3 image berbeda (staging != prod) | 1 image digest identik dipromosikan lintas environment |
| **Kecepatan promosi & rollback** | Harus rebuild di CI bila nilai env berubah | Instan, cukup restart pod atau ubah ConfigMap/ENV |
| **Integritas pengujian QA** | Risiko "works in staging, fails in prod" karena artefak beda | Binary JS/CSS yang diuji QA persis sama dengan production |
| **Optimalisasi tree-shaking** | Sangat baik (cabang mati dihapus bundler) | Konfigurasi runtime tidak bisa di-tree-shake |
| **Tambahan request jaringan** | Tidak ada (nilai tertanam di bundle) | 1 request kecil sinkron (`/env.js`, ~191 byte) |
| **Validasi kesalahan env** | Bisa gagal saat build CI | Wajib divalidasi fail-fast saat startup container & boot browser |

Apakah ini berarti seluruh `VITE_*` harus dilarang? Tidak. Variabel yang **benar-benar bersifat properti build**—seperti mode bundler, flags diagnostik source map saat kompilasi, atau metadata konstan yang tidak berbeda antar-deployment—tetap tepat berada di build-time. Namun semua nilai yang berubah antar-environment deployment (`apiBaseUrl`, `appEnv`, `tenantMode`, `releaseVersion`, endpoint observability publik) wajib berpindah ke runtime config.

### Kontrak Nginx untuk SPA: routing fallback, strategi cache berjenjang, healthcheck, dan security header

Banyak insiden produksi frontend bukanlah bug React, melainkan miskonfigurasi reverse proxy di depan berkas statis. Untuk AntreRapi Console yang mengandalkan [CSR](../../../05-lampiran/glosarium.md#csr) dan client-side routing (seperti `/klinik-sehat/booking/123`), konfigurasi Nginx harus memenuhi empat kontrak terpisah:

1. **SPA fallback (`try_files`) selektif:** Saat pengguna me-refresh `/klinik-sehat/booking/123`, `location / { try_files $uri $uri/ /index.html; }` mengembalikan `index.html` agar React Router mengambil alih. Sebaliknya, pada `/assets/` dan `/env.js` kita memakai `try_files $uri =404;` agar permintaan chunk JS lama yang terhapus mengembalikan `404` yang jujur—bukan HTML `200 OK` yang memicu `Unexpected token '<'`.
2. **Strategi [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) tiga lapis:** Setiap jenis berkas statis memiliki umur perubahan berbeda:

| Path | Kebijakan `Cache-Control` | Alasan Arsitektural |
| :--- | :--- | :--- |
| `/env.js` | `no-store, no-cache, must-revalidate, max-age=0` | Tidak memiliki content hash. Jika di-cache browser atau proxy CDN, perubahan URL API saat restart container atau failover region tidak akan pernah diterima pengguna. |
| `/index.html` | `no-cache, must-revalidate` | Menjadi "peta" yang menunjuk nama file JS/CSS ber-hash terbaru. Browser masih boleh memanfaatkan validasi bersyarat ([ETag](../../../05-lampiran/glosarium.md#etag) / `If-None-Match`) dan menerima `304 Not Modified`, tetapi wajib mengecek ulang ke server sebelum memakai salinan lama. |
| `/assets/` | `public, max-age=31536000, immutable` | Vite 8 menyematkan hash konten pada setiap nama berkas (`index-y5GeVj71.js`, `index-7oVPIS28.css`). Perubahan satu byte saja menghasilkan nama file baru, sehingga cache 1 tahun penuh sangat aman dan menghemat bandwidth. |
| `/healthz` | `access_log off;` + `200 "ok\n"` | Dipanggil tiap 30 detik oleh Docker `HEALTHCHECK` atau probe Kubernetes. Mematikan access log mencegah log produksi dibanjiri ribuan baris noise healthcheck setiap hari. |

3. **Security header dan pewarisan `add_header`:** AntreRapi memasang `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, dan [CSP](../../../05-lampiran/glosarium.md#csp) (`script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`). Karena **satu `add_header` di dalam `location` membatalkan seluruh pewarisan `add_header` dari `server`**, kelima header tersebut wajib diulang di `/env.js`, `/index.html`, dan `/assets/`.
4. **Kesesuaian CSP dengan `/env.js`:** Karena dimuat sebagai berkas eksternal same-origin, kita **tidak memerlukan `'unsafe-inline'`** pada `script-src`, sehingga pertahanan [XSS](../../../05-lampiran/glosarium.md#xss) tetap ketat dibanding menyuntikkan `<script>` inline ke HTML.

### Batas keamanan konfigurasi client dan validasi fail-fast

Salah satu kesalahpahaman paling berbahaya pada runtime config adalah anggapan bahwa *"karena nilainya berasal dari environment variable container/Kubernetes, nilainya aman dan rahasia"*. Tidak demikian. Begitu `40-generate-env.sh` menulis nilai tersebut ke `/usr/share/nginx/html/env.js`, **siapa pun di internet dapat menjalankan `curl https://console.antrerapi.test/env.js` atau membuka tab Network di DevTools dan membaca seluruh isinya**.

Aturan emasnya tegas: `/env.js` hanya boleh memuat **parameter konfigurasi publik** yang memang dibutuhkan browser untuk menemukan backend dan menyesuaikan tampilan tenant. Kredensial privat seperti `DATABASE_URL`, `OIDC_CLIENT_SECRET`, `JWT_PRIVATE_KEY`, API key layanan pembayaran pihak ketiga, maupun token akses internal harus selalu berada di backend atau BFF.

Selain risiko kebocoran rahasia, ada pula risiko **injeksi sintaks JavaScript** saat menghasilkan `env.js` dan risiko **konfigurasi korup** saat container di-deploy. Jika nilai environment berisi tanda kutip atau karakter baris baru dan disisipkan dengan interpolasi teks mentah, berkas `/env.js` bisa mengalami `SyntaxError` (membuat seluruh aplikasi layar putih) atau bahkan menjadi vektor injeksi script. Di sisi lain, apabila operator DevOps tidak sengaja menulis `http://prod-api.antrerapi.test` (tanpa TLS) atau salah ketik `appEnv: "prd"`, browser tidak boleh diam-diam mengirim permintaan booking ke URL yang tidak terenkripsi. Validasi fail-fast menggunakan [type narrowing](../../../05-lampiran/glosarium.md#type-narrowing) dan [discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) memastikan kesalahan tertangkap sejak menit pertama boot dengan pesan diagnostik yang jelas.

Perlu juga dicatat satu perbedaan penting pada implementasi referensi di folder `kode/`: generator Node ESM (`kode/scripts/generate-runtime-env.mjs`) sudah menerapkan serialisasi `JSON.stringify`, allowlist enum, validasi URL HTTPS, dan pemblokiran pola nama variabel rahasia (`SECRET`, `PRIVATE_KEY`, `PASSWORD`, `ACCESS_TOKEN`, `API_KEY`). Sementara itu, script shell container `kode/nginx/40-generate-env.sh` masih melakukan escaping string kutip tunggal minimal via `sed` dan belum memvalidasi enum maupun daftar kata terlarang secara mandiri. Memahami celah ini membantu Anda merancang perbaikan di production—misalnya menjalankan validasi melalui binary/script teruji saat admission/startup atau menerapkan pemeriksaan `env` ketat di pipeline CI/CD sebelum manifest Kubernetes diterapkan.

### Legacy Bridge Note

Aplikasi frontend enterprise yang berusia beberapa tahun jarang langsung lahir dengan multi-stage Nginx non-root dan `/env.js`. Pada aplikasi React legacy, pola yang paling sering Anda temui adalah:

- **Single-stage `Dockerfile` atau build-time baking `REACT_APP_*` / `VITE_*`:** Setiap environment memiliki pipeline build terpisah di Jenkins atau GitLab CI yang menyuntikkan URL backend saat `yarn build` atau `webpack` berjalan.
- **Nginx berjalan sebagai `root` di port `80`:** Konfigurasi lama menaruh `listen 80;` dan tidak memiliki endpoint `/healthz` maupun pemisahan header `Cache-Control` antara `/assets/` dan berkas konfigurasi.
- **Ratusan berkas yang membaca `process.env.REACT_APP_API_URL` atau `import.meta.env.VITE_API_URL` secara tersebar:** Memperbarui seluruh file dalam satu pull request besar sangat berisiko memicu konflik merge dan regresi pada modul bisnis penting.

Pendekatan migrasi aman mengikuti semangat [Strangler Fig pattern](../../../05-lampiran/glosarium.md#strangler-fig) secara bertahap tanpa menghentikan rilis fitur:

1. **Perkenalkan lapisan adapter tunggal:** Buat fungsi transisi (seperti `resolveApiBaseUrl` pada Latihan 4) yang selalu memprioritaskan `window.__ENV__` terlebih dahulu, dan hanya jatuh ke `import.meta.env.VITE_API_URL` (atau `process.env.REACT_APP_API_URL` pada aplikasi CRA/Webpack 4) apabila runtime config belum tersedia. Saat transisi, aplikasi lokal developer dan CI lama tetap berjalan mulus.
2. **Pindahkan infrastruktur container terlebih dahulu:** Ubah `Dockerfile` ke pola multi-stage non-root port `8080`, tambahkan `.dockerignore`, pasang `/healthz`, dan aktifkan `40-generate-env.sh`. Di tahap ini, sekalipun masih ada beberapa modul yang memakai fallback build-time, image container sudah ringan, aman, dan sesuai standar cluster.
3. **Alihkan pemanggil secara bertahap dan aktifkan metrik sumber:** Log telemetri atau warning di mode staging tiap kali fallback build-time masih terpanggil (`source === 'build-fallback'`). Setelah seluruh fitur utama berpindah ke `getRuntimeEnv()` dan hit fallback mencapai nol, hapus nilai `VITE_*`/`REACT_APP_*` terkait dari CI sehingga satu image artifact murni tercapai.

---

## Praktik

Pada bagian praktik ini, kita menelusuri seluruh berkas referensi nyata yang ada di dalam subfolder `./kode/` milik Modul 22. Perhatikan bagaimana setiap komponen—mulai dari `Dockerfile`, konfigurasi Nginx, generator `env.js`, hingga validator TypeScript 7 dan React 19—saling terhubung membentuk satu rantai jaminan keamanan dan determinisme.

### Langkah 1 · Multi-stage Dockerfile dan `.dockerignore` ketat

Langkah pertama membangun pondasi container adalah mengisolasi build context melalui `.dockerignore`, lalu mendefinisikan tiga stage (`deps`, `builder`, `runner`) pada `Dockerfile`. Perhatikan urutan instruksi `COPY` yang mengutamakan cache layer dan perpindahan user ke UID `101`.

```dockerfile
# File: Dockerfile
# syntax=docker/dockerfile:1

FROM node:26-alpine AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.15.0 --activate
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS builder
COPY . .
RUN pnpm run typecheck && pnpm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runner
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/40-generate-env.sh /docker-entrypoint.d/40-generate-env.sh
USER root
RUN chmod +x /docker-entrypoint.d/40-generate-env.sh \
    && chown -R 101:101 /usr/share/nginx/html
USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
```

Seluruh direktori hasil build lokal dan metadata Git dikecualikan agar tidak pernah terkirim ke Docker daemon:

```text
# File: .dockerignore
node_modules
dist
.vite
coverage
.git
*.log
```

Perhatikan detail `HEALTHCHECK` di bagian bawah `Dockerfile`: perintah `wget -qO- http://127.0.0.1:8080/healthz || exit 1` memilih `127.0.0.1` alih-alih `localhost` untuk menghindari potensi kendala resolusi IPv6 (`::1`) pada beberapa konfigurasi Alpine Linux ketika Nginx hanya mendengarkan IPv4.

### Langkah 2 · Konfigurasi Nginx produksi dan skrip entrypoint container

Tahap berikutnya adalah mengatur perilaku HTTP Nginx pada port `8080` serta menulis script POSIX `sh` yang dieksekusi otomatis oleh `nginxinc/nginx-unprivileged` saat container boot.

```nginx
# File: nginx/default.conf
server {
    listen 8080;
    server_name _;

    root /usr/share/nginx/html;
    index index.html;

    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https:; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none';" always;

    location = /healthz {
        access_log off;
        add_header Content-Type text/plain;
        return 200 "ok\n";
    }

    location = /env.js {
        add_header Cache-Control "no-store, no-cache, must-revalidate, max-age=0" always;
        add_header X-Content-Type-Options "nosniff" always;
        add_header X-Frame-Options "DENY" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
        add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https:; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none';" always;
        try_files $uri =404;
    }

    location = /index.html {
        add_header Cache-Control "no-cache, must-revalidate" always;
        add_header X-Content-Type-Options "nosniff" always;
        add_header X-Frame-Options "DENY" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
        add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https:; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none';" always;
    }

    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable" always;
        add_header X-Content-Type-Options "nosniff" always;
        add_header X-Frame-Options "DENY" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
        add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https:; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none';" always;
        try_files $uri =404;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Flag `always` pada setiap directive `add_header` sangat penting karena secara default Nginx hanya menyertakan header kustom pada kode respons sukses tertentu (`200`, `201`, `204`, `301`, dst.), sehingga halaman error `404` atau `500` bisa kehilangan header keamanan apabila `always` dihilangkan.

Selanjutnya, script entrypoint berikut berjalan setiap kali container di-start dan menimpa `/usr/share/nginx/html/env.js` sesuai environment variable `ANTRERAPI_*` yang diterima container:

```sh
# File: nginx/40-generate-env.sh
#!/bin/sh
set -eu

OUT_FILE="${ANTRERAPI_ENV_OUT:-/usr/share/nginx/html/env.js}"
APP_ENV="${ANTRERAPI_APP_ENV:-production}"
API_BASE_URL="${ANTRERAPI_API_BASE_URL:-https://api.antrerapi.test}"
TENANT_MODE="${ANTRERAPI_TENANT_MODE:-subdomain}"
RELEASE_VERSION="${ANTRERAPI_RELEASE_VERSION:-2026.12.0}"

escape_js() {
  printf '%s' "$1" | tr -d '\r\n' | sed -e 's/\\/\\\\/g' -e "s/'/\\\\'/g"
}

cat > "$OUT_FILE" <<EOF
// File: public/env.js
window.__ENV__ = Object.freeze({
  appEnv: '$(escape_js "$APP_ENV")',
  apiBaseUrl: '$(escape_js "$API_BASE_URL")',
  tenantMode: '$(escape_js "$TENANT_MODE")',
  releaseVersion: '$(escape_js "$RELEASE_VERSION")',
});
EOF
```

Penggunaan `set -eu` memastikan script langsung berhenti jika terjadi kegagalan perintah atau variabel tak terdefinisi.

### Langkah 3 · Generator `env.js` lokal berbasis Node ESM

Untuk kebutuhan pengembangan lokal, pengujian otomatis, maupun pipeline CI sebelum image di-deploy, proyek `kode/` menyediakan generator Node ESM `scripts/generate-runtime-env.mjs` yang menerapkan validasi ketat dan serialisasi aman `JSON.stringify`:

```js
// File: scripts/generate-runtime-env.mjs
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ALLOWED_ENVS = new Set(['development', 'staging', 'production']);
const ALLOWED_TENANT_MODES = new Set(['subdomain', 'path']);
const FORBIDDEN_SECRET_PATTERN = /(SECRET|PRIVATE_KEY|PASSWORD|ACCESS_TOKEN|API_KEY)/i;

export function buildRuntimeEnvPayload(envSource) {
  for (const key of Object.keys(envSource)) {
    if (key.startsWith('ANTRERAPI_') && FORBIDDEN_SECRET_PATTERN.test(key)) {
      throw new Error(`Variabel sensitif '${key}' dilarang masuk ke runtime browser env.js.`);
    }
  }

  const appEnv = envSource.ANTRERAPI_APP_ENV ?? 'development';
  if (!ALLOWED_ENVS.has(appEnv)) {
    throw new Error(`ANTRERAPI_APP_ENV tidak valid: '${appEnv}'.`);
  }

  const apiBaseUrl = envSource.ANTRERAPI_API_BASE_URL ?? 'https://api.antrerapi.test';
  let parsedUrl;
  try {
    parsedUrl = new URL(apiBaseUrl);
  } catch {
    throw new Error(`ANTRERAPI_API_BASE_URL bukan URL valid: '${apiBaseUrl}'.`);
  }
  const isLocal = parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1';
  if (parsedUrl.protocol !== 'https:' && !(parsedUrl.protocol === 'http:' && isLocal)) {
    throw new Error(`ANTRERAPI_API_BASE_URL wajib HTTPS (kecuali localhost): '${apiBaseUrl}'.`);
  }

  const tenantMode = envSource.ANTRERAPI_TENANT_MODE ?? 'subdomain';
  if (!ALLOWED_TENANT_MODES.has(tenantMode)) {
    throw new Error(`ANTRERAPI_TENANT_MODE tidak valid: '${tenantMode}'.`);
  }

  const releaseVersion = envSource.ANTRERAPI_RELEASE_VERSION ?? '2026.12.0-dev';
  return {
    appEnv,
    apiBaseUrl: parsedUrl.toString().replace(/\/$/, ''),
    tenantMode,
    releaseVersion,
  };
}

export function formatRuntimeEnvScript(payload) {
  return `// File: public/env.js\nwindow.__ENV__ = Object.freeze(${JSON.stringify(payload, null, 2)});\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const outIndex = process.argv.indexOf('--out');
  const outPath = outIndex !== -1 && process.argv[outIndex + 1] ? process.argv[outIndex + 1] : 'public/env.js';
  const payload = buildRuntimeEnvPayload(process.env);
  writeFileSync(resolve(process.cwd(), outPath), formatRuntimeEnvScript(payload), 'utf8');
  console.log(`Generated ${outPath} (${payload.appEnv} -> ${payload.apiBaseUrl})`);
}
```

Contoh berkas default hasil generator untuk mode lokal tersimpan di `kode/public/env.js` (dan ikut disalin ke `dist/env.js` saat `vite build`, lalu ditimpa oleh `40-generate-env.sh` saat container menyala di server):

```js
// File: public/env.js
window.__ENV__ = Object.freeze({
  appEnv: 'development',
  apiBaseUrl: 'https://api.antrerapi.test',
  tenantMode: 'subdomain',
  releaseVersion: '2026.12.0-dev',
});
```

### Langkah 4 · Pemuatan sinkron di HTML dan validator `runtime-env.ts` fail-fast

Pada `index.html`, `/env.js` dimuat sebelum script modul aplikasi agar konfigurasi sudah siap sejak evaluasi modul pertama:

```html
<!-- File: index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AntreRapi — Containerization & Runtime Config</title>
    <script src="/env.js"></script>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Kemudian `src/config/runtime-env.ts` bertindak sebagai gerbang validasi bertipe aman di browser. Perhatikan bagaimana `Window.__ENV__` dideklarasikan sebagai [unknown](../../../05-lampiran/glosarium.md#unknown-type) sehingga tidak ada kode yang boleh mengasumsikan strukturnya valid tanpa melewati `parseRuntimeEnv`:

```ts
// File: src/config/runtime-env.ts
export type AppEnv = 'development' | 'staging' | 'production';
export type TenantMode = 'subdomain' | 'path';

export interface RuntimeEnv {
  readonly appEnv: AppEnv;
  readonly apiBaseUrl: string;
  readonly tenantMode: TenantMode;
  readonly releaseVersion: string;
}

export type RuntimeEnvResult =
  | { readonly ok: true; readonly env: RuntimeEnv }
  | { readonly ok: false; readonly error: string };

declare global {
  interface Window {
    __ENV__?: unknown;
  }
}

const VALID_ENVS: readonly AppEnv[] = ['development', 'staging', 'production'];
const VALID_TENANT_MODES: readonly TenantMode[] = ['subdomain', 'path'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseRuntimeEnv(raw: unknown): RuntimeEnvResult {
  if (!isRecord(raw)) {
    return {
      ok: false,
      error: 'Konfigurasi runtime window.__ENV__ tidak ditemukan atau bukan objek.',
    };
  }

  const appEnv = raw.appEnv;
  if (typeof appEnv !== 'string' || !VALID_ENVS.includes(appEnv as AppEnv)) {
    return { ok: false, error: 'Nilai appEnv tidak valid (wajib development | staging | production).' };
  }

  const apiBaseUrlRaw = raw.apiBaseUrl;
  if (typeof apiBaseUrlRaw !== 'string' || apiBaseUrlRaw.trim() === '') {
    return { ok: false, error: 'Nilai apiBaseUrl wajib diisi di runtime env.js.' };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(apiBaseUrlRaw);
  } catch {
    return { ok: false, error: `Format apiBaseUrl tidak valid: ${apiBaseUrlRaw}` };
  }

  const isLocal = parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1';
  if (parsedUrl.protocol !== 'https:' && !(parsedUrl.protocol === 'http:' && isLocal)) {
    return { ok: false, error: 'apiBaseUrl wajib menggunakan HTTPS di luar localhost.' };
  }

  const tenantMode = raw.tenantMode;
  if (typeof tenantMode !== 'string' || !VALID_TENANT_MODES.includes(tenantMode as TenantMode)) {
    return { ok: false, error: 'Nilai tenantMode wajib subdomain atau path.' };
  }

  const releaseVersion =
    typeof raw.releaseVersion === 'string' && raw.releaseVersion.trim() !== ''
      ? raw.releaseVersion.trim()
      : 'unversioned';

  return {
    ok: true,
    env: Object.freeze({
      appEnv: appEnv as AppEnv,
      apiBaseUrl: parsedUrl.toString().replace(/\/$/, ''),
      tenantMode: tenantMode as TenantMode,
      releaseVersion,
    }),
  };
}

export function getRuntimeEnv(): RuntimeEnvResult {
  return parseRuntimeEnv(typeof window !== 'undefined' ? window.__ENV__ : undefined);
}
```

### Langkah 5 · Integrasi antarmuka simulasi dan pengujian Vitest

Komponen `src/app.tsx` menampilkan konfigurasi aktif hasil `getRuntimeEnv()` atau merender banner `role="alert"` yang jelas ketika `window.__ENV__` hilang maupun tidak valid. Tombol simulasi memungkinkan Anda menguji pergantian environment tanpa membangun ulang bundle:

```tsx
// File: src/app.tsx
import { useState } from 'react';
import { getRuntimeEnv, parseRuntimeEnv, type AppEnv } from './config/runtime-env.ts';

const PRESETS: Record<AppEnv, unknown> = {
  development: {
    appEnv: 'development',
    apiBaseUrl: 'https://api.antrerapi.test',
    tenantMode: 'subdomain',
    releaseVersion: '2026.12.0-dev',
  },
  staging: {
    appEnv: 'staging',
    apiBaseUrl: 'https://staging-api.antrerapi.test',
    tenantMode: 'subdomain',
    releaseVersion: '2026.12.0-rc.1',
  },
  production: {
    appEnv: 'production',
    apiBaseUrl: 'https://prod-api.antrerapi.test',
    tenantMode: 'path',
    releaseVersion: '2026.12.0',
  },
};

export function App() {
  const [result, setResult] = useState(() => getRuntimeEnv());

  function simulateContainerEnv(envKey: AppEnv) {
    setResult(parseRuntimeEnv(PRESETS[envKey]));
  }

  return (
    <main className="shell">
      <section className="panel">
        <span className="badge">AntreRapi · Build Once, Deploy Anywhere</span>
        <h1>Containerization &amp; Runtime Config</h1>
        <p>
          Image Docker hanya di-build satu kali. Saat container dijalankan di staging atau production,
          entrypoint Nginx menulis <code>/env.js</code> tanpa me-rebuild bundle JavaScript.
        </p>

        <div className="controls" aria-label="Simulasi pergantian runtime environment">
          <button type="button" onClick={() => simulateContainerEnv('development')}>
            Simulasi Development
          </button>
          <button type="button" onClick={() => simulateContainerEnv('staging')}>
            Simulasi Staging
          </button>
          <button type="button" className="secondary" onClick={() => simulateContainerEnv('production')}>
            Simulasi Production
          </button>
        </div>
      </section>

      {result.ok ? (
        <section className="panel" aria-label="Konfigurasi runtime aktif">
          <h2>Konfigurasi Runtime Aktif</h2>
          <div className="grid">
            <article className="card">
              <strong>Environment</strong>
              <p data-testid="app-env">{result.env.appEnv}</p>
            </article>
            <article className="card">
              <strong>API Base URL</strong>
              <p data-testid="api-base-url">{result.env.apiBaseUrl}</p>
            </article>
            <article className="card">
              <strong>Tenant Mode</strong>
              <p data-testid="tenant-mode">{result.env.tenantMode}</p>
            </article>
            <article className="card">
              <strong>Release Version</strong>
              <p data-testid="release-version">{result.env.releaseVersion}</p>
            </article>
          </div>
        </section>
      ) : (
        <section className="panel" role="alert">
          <span className="badge badge-error">Runtime Config Tidak Valid</span>
          <p>{result.error}</p>
        </section>
      )}
    </main>
  );
}
```

Pengujian otomatis di `test/runtime-config.test.tsx` memverifikasi empat kontrak kunci: normalisasi trailing slash dan `Object.freeze`, penolakan URL HTTP non-localhost, penolakan variabel sensitif oleh generator `env.js`, serta perilaku UI fail-fast ketika `window.__ENV__` tidak tersedia:

```tsx
// File: test/runtime-config.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { buildRuntimeEnvPayload, formatRuntimeEnvScript } from '../scripts/generate-runtime-env.mjs';
import { App } from '../src/app.tsx';
import { parseRuntimeEnv } from '../src/config/runtime-env.ts';

afterEach(() => {
  cleanup();
  delete window.__ENV__;
});

describe('Modul 22 — Runtime Config & Containerization', () => {
  it('memvalidasi window.__ENV__ yang sah dan membekukan objek hasilnya', () => {
    const parsed = parseRuntimeEnv({
      appEnv: 'staging',
      apiBaseUrl: 'https://staging-api.antrerapi.test/',
      tenantMode: 'subdomain',
      releaseVersion: '2026.12.0-rc.1',
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.env.apiBaseUrl).toBe('https://staging-api.antrerapi.test');
      expect(Object.isFrozen(parsed.env)).toBe(true);
    }
  });

  it('menolak apiBaseUrl HTTP non-localhost agar koneksi production tetap terenkripsi', () => {
    const parsed = parseRuntimeEnv({
      appEnv: 'production',
      apiBaseUrl: 'http://api.antrerapi.test',
      tenantMode: 'path',
    });

    expect(parsed.ok).toBe(false);
  });

  it('generator env.js menolak variabel rahasia dan menghasilkan Object.freeze', () => {
    expect(() =>
      buildRuntimeEnvPayload({
        ANTRERAPI_APP_ENV: 'production',
        ANTRERAPI_API_SECRET: 'super-secret-do-not-expose',
      }),
    ).toThrow(/sensitif/i);

    const payload = buildRuntimeEnvPayload({
      ANTRERAPI_APP_ENV: 'production',
      ANTRERAPI_API_BASE_URL: 'https://prod-api.antrerapi.test',
      ANTRERAPI_TENANT_MODE: 'path',
      ANTRERAPI_RELEASE_VERSION: '2026.12.0',
    });
    const script = formatRuntimeEnvScript(payload);

    expect(script).toContain('window.__ENV__ = Object.freeze(');
    expect(script).toContain('https://prod-api.antrerapi.test');
  });

  it('menampilkan alert ketika window.__ENV__ hilang dan memperbarui UI saat simulasi staging', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('alert').textContent).toMatch(/window\.__ENV__/i);

    await user.click(screen.getByRole('button', { name: /simulasi staging/i }));
    expect(screen.getByTestId('app-env').textContent).toBe('staging');
    expect(screen.getByTestId('api-base-url').textContent).toBe('https://staging-api.antrerapi.test');
  });
});
```

### Menjalankan dan menguji

Masuk ke folder `kode/` lalu jalankan instalasi dependensi, test suite Vitest, serta skrip verifikasi menyeluruh modul (`uji.ps1`):

```powershell
cd 01-react/bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/kode
pnpm install --frozen-lockfile
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan pada proyek referensi:

```text
 RUN  v5.1.2 .../kode

 ✓ test/runtime-config.test.tsx (4 tests) 154ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Duration  1.98s
```

Keluaran ringkas `pwsh -NoProfile -File .\uji.ps1` yang diharapkan (memeriksa versi Node.js >= 26 & pnpm >= 10, `kode/`, seluruh `solusi/latihan-1..4`, header `File:`, UTF-8 tanpa BOM, kelengkapan berkas, serta audit statis `Dockerfile` dan `nginx/default.conf`):

```text
=== Menguji Modul 22 React · Containerization, Multi-Stage Docker & Runtime Config ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, Dockerfile, nginx/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Multi-stage Dockerfile non-root, Nginx port 8080 & runtime env.js terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 22 React).
```

Bila Docker daemon tersedia di mesin lokal Anda, Anda juga dapat menguji pola Build Once, Deploy Anywhere secara langsung dengan satu image yang sama untuk dua environment berbeda:

```powershell
docker build -t antrerapi-console:local .
docker run --rm -p 8080:8080 `
  -e ANTRERAPI_APP_ENV=staging `
  -e ANTRERAPI_API_BASE_URL=https://staging-api.antrerapi.test `
  -e ANTRERAPI_TENANT_MODE=subdomain `
  -e ANTRERAPI_RELEASE_VERSION=2026.12.0-rc.1 `
  antrerapi-console:local
```

Kunjungi `http://127.0.0.1:8080/env.js` untuk memastikan header `Cache-Control: no-store` terpasang, lalu hentikan dan jalankan ulang image yang persis sama dengan `ANTRERAPI_APP_ENV=production` tanpa pernah menjalankan `docker build` kedua.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Di Nginx, mendeklarasikan `add_header Cache-Control ...` di dalam blok `location` menghentikan pewarisan seluruh directive `add_header` dari level `server`. Pastikan header keamanan (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, dan `Content-Security-Policy`) ikut dipasang di setiap blok `location` seperti `/index.html`, `/env.js`, dan `/assets/`—atau sentralisasi dalam satu snippet `include /etc/nginx/snippets/security-headers.conf;` agar tidak terjadi drift.

Selain aturan header Nginx tersebut, praktik berikut membedakan container frontend kelas eksperimen dari container production yang tahan banting:

1. **Pin base image dengan digest SHA-256 dan buat tag deterministik:** Tag seperti `nginxinc/nginx-unprivileged:1.27-alpine` masih bisa berubah ketika maintainer merilis patch keamanan. Di pipeline production (yang diperdalam pada Modul 23), sematkan digest (`@sha256:...`) serta pasangkan dengan bot pembaruan dependensi otomatis dan pembuatan [SBOM](../../../05-lampiran/glosarium.md#sbom) agar setiap build 100% reproducible.
2. **Optimalkan layer ownership pada `COPY`:** Pada `Dockerfile` referensi, perintah `RUN chown -R 101:101 /usr/share/nginx/html` berjalan setelah `COPY`, yang dalam sistem overlay filesystem Docker menduplikasi ukuran layer berkas statis (meskipun kecil untuk 224 KB, dampaknya terasa besar jika aplikasi memuat aset media/font ratusan megabita). Di repositori skala besar, gunakan `COPY --chown=101:101 --from=builder /app/dist /usr/share/nginx/html` agar tidak ada duplikasi layer.
3. **Siapkan dukungan `readOnlyRootFilesystem: true`:** Jika tim platform mewajibkan container tanpa akses tulis pada root filesystem di Kubernetes, arahkan `ANTRERAPI_ENV_OUT` ke volume `emptyDir` (misalnya `/run/antrerapi/env.js`) lalu petakan di Nginx memakai `alias /run/antrerapi/env.js;`, serta siapkan `emptyDir` untuk `/var/cache/nginx` dan `/tmp`.
4. **Aktifkan kompresi [Brotli](../../../05-lampiran/glosarium.md#brotli) atau Gzip dan batasi ukuran upload/timeout:** Sajikan file `.gz` atau `.br` yang sudah dikompresi di tahap build (atau lewat CDN di depan Nginx) agar CPU container tidak terbebani kompresi ulang tiap request untuk berkas statis yang sama.
5. **Tangani `source map` secara aman:** Jangan menyalin berkas `*.js.map` ke dalam `/usr/share/nginx/html` pada image production. Gunakan mode `hidden` pada Vite sehingga [source map](../../../05-lampiran/glosarium.md#source-map) hanya diunggah ke server observabilitas (seperti Sentry) dan tidak mengekspos source code TypeScript asli ke publik.
6. **Pastikan propagasi sinyal shutdown (graceful shutdown):** Entrypoint `nginxinc/nginx-unprivileged` menjalankan Nginx di foreground dengan `exec` sehingga sinyal `SIGTERM` dari orkestrator diterima langsung untuk menguras koneksi aktif sebelum container dihentikan. Hindari membungkus command start dengan sub-shell yang menelan sinyal.
7. **Promosi berdasarkan image digest, bukan rebuild cabang:** Gunakan satu artefak image yang di-build dari branch rilis/commit tertentu. Promosi dari `staging` ke `production` hanya memperbarui tag/manifest Kubernetes ke digest `sha256` yang sama dan mengubah blok environment `ANTRERAPI_*`.
8. **Terapkan `Vary` dan pemisahan CDN bila memakai multi-domain tenant:** Bila CDN atau reverse proxy menaruh cache di depan `/env.js` milik banyak subdomain (`*.antrerapi.test`), pastikan `/env.js` tetap `no-store` (atau sertakan aturan [Vary header](../../../05-lampiran/glosarium.md#vary-header) yang akurat apabila respons berbeda berdasarkan `Host`).

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan `import.meta.env.VITE_*` untuk URL API memaksa tim me-rebuild image Docker berbeda untuk staging dan production, sehingga artefak yang sudah lolos QA tidak identik dengan yang di-deploy.

Berikut empat anti-pattern yang paling sering memicu insiden keamanan atau downtime saat meng-containerize aplikasi React:

### 1. Single-stage image berbasis Node.js sebagai `root`

Menjalankan aplikasi statis di dalam image builder membawa ratusan megabita tool pengembangan ke server production.

```dockerfile
# SALAH: image >1 GB, membawa source code, devDependencies, dan berjalan sebagai root
FROM node:26
WORKDIR /app
COPY . .
RUN corepack enable && pnpm install
RUN pnpm run build
EXPOSE 80
CMD ["npx", "vite", "preview", "--host", "0.0.0.0", "--port", "80"]
```

**Akibatnya:** `vite preview` bukan server HTTP production (minim hardening keamanan, tanpa kontrol header granular), image membengkak drastis, waktu scale-up lambat, dan proses berjalan sebagai `root` di port privileged `80`.

```dockerfile
# BENAR: multi-stage, artefak statis saja, runner nginx-unprivileged UID 101 di port 8080
FROM node:26-alpine AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.15.0 --activate
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS builder
COPY . .
RUN pnpm run typecheck && pnpm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runner
COPY --from=builder --chown=101:101 /app/dist /usr/share/nginx/html
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/40-generate-env.sh /docker-entrypoint.d/40-generate-env.sh
USER 101
EXPOSE 8080
```

### 2. Meng-cache `/env.js` atau memakai `try_files ... /index.html` di `/assets/`

Dua kekeliruan kecil pada Nginx ini sering memicu error misterius pasca-deployment.

```nginx
# SALAH: seluruh lokasi memakai fallback index.html dan cache 1 tahun
server {
    listen 8080;
    location / {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri $uri/ /index.html;
    }
}
```

**Akibatnya:** Browser menyimpan `index.html` dan `/env.js` selama satu tahun penuh! Pengguna lama tidak pernah melihat rilis baru atau perubahan URL API pasca-migrasi domain. Selain itu, permintaan ke file JS lama yang hilang dibalas `200 OK` berisi HTML `index.html` yang memicu `SyntaxError: Unexpected token '<'`.

```nginx
# BENAR: pisahkan /env.js (no-store), /index.html (no-cache), /assets/ (immutable, =404)
location = /env.js {
    add_header Cache-Control "no-store, no-cache, must-revalidate, max-age=0" always;
    try_files $uri =404;
}

location = /index.html {
    add_header Cache-Control "no-cache, must-revalidate" always;
}

location /assets/ {
    add_header Cache-Control "public, max-age=31536000, immutable" always;
    try_files $uri =404;
}
```

*(Jangan lupa menyertakan kembali seluruh security header di setiap blok `location` di atas.)*

### 3. Menyisipkan secret atau interpolasi string mentah ke `/env.js`

Menganggap seluruh variabel container aman ditulis ke browser adalah kebocoran keamanan langsung.

```js
// SALAH: membocorkan secret ke publik & rentan injeksi tanda kutip
function unsafeEnvScript(env) {
  return `window.__ENV__ = { apiUrl: '${env.ANTRERAPI_API_BASE_URL}', dbPass: '${env.ANTRERAPI_DB_PASSWORD}' };`;
}
```

**Akibatnya:** Siapa pun dapat mengunduh `/env.js` dan mencuri password database. Jika `apiUrl` mengandung tanda kutip tunggal `'`, script juga langsung pecah (`SyntaxError`) atau mengeksekusi kode arbitrary di browser pengguna.

```js
// BENAR: allowlist prefix publik, tolak pola secret, dan serialisasi dengan JSON.stringify
const FORBIDDEN_SECRET_PATTERN = /(SECRET|PRIVATE_KEY|PASSWORD|ACCESS_TOKEN|API_KEY)/i;

function safeEnvScript(env) {
  for (const key of Object.keys(env)) {
    if (key.startsWith('ANTRERAPI_') && FORBIDDEN_SECRET_PATTERN.test(key)) {
      throw new Error(`Variabel sensitif '${key}' dilarang masuk ke runtime browser env.js.`);
    }
  }
  const payload = {
    appEnv: env.ANTRERAPI_APP_ENV,
    apiBaseUrl: env.ANTRERAPI_API_BASE_URL,
  };
  return `window.__ENV__ = Object.freeze(${JSON.stringify(payload)});\n`;
}
```

### 4. Mengakses `window.__ENV__.apiBaseUrl` tanpa validasi runtime

Banyak aplikasi langsung mengasumsikan properti global selalu ada dan terformat benar.

```ts
// SALAH: bila /env.js gagal dimuat atau typo URL HTTP, bug baru meledak jauh di dalam fetch()
const client = createApiClient({
  baseUrl: (window as { __ENV__: { apiBaseUrl: string } }).__ENV__.apiBaseUrl,
});
```

**Akibatnya:** Aplikasi langsung mengalami blank screen (`TypeError: Cannot read properties of undefined`) tanpa pesan pemulihan yang ramah, atau lebih berbahaya lagi diam-diam mengirim data booking pelanggan melalui koneksi `http://` polos tanpa TLS.

```ts
// BENAR: gunakan parser fail-fast yang memvalidasi skema, HTTPS, dan menampilkan alert terukur
const envResult = getRuntimeEnv();
if (!envResult.ok) {
  renderConfigurationError(envResult.error);
} else {
  const client = createApiClient({ baseUrl: envResult.env.apiBaseUrl });
}
```

---

## Di dunia nyata

Bayangkan tim platform dan frontend **PT Antre Rapi Nusantara** (fiktif) mengoperasikan **AntreRapi Console** bagi ratusan cabang salon, barbershop, dan klinik kecantikan di Jakarta, Bandung, dan Surabaya (`*.antrerapi.test`). Setiap cabang membuka konsol sejak pagi untuk mengelola jadwal staf, slot layanan, dan check-in antrean dengan nilai transaksi layanan yang dihitung rapi dalam integer rupiah (misalnya paket perawatan Rp175.000 diformat memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`).

Suatu Jumat malam, tim merilis versi `2026.12.0` untuk mendukung migrasi endpoint API ke cluster regional baru `https://prod-api.antrerapi.test`. Pada arsitektur lama yang masih memakai build-time `VITE_API_URL`, proses tersebut membutuhkan dua pipeline build terpisah: satu untuk `staging` (yang berjalan sore hari dan lulus uji QA penuh), lalu satu build ulang untuk `production`. Pada malam rilis, karena terjadi lonjakan trafik dan satu kesalahan variabel di CI, container production terpaksa di-build ulang selama 14 menit sebelum akhirnya diketahui salah satu endpoint mengarah ke URL yang salah—membuat meja resepsionis tidak dapat melakukan check-in selama hampir setengah jam. Jika satu cabang kehilangan rata-rata estimasi transaksi 250.000 rupiah per slot yang terlewat akibat sistem down, gangguan singkat lintas puluhan cabang saja cepat menumpuk menjadi kerugian operasional nyata.

Setelah beralih ke pola Modul 22, alur rilis berubah drastis:

1. **Satu kali build di CI:** Pipeline membangun satu image multi-stage (`nginxinc/nginx-unprivileged` non-root port `8080`) bertanda digest immutable (`sha256:...`), lalu menguji image tersebut langsung di cluster `staging.antrerapi.test` dengan `ANTRERAPI_APP_ENV=staging` dan `ANTRERAPI_API_BASE_URL=https://staging-api.antrerapi.test`.
2. **Promosi tanpa kompilasi ulang:** Setelah QA menandatangani rilis, tim DevOps cukup mengubah nilai ConfigMap di cluster production ke `https://prod-api.antrerapi.test`, mengganti `ANTRERAPI_TENANT_MODE` ke `path` untuk tenant korporat yang memakai reverse proxy khusus, lalu mengarahkan Deployment ke **digest image yang persis sama**.
3. **Verifikasi otomatis & rollback detik:** Probe readiness Kubernetes menembak `/healthz` di port `8080`. Karena `/env.js` memakai `Cache-Control: no-store`, browser resepsionis yang me-refresh halaman langsung menerima endpoint terbaru tanpa perlu meminta mereka menghapus cache manual. Jika kelak endpoint regional baru mengalami gangguan, tim cukup mengembalikan ConfigMap ke URL lama dan melakukan rolling restart dalam hitungan detik—tanpa menyentuh pipeline build JavaScript sama sekali.

Skenario inilah alasan tim frontend senior tidak pernah memandang `Dockerfile` dan `nginx/default.conf` sebagai "urusan DevOps semata". Kontrak antara bundler, header HTTP, dan validator runtime adalah bagian integral dari keandalan produk.

---

## Latihan

Kerjakan empat latihan berikut secara berurutan di workspace Anda. Setiap latihan memiliki implementasi referensi beserta unit test Vitest yang dapat dijalankan mandiri di dalam subfolder `./solusi/`.

1. **[Dasar] Audit Multi-Stage Dockerfile & Nginx Non-Root** — Tulis fungsi `auditContainerSpec(dockerfile, nginxConf)` yang mengembalikan laporan `{ passed, issues }` untuk memverifikasi enam syarat wajib container produksi AntreRapi: pola multi-stage dengan `builder` dan `nginx-unprivileged`, user non-root (`101` atau `nginx`), directive `HEALTHCHECK`, `listen 8080;`, SPA fallback `try_files $uri $uri/ /index.html;`, serta `Cache-Control: no-store` khusus pada `/env.js`. Bandingkan dengan [solusi/latihan-1/](solusi/latihan-1/README.md).
   - *Kriteria selesai:* `pnpm test` pada proyek latihan lulus untuk spesifikasi multi-stage aman dan melaporkan sedikitnya 4 temuan ketika diuji dengan `FROM nginx:alpine` dan `listen 80;`.

2. **[Menengah] Validator Runtime Env Fail-Fast** — Implementasikan fungsi `validateRuntimeEnv(input: unknown)` yang memvalidasi objek konfigurasi dari luar, menolak tipe non-objek atau array, memastikan `appEnv` termasuk `'development' | 'staging' | 'production'`, menolak protokol HTTP di luar `localhost` / `127.0.0.1`, menormalkan trailing slash pada `apiBaseUrl`, memeriksa `tenantMode`, lalu membekukan objek hasil dengan `Object.freeze`. Bandingkan dengan [solusi/latihan-2/](solusi/latihan-2/README.md).
   - *Kriteria selesai:* Unit test memverifikasi trailing slash dihapus, `Object.isFrozen(env)` bernilai `true`, dan URL `http://api.antrerapi.test` melempar error yang menyebut `HTTPS`.

3. **[Menengah] Generator `env.js` Anti-Injeksi & Anti-Secret** — Buat fungsi `generateSafeEnvJs(envMap)` yang hanya memproses environment variable berawalan `ANTRERAPI_`, mengubah nama kunci menjadi `camelCase`, langsung melempar error bila kunci mengandung pola sensitif (`SECRET`, `TOKEN`, `PASSWORD`, `PRIVATE_KEY`, `API_KEY`), serta membungkus hasil serialisasi dengan `Object.freeze(JSON.stringify(...))`. Bandingkan dengan [solusi/latihan-3/](solusi/latihan-3/README.md).
   - *Kriteria selesai:* Variabel di luar prefix `ANTRERAPI_` diabaikan, nilai berisi tanda kutip tunggal ter-serialisasi aman ke dalam JSON valid, dan `ANTRERAPI_DB_PASSWORD` memicu exception.

4. **[Tantangan] Adapter Migrasi `VITE_*` ke Runtime `env.js`** — Rancang helper transisi `resolveApiBaseUrl(runtimeEnv, legacyViteApiUrl)` yang selalu memprioritaskan `window.__ENV__.apiBaseUrl` (`source: 'runtime-env'`) di atas fallback legacy `import.meta.env.VITE_API_URL` (`source: 'build-fallback'`), menormalkan whitespace serta trailing slash, dan melempar error tegas apabila keduanya kosong. Bandingkan dengan [solusi/latihan-4/](solusi/latihan-4/README.md).
   - *Kriteria selesai:* Pengujian membuktikan nilai `runtime-env` selalu menimpa nilai build-time yang usang serta fallback legacy tetap bekerja ketika `runtimeEnv` bernilai `undefined`.

---

## Ringkasan

- Multi-stage `Dockerfile` (`deps` → `builder` → `runner`) memangkas ukuran image produksi dari lebih dari 1 GB menjadi sebatas aset statis `dist/` (±224 KB) di atas `nginxinc/nginx-unprivileged` tanpa membawa source code maupun `devDependencies`.
- Prinsip least privilege mewajibkan container runner berjalan sebagai non-root (`USER 101`) pada port unprivileged `8080`, disertai `.dockerignore` ketat serta `HEALTHCHECK` yang menembak `http://127.0.0.1:8080/healthz`.
- Pola Build Once, Deploy Anywhere memisahkan build artefak dari konfigurasi environment dengan menulis `window.__ENV__ = Object.freeze({...})` ke `/env.js` saat container startup melalui `/docker-entrypoint.d/40-generate-env.sh`.
- Strategi `Cache-Control` Nginx wajib dipisah tiga lapis: `/env.js` memakai `no-store`, `/index.html` memakai `no-cache, must-revalidate`, dan `/assets/` ber-hash memakai `public, max-age=31536000, immutable` dengan `try_files $uri =404`.
- Karena `add_header` di dalam blok `location` menimpa pewarisan dari `server`, seluruh security header (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `CSP`) wajib dipasang kembali di setiap blok `location`.
- Berkas `/env.js` bersifat publik 100%; jangan pernah menaruh secret, password, atau API key privat di dalamnya, dan selalu lakukan serialisasi aman serta validasi URL HTTPS secara fail-fast di browser.
- Untuk codebase legacy yang terikat `VITE_*` atau `REACT_APP_*`, gunakan fungsi adapter transisi agar migrasi ke runtime config berlangsung bertahap tanpa menghentikan rilis fitur.

---

## Referensi resmi

- [Docker Docs — Multi-stage builds](https://docs.docker.com/build/building/multi-stage/)
- [Docker Docs — Building best practices](https://docs.docker.com/build/building/best-practices/)
- [NGINX Unprivileged Official Docker Image](https://hub.docker.com/r/nginxinc/nginx-unprivileged)
- [The Twelve-Factor App — III. Config](https://12factor.net/config)
- [Vite Docs — Env Variables and Modes](https://vite.dev/guide/env-and-mode)
- [NGINX Docs — ngx_http_headers_module (`add_header`)](https://nginx.org/en/docs/http/ngx_http_headers_module.html)
- [MDN Web Docs — Cache-Control header](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)
- [MDN Web Docs — Content Security Policy (CSP)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy)

---

## Checkpoint capstone

- [x] Image multi-stage Dockerfile non-root (`USER 101`, port `8080`) dan konfigurasi Nginx SPA fallback ditambahkan ke [Capstone AntreRapi](../../capstone-saas-booking-console/README.md).
- [x] Runtime configuration `window.__ENV__` via `/env.js` dan validator URL HTTPS aktif di Milestone M4.
- [ ] Audit deployment `staging` → `production` berbasis satu digest image immutable dengan `readOnlyRootFilesystem` di cluster target siap dijalankan saat integrasi CI/CD (Modul 23).

---

← [Modul 21 · Micro-Frontends & Migrasi Legacy Strangler Fig](../../bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) · [Modul 23 · CI/CD, Supply Chain Security & Feature Flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) →
