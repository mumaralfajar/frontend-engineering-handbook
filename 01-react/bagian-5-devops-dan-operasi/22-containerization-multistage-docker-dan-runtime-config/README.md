# Modul 22 · Containerization, Multi-Stage Docker & Runtime Config

**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai build Vite, dasar HTTP header, serta konsep arsitektur produksi React dari Bagian I–IV.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Merancang multi-stage Dockerfile (`deps` -> `builder` -> `runner`) dengan image akhir `nginxinc/nginx-unprivileged` non-root di port `8080`.
2. Menerapkan prinsip Build Once, Deploy Anywhere menggunakan injeksi `window.__ENV__` via `/env.js` saat container startup tanpa me-rebuild bundle JavaScript.
3. Mengonfigurasi Nginx untuk SPA routing (`try_files`), header keamanan HTTP (`X-Content-Type-Options`, `X-Frame-Options`, `CSP`), `/healthz`, dan cache header yang memisahkan `/env.js` (`no-store`) dari `/assets/` (`immutable`).
4. Memvalidasi konfigurasi runtime di browser secara fail-fast dan menolak paparan variabel sensitif ke sisi client.

---

## 1. Mengapa Multi-Stage Docker & Non-Root?

Mengemas aplikasi frontend dengan satu stage `node:26` membuat image container membengkak (sering di atas 1 GB) karena membawa `node_modules`, compiler TypeScript, dan source code mentah ke server produksi. Dengan multi-stage build, hanya artefak statis `dist/` hasil `vite build` yang disalin ke stage `runner` berbasis Nginx minimal.

```mermaid
flowchart LR
    A["Stage 1: deps (node:26-alpine + pnpm)"] --> B["Stage 2: builder (typecheck + vite build)"]
    B -->|"COPY dist/"| C["Stage 3: runner (nginx-unprivileged, UID 101, port 8080)"]
    D["Container ENV (ANTRERAPI_*)"] -->|"40-generate-env.sh"| E["/usr/share/nginx/html/env.js"]
    C --> E
```

Dua aturan wajib untuk container produksi AntreRapi:

- **Non-root runner (`USER 101`):** Image `nginxinc/nginx-unprivileged:1.27-alpine` berjalan sebagai user `101` dan tidak mengikat port di bawah `1024`, sehingga memakai `listen 8080;`.
- **`.dockerignore` ketat:** Kecualikan `node_modules`, `dist`, `.vite`, `coverage`, dan `.git` agar build context Docker tetap cepat dan tidak membocorkan berkas lokal.

Lihat implementasi lengkap di [kode/Dockerfile](kode/Dockerfile) dan [kode/.dockerignore](kode/.dockerignore).

---

## 2. Runtime Config (`window.__ENV__`) vs Build-Time `VITE_*`

Di Vite, `import.meta.env.VITE_*` diganti menjadi string literal saat `vite build` berjalan. Akibatnya, satu image Docker yang diuji di staging tidak bisa langsung dipromosikan ke production tanpa me-rebuild ulang.

Pola [Runtime Config](../../../05-lampiran/glosarium.md#runtime-config) memisahkan build artefak dari konfigurasi environment:

1. `index.html` memuat `<script src="/env.js"></script>` secara sinkron sebelum bundle modul utama (`src/main.tsx`).
2. Saat container menyala, `/docker-entrypoint.d/40-generate-env.sh` membaca environment variable container (`ANTRERAPI_APP_ENV`, `ANTRERAPI_API_BASE_URL`, `ANTRERAPI_TENANT_MODE`, `ANTRERAPI_RELEASE_VERSION`) lalu menulis `window.__ENV__ = Object.freeze({...})`.
3. Di React, `parseRuntimeEnv` pada [kode/src/config/runtime-env.ts](kode/src/config/runtime-env.ts) memvalidasi skema URL (wajib HTTPS di luar `localhost`) dan enum sebelum aplikasi melakukan request API.

> [!CAUTION]
> Jangan pernah memasukkan secret, token privat, atau password database ke `/env.js` maupun `VITE_*`. Semua yang diunduh browser dapat dibaca oleh siapa pun melalui DevTools. Generator di [kode/scripts/generate-runtime-env.mjs](kode/scripts/generate-runtime-env.mjs) secara aktif menolak nama variabel yang mengandung `SECRET`, `PRIVATE_KEY`, `PASSWORD`, `ACCESS_TOKEN`, atau `API_KEY`.

---

## 3. Konfigurasi Nginx: SPA Fallback, Cache & Healthcheck

Konfigurasi pada [kode/nginx/default.conf](kode/nginx/default.conf) mengatur empat perilaku penting:

| Path | Kebijakan | Tujuan |
| :--- | :--- | :--- |
| `/healthz` | `return 200 "ok\n";` | Probe liveness/readiness untuk Docker `HEALTHCHECK` atau Kubernetes |
| `/env.js` | `Cache-Control: no-store, max-age=0` | Mencegah browser menyimpan konfigurasi environment lama saat container di-restart |
| `/index.html` | `Cache-Control: no-cache, must-revalidate` | Memastikan browser selalu mengecek referensi hash aset terbaru |
| `/assets/` | `Cache-Control: public, max-age=31536000, immutable` | Memanfaatkan cache agresif karena nama berkas sudah mengandung content hash |

Selain itu, blok `location /` memakai `try_files $uri $uri/ /index.html;` agar deep-link React Router seperti `/klinik-sehat/booking/123` tidak mengembalikan `404` saat halaman di-refresh.

> [!IMPORTANT]
> **Di production:** Di Nginx, mendeklarasikan `add_header Cache-Control ...` di dalam blok `location` menghentikan pewarisan `add_header` dari level `server`. Pastikan header keamanan (`X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`) ikut dipasang di blok `/index.html`, `/env.js`, dan `/assets/`.

> [!WARNING]
> **Jebakan:** Menggunakan `import.meta.env.VITE_*` untuk URL API memaksa tim me-rebuild image Docker berbeda untuk staging dan production, sehingga artefak yang sudah lolos QA tidak identik dengan yang di-deploy.

---

## 4. Jembatan Legacy: Migrasi dari Rebuild per Environment

Aplikasi legacy umumnya memakai single-stage Nginx sebagai `root` di port `80` dan menanamkan URL API via `VITE_API_URL` saat build. Langkah migrasi bertahap tanpa mematahkan kode lama:

1. Pertahankan fallback sementara melalui fungsi adapter seperti `resolveApiBaseUrl` yang membaca `window.__ENV__` terlebih dahulu sebelum jatuh ke `import.meta.env.VITE_API_URL`.
2. Pindahkan `Dockerfile` ke pola multi-stage non-root port `8080` sambil mempertahankan script entrypoint `40-generate-env.sh`.
3. Hapus seluruh variabel `VITE_*` yang bergantung pada environment setelah seluruh pemanggil bermigrasi ke `getRuntimeEnv()`.

---

## 5. Latihan Praktik

Kerjakan latihan berikut secara berurutan lalu bandingkan dengan solusi referensi:

1. **Audit Multi-Stage Dockerfile & Nginx Non-Root** — Tulis fungsi auditor yang memeriksa apakah Dockerfile memakai runner unprivileged non-root, `HEALTHCHECK`, port `8080`, SPA `try_files`, dan `no-store` pada `/env.js`.  
   *Kriteria selesai:* Semua cek validasi pass untuk spesifikasi aman dan gagal jika container berjalan sebagai `root`. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Validator Runtime Env Fail-Fast** — Implementasikan validator `window.__ENV__` yang menormalkan trailing slash URL, menolak HTTP di luar `localhost`, dan membekukan objek hasil.  
   *Kriteria selesai:* Unit test memverifikasi `Object.isFrozen` dan penolakan HTTP non-lokal. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Generator `env.js` Anti-Injeksi & Anti-Secret** — Buat generator `env.js` yang hanya menerima prefix `ANTRERAPI_` dan langsung melempar error bila ada variabel sensitif.  
   *Kriteria selesai:* Nilai dengan tanda kutip ter-escape aman lewat `JSON.stringify` dan variabel rahasia ditolak. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Adapter Migrasi `VITE_*` ke Runtime Config** — Buat helper transisi yang memprioritaskan `window.__ENV__` di atas nilai `VITE_*` legacy.  
   *Kriteria selesai:* Pengujian membuktikan `runtime-env` selalu menimpa nilai build-time yang usang. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Rangkuman

- Multi-stage build memangkas ukuran image produksi dan memisahkan dependency build dari runtime Nginx non-root (`USER 101`, port `8080`).
- Pola Build Once, Deploy Anywhere menyuntikkan konfigurasi environment ke `/env.js` saat startup container dengan header `Cache-Control: no-store`.
- Validator di browser memastikan kesalahan konfigurasi tertangkap jelas sejak boot tanpa pernah membocorkan rahasia server ke client.

---

## Checkpoint capstone

- [x] Image multi-stage Dockerfile non-root (`USER 101`, port `8080`) dan konfigurasi Nginx SPA fallback ditambahkan ke [Capstone AntreRapi](../../capstone-saas-booking-console/README.md).
- [x] Runtime configuration `window.__ENV__` via `/env.js` dan validator URL HTTPS aktif di Milestone M4.

---

## Referensi

- [Dockerfile Best Practices — Multi-Stage Builds](https://docs.docker.com/build/building/multi-stage/)
- [NGINX Unprivileged Docker Image](https://hub.docker.com/r/nginxinc/nginx-unprivileged)
- [Twelve-Factor App — Config](https://12factor.net/config)

---

← [Modul 21 · Micro-Frontends & Migrasi Legacy Strangler Fig](../../bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) · [Modul 23 · CI/CD, Supply Chain Security & Feature Flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) →
