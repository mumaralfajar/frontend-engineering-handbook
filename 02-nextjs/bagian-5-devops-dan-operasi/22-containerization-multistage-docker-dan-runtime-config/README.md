# Modul 22 · Containerization, Multi-Stage Docker & Runtime Config

**Track:** Next.js (TypeScript 7 · App Router) · **Bagian V:** DevOps & Operasi  
**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami konfigurasi `next.config.ts`, Route Handler, dan arsitektur monorepo pada Bagian I–IV.

> **Ringkasan singkat:** Membangun container image Next.js yang ramping dan aman dengan `output: "standalone"`, pemisahan konfigurasi runtime server versus variabel build-time `NEXT_PUBLIC_*`, serta dukungan cache handler eksternal untuk replika horizontal.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi `output: "standalone"` di `next.config.ts` dan menyusun multi-stage `Dockerfile` dengan pengguna non-root serta `.dockerignore` yang bersih.
2. Membedakan variabel environment yang disisipkan pada saat build (`NEXT_PUBLIC_*`) dengan konfigurasi runtime server yang dibaca saat kontainer dijalankan (build once, deploy anywhere).
3. Merancang custom cache handler berbasis Redis (atau penyimpanan bersama) agar ISR dan [Cache Components](../../../05-lampiran/glosarium.md#cache-components) tetap konsisten di balik load balancer multi-replika.
4. Menghindari jebakan pembengkakan image dan kebocoran secret server ke layer Docker maupun bundel klien.

---

## Konsep

### 1. Mengapa `output: "standalone"` dan Multi-Stage Build?

Secara bawaan, `next build` menghasilkan `.next/` yang bergantung pada seluruh pohon `node_modules/`. Jika Anda menyalin seluruh `node_modules/` ke image produksi, ukuran kontainer mudah membengkak hingga ratusan megabyte atau lebih dari 1 GB dan membawa banyak devDependencies yang tidak diperlukan di runtime.

Dengan mengaktifkan `output: "standalone"` di `next.config.ts`, Next.js memanfaatkan `@vercel/nft` (Node File Tracing) untuk menelusuri berkas dan dependensi minimum yang benar-benar dibutuhkan saat runtime, lalu menuliskannya ke `.next/standalone/server.js`.

```mermaid
flowchart LR
    A["Stage 1: deps - pnpm install"] --> B["Stage 2: builder - next build standalone"]
    B --> C["Stage 3: runner - USER nextjs port 3000"]
    D["Runtime Env: DATABASE_URL & REDIS_URL"] --> C
    E["Public Assets & .next/static"] --> C
```

Pada stage terakhir (`runner`), kita hanya menyalin:
- `.next/standalone/` (berisi `server.js` dan subset `node_modules/` hasil tracing)
- `.next/static/` ke `.next/standalone/.next/static/`
- `public/` ke `.next/standalone/public/`

### 2. Runtime Config Server vs `NEXT_PUBLIC_*`

Kesalahan paling umum saat melakukan containerization aplikasi Next.js adalah menganggap semua variabel `process.env` dibaca saat kontainer menyala:

- **`NEXT_PUBLIC_*` dibekukan saat `next build`:** Next.js mengganti ekspresi `process.env.NEXT_PUBLIC_API_URL` secara statis ke dalam bundel JavaScript klien ketika `next build` berjalan. Mengubah nilai `NEXT_PUBLIC_*` lewat `docker run -e` tidak akan mengubah kode klien yang sudah terkompilasi.
- **Variabel server murni dibaca saat runtime:** Variabel tanpa awalan `NEXT_PUBLIC_` (seperti `DATABASE_URL`, `REDIS_URL`, atau `PAYMENT_SECRET_KEY`) dibaca saat runtime di Server Component, Route Handler, atau Server Function—selama rute tersebut tidak di-prerender secara statis saat build tanpa guard dinamis.

Untuk menerapkan prinsip **build once, deploy anywhere** (satu image untuk staging dan production):
1. Pisahkan pembacaan konfigurasi runtime di modul server terisolasi (misalnya `src/server/runtime-config.ts`).
2. Validasi variabel wajib dengan skema eksplisit dan fail fast saat aplikasi dijalankan di mode runtime (bukan saat `next build` dijalankan di CI tanpa secret produksi).
3. Jika ada konfigurasi publik yang harus berubah per lingkungan tanpa membangun ulang image, kirimkan dari Server Component ke klien melalui props atau endpoint runtime alih-alih membekukannya ke `NEXT_PUBLIC_*`.

### 3. Cache Handler untuk Replika Horizontal

Ketika aplikasi dijalankan dalam beberapa replika kontainer di balik load balancer, cache memori lokal di masing-masing pod tidak saling berbagi:

- Tanpa penyimpanan bersama, permintaan pertama yang memicu revalidasi di Pod A tidak memperbarui cache di Pod B.
- Dengan custom cache handler (seperti implementasi adapter Redis di `cacheHandler` pada `next.config.ts`), seluruh replika membaca dan menulis entry cache serta cache tag secara konsisten.

### Legacy Bridge Note

Tim yang bermigrasi dari setup `next start` klasik sering menyalin seluruh repositori dan `node_modules/` ke dalam satu stage `Dockerfile` yang berjalan sebagai `root`. Hasilnya: image lambat di-pull, permukaan serangan (attack surface) luas, dan rebuild berulang setiap kali URL staging berbeda dari production. Dengan memindahkan proyek ke multi-stage `output: "standalone"` dan pemisahan `runtime-config.ts`, ukuran image turun drastis sekaligus siap untuk autoscaling multi-replika.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/next.config.ts`](kode/next.config.ts) — mengaktifkan `output: 'standalone'`.
- [`kode/Dockerfile`](kode/Dockerfile) — definisi multi-stage `deps`, `builder`, dan `runner` dengan `USER nextjs` serta `HEALTHCHECK`.
- [`kode/src/server/runtime-config.ts`](kode/src/server/runtime-config.ts) — parser konfigurasi server fail-fast + detektor `NEXT_PUBLIC_*` sensitif.
- [`kode/src/server/redis-cache-handler.ts`](kode/src/server/redis-cache-handler.ts) — simulasi `ReplicaCacheHandler` untuk invalidasi tag lintas pod.

```powershell
cd 02-nextjs/bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/kode
.\uji.ps1
```

Hasil yang diharapkan: seluruh 7 pemeriksaan lulus (`next build`, `tsc --noEmit`, `vitest run` 4/4 test, serta `solusi/latihan-1..4`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jalankan proses Node.js menggunakan akun non-root (`USER nextjs`), tetapkan `NODE_ENV=production` serta `HOSTNAME=0.0.0.0`, dan sediakan endpoint `/api/health` untuk liveness/readiness probe orkestrator seperti Kubernetes atau ECS.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Jangan pernah meletakkan kunci rahasia di `ARG` atau `ENV` di dalam `Dockerfile` pada stage `builder` maupun `runner`, dan jangan menamai variabel rahasia dengan awalan `NEXT_PUBLIC_`. Nilai di `Dockerfile` terekam permanen di riwayat layer image (`docker history`).

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Audit `.dockerignore` & Multi-Stage `Dockerfile` (`solusi/latihan-1/`):**
   Buat fungsi pemvalidasi isi `Dockerfile` dan `.dockerignore` yang memastikan penggunaan `output: "standalone"`, pemisahan stage `builder`/`runner`, serta eksekusi non-root.
2. **Latihan 2 — Parser Runtime Config Fail-Fast (`solusi/latihan-2/`):**
   Implementasikan `parseRuntimeConfig(env)` yang memvalidasi variabel server wajib, menolak nilai kosong atau bertipe tidak valid, dan mengembalikan objek konfigurasi beku (immutable) tanpa membocorkan secret dalam pesan eror.
3. **Latihan 3 — Detektor Kebocoran Build-Time (`solusi/latihan-3/`):**
   Tulis utilitas yang mendeteksi pemakaian kunci sensitif (seperti `SECRET`, `TOKEN`, `KEY`, `PASSWORD`) dengan awalan `NEXT_PUBLIC_` agar gagal lebih awal sebelum proses build.
4. **Latihan 4 — Adapter Cache Handler Multi-Replika (`solusi/latihan-4/`):**
   Bangun implementasi in-memory/Redis-compatible `SharedCacheHandler` lengkap dengan `get`, `set`, dan `revalidateTag` yang memperbarui entry lintas replika.

---

## Ringkasan

- `output: "standalone"` memangkas ukuran container image produksi secara signifikan melalui Node File Tracing.
- `NEXT_PUBLIC_*` dibekukan saat `next build`, sedangkan konfigurasi server dibaca saat kontainer menyala (`runtime-config.ts`).
- Cache handler eksternal menyinkronkan invalidasi cache antar-replika di balik load balancer.

---

## Referensi resmi

- [Next.js Docs: Output File Tracing (`standalone`)](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)
- [Next.js Docs: Self-Hosting & Docker](https://nextjs.org/docs/app/getting-started/deploying)

---

## Checkpoint capstone

- [x] Multi-stage `Dockerfile` menghasilkan image `output: "standalone"` non-root dengan konfigurasi environment runtime server terpisah dari build-time pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).

---

**Navigasi:** [← Bagian V: DevOps & Operasi](../README.md) · [Modul 23: CI/CD, Supply Chain Security & Feature Flags →](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Silabus](../../../SILABUS.md)
