# Modul 22 · Containerization, Multi-Stage Docker & Runtime Config

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian V:** DevOps & operasi · **Level:** Lanjut · **Estimasi:** ±4 jam  
> **Prasyarat:** Memahami konfigurasi `next.config.ts`, Route Handler, dan arsitektur monorepo pada Bagian I–IV.

Modul ini memandu Anda merancang container Next.js 16 yang ramping, aman, dan siap di-scale horizontal dengan `output: 'standalone'`, multi-stage `Dockerfile` non-root, serta pemisahan tegas antara variabel build-time `NEXT_PUBLIC_*` dan konfigurasi runtime server. Anda juga mempraktikkan sinkronisasi [Cache Components](../../../05-lampiran/glosarium.md#cache-components) lintas replika di balik load balancer.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi `output: 'standalone'` di `next.config.ts` serta menyusun multi-stage `Dockerfile` non-root dan `.dockerignore` yang bersih untuk memangkas ukuran image produksi.
2. Membedakan siklus hidup variabel environment build-time (`NEXT_PUBLIC_*`) dari [Runtime Config](../../../05-lampiran/glosarium.md#runtime-config) server guna menerapkan prinsip build once, deploy anywhere antar-lingkungan.
3. Merancang modul parser konfigurasi server yang fail-fast, immutable (`Object.freeze`), serta bebas kebocoran secret ke log error maupun bundel JavaScript klien.
4. Membuat detektor otomatis untuk mencegah variabel sensitif berawalan `NEXT_PUBLIC_*` lolos ke tahap build CI maupun layer image Docker.
5. Merancang adapter custom cache handler berbasis shared store agar invalidasi tag [ISR](../../../05-lampiran/glosarium.md#isr) dan Cache Components tetap sinkron di arsitektur multi-replika.
6. Menguji kelayakan konfigurasi container, endpoint `/api/health`, validasi runtime config, dan simulasi cache lintas pod menggunakan Vitest 5 serta `uji.ps1`.

---

## Konsep

### Masalah yang diselesaikan

Aplikasi Next.js App Router memiliki arsitektur hybrid yang memadukan bundel JavaScript browser, aset statis ter-hash, serta server Node.js jangka panjang untuk [Server Component](../../../05-lampiran/glosarium.md#server-component), [Route Handler](../../../05-lampiran/glosarium.md#route-handler), dan Server Actions. Ketika tim memindahkan aplikasi ini dari laptop developer ke cluster produksi seperti Kubernetes, ECS, atau Cloud Run, tiga kelas masalah operasional hampir selalu muncul bersamaan.

Pertama, masalah ukuran dan keamanan image. Menyalin seluruh repositori dan `node_modules/` hasil instalasi development menghasilkan container image ratusan megabyte hingga lebih dari 1 GB. Semakin besar image, semakin lambat `docker pull` saat autoscaling merespons lonjakan trafik flash-sale. Lebih berbahaya lagi, image tersebut membawa perkakas build, type definition, script pengujian, bahkan file `.env` lokal sementara proses Node.js berjalan sebagai `root`. Jika terjadi celah Remote Code Execution pada dependensi, penyerang langsung memperoleh hak penuh di container.

Kedua, ketidakcocokan siklus hidup konfigurasi. Banyak developer mengira semua pembacaan `process.env` selalu terjadi saat container menyala. Kenyataannya, Next.js mengganti ekspresi `process.env.NEXT_PUBLIC_*` secara statis ke dalam bundel klien ketika `next build` dijalankan. Image yang di-build untuk `staging.nusamarket.test` tidak bisa langsung dipromosikan ke `nusamarket.test` dengan sekadar mengganti flag `-e` saat `docker run`. Tim akhirnya mem-build ulang per lingkungan, merusak jaminan bahwa artefak QA identik dengan artefak produksi.

Ketiga, inkonsistensi cache pada replika horizontal. Secara bawaan, Next.js menyimpan cache halaman, fetch, dan tag di disk atau memori lokal tiap instance. Begitu Anda menjalankan beberapa replika pod di balik load balancer, revalidasi di Pod A tidak diketahui Pod B maupun Pod C. Pelanggan bisa melihat harga lama lalu harga baru ketika load balancer memindahkan koneksi.

Modul ini menyelesaikan ketiga masalah tersebut sebagai satu kesatuan arsitektur deployment: artefak `standalone` yang minimal dan tidak dijalankan sebagai `root`, pemisahan batas konfigurasi build-time versus runtime server, serta kontrak shared cache handler yang menyiapkan aplikasi untuk penskalaan horizontal.

### Anatomi `output: 'standalone'` dan Node File Tracing

Pada konfigurasi default, `next build` mengompilasi kode ke dalam folder `.next/`, tetapi server hasil kompilasi tetap bergantung pada seluruh pohon `node_modules/` di root proyek. Ketika menjalankan `next start`, Next.js berasumsi semua dependensi produksi tersedia di `node_modules/`. Model ini membuat batas artefak runtime menjadi kabur, apalagi di dalam [monorepo](../../../05-lampiran/glosarium.md#monorepo) pnpm atau Turborepo yang memanfaatkan symlink ketat.

Dengan mengaktifkan `output: 'standalone'` di `next.config.ts`, Next.js menjalankan `@vercel/nft` (Node File Tracing) pada akhir tahap build. Alat ini melakukan analisis graf impor statis dari seluruh entry point server—layout, page, Route Handler, dan konfigurasi runtime—untuk menentukan berkas JavaScript, JSON, serta paket dependensi mana yang benar-benar diperlukan saat aplikasi berjalan. Hasilnya dikemas ke dalam direktori `.next/standalone/` lengkap dengan file `server.js` minimal yang bisa dijalankan langsung lewat `node server.js` tanpa meng-install CLI `next` maupun seluruh `node_modules/`.

```text
.next/
├── standalone/
│   ├── node_modules/        # Subset minimal hasil Node File Tracing
│   ├── package.json         # Manifest runtime
│   └── server.js            # Entry point HTTP server produksi
└── static/                  # Chunk JS/CSS klien ter-hash (harus di-copy manual!)
public/                      # Aset publik statis seperti robots.txt dan gambar
```

Perlu dipahami bahwa `@vercel/nft` sengaja **tidak** menyalin `.next/static/` dan `public/` ke dalam `.next/standalone/`. Keputusan desain ini muncul karena pada arsitektur berskala besar, aset statis umumnya ideal disajikan langsung dari CDN atau object storage terpisah agar beban I/O tidak membebani proses Node.js. Namun, ketika Anda melakukan self-hosting container tunggal atau Kubernetes tanpa unggahan CDN terpisah, Anda wajib menyalin folder `public/` ke `./public` dan `.next/static/` ke `./.next/static/` di stage akhir `runner`. Bila satu saja terlewat, HTML tetap ter-render oleh `server.js`, tetapi seluruh file JavaScript interaktif, CSS, dan `robots.txt` akan mengembalikan status `404 Not Found`.

### Arsitektur multi-stage `Dockerfile` dan optimasi layer caching

Multi-stage build memungkinkan kita menggunakan satu `Dockerfile` untuk memisahkan lingkungan yang berat (perkakas install paket dan kompilator TypeScript/Turbopack) dari lingkungan eksekusi akhir yang super ramping. Setiap instruksi `FROM ... AS <nama>` membuka tahap independen, dan hanya berkas yang secara eksplisit di-copy dengan `COPY --from=<nama>` yang ikut terbawa ke image final.

```mermaid
flowchart LR
    subgraph BuildPipeline["Tahap Build (Tidak Masuk Image Akhir)"]
        A["base (node:26-alpine + corepack)"] --> B["deps (package.json + pnpm-lock.yaml)"]
        B --> C["builder (next build output standalone)"]
    end
    C -->|"public/"| D["runner (node:26-alpine, USER nextjs)"]
    C -->|".next/standalone/"| D
    C -->|".next/static/"| D
    E["Runtime Env (DATABASE_URL, REDIS_URL)"] --> D
    D --> F["HTTP :3000 (/api/health & SSR)"]
```

Urutan instruksi di dalam stage `base`, `deps`, `builder`, dan `runner` dirancang berdasarkan frekuensi perubahan berkas agar cache layer Docker bekerja maksimal:

1. **Stage `base`**: menyiapkan base image `node:26-alpine`, menetapkan `WORKDIR /app`, menyiapkan `PNPM_HOME`, dan mengaktifkan `corepack`. Layer ini hampir tidak pernah berubah antar-commit, sehingga di-cache penuh oleh CI maupun mesin lokal.
2. **Stage `deps`**: hanya menyalin `package.json` dan `pnpm-lock.yaml`, lalu menjalankan `pnpm install --frozen-lockfile`. Selama daftar dependensi tidak berubah, perubahan pada `src/` atau `public/` tidak membatalkan cache layer instalasi dependensi. Flag `--frozen-lockfile` menjamin build CI gagal segera apabila lockfile tidak sinkron dengan manifest.
3. **Stage `builder`**: menyalin `node_modules` dari stage `deps`, menyalin seluruh source code yang lolos saringan `.dockerignore`, mematikan telemetri dengan `ENV NEXT_TELEMETRY_DISABLED=1`, lalu menjalankan `pnpm build`.
4. **Stage `runner`**: dimulai ulang dari `node:26-alpine` yang bersih (tanpa `pnpm`, tanpa `corepack`, tanpa source code asli, tanpa `devDependencies`). Stage ini hanya menetapkan variabel runtime dasar (`NODE_ENV=production`, `PORT=3000`, `HOSTNAME=0.0.0.0`), membuat akun sistem non-root (`nodejs` GID 1001 dan `nextjs` UID 1001), menyalin artefak minimal hasil build, berpindah ke `USER nextjs`, mendeklarasikan `HEALTHCHECK`, lalu menjalankan `CMD ["node", "server.js"]`.

Kenapa `HOSTNAME=0.0.0.0` sangat krusial? Di lingkungan container, server bawaan `.next/standalone/server.js` menggunakan variabel lingkungan `HOSTNAME` untuk memilih network interface tempat ia mendengarkan koneksi masuk. Pada beberapa runtime Docker atau Kubernetes, daemon mengisi `HOSTNAME` dengan nama pod atau loopback sehingga proses hanya bisa dijangkau dari dalam container itu sendiri (`127.0.0.1`), bukan dari reverse proxy atau load balancer di luar container. Menetapkan `ENV HOSTNAME=0.0.0.0` memastikan server menerima trafik dari semua interface jaringan virtual container.

Di sisi lain, `CMD ["node", "server.js"]` sengaja memakai exec form (array JSON) dan bukan shell form (`CMD node server.js`). Pada shell form, Docker membungkus perintah di dalam `/bin/sh -c`, sehingga sinyal `SIGTERM` dari Kubernetes saat rolling update sering berhenti di shell dan tidak diteruskan ke proses Node.js. Akibatnya, koneksi checkout yang sedang aktif terputus paksa setelah grace period habis dengan exit code `137` (`SIGKILL`). Dengan exec form, proses `node` menerima sinyal langsung sehingga aplikasi memiliki kesempatan mengosongkan antrean request secara tertib (graceful shutdown).

Sementara itu, file `.dockerignore` berperan sebagai gerbang kebersihan sekaligus keamanan pertama. Sebelum Docker membangun satu layer pun, Docker CLI mengemas seluruh isi direktori konteks build dan mengirimkannya ke daemon. Tanpa `.dockerignore`, direktori `node_modules/` lokal Windows atau macOS (termasuk binary native yang tidak kompatibel dengan Linux Alpine), `.next/`, `.git/`, serta file sensitif `.env` dan `.env.local` akan ikut terkirim ke daemon build. Mengirimkan folder ratusan megabyte memperburuk kecepatan build dan berisiko membuat kredensial lokal tersalin ke dalam stage `builder` melalui instruksi `COPY . .`.

### Pemisahan build-time `NEXT_PUBLIC_*` versus runtime config server

Untuk memahami mengapa Next.js memperlakukan variabel environment dengan dua mekanisme berbeda, Anda perlu memisahkan siapa yang mengeksekusi kode: browser pelanggan atau server Node.js.

Browser tidak memiliki akses ke variabel lingkungan sistem operasi. Satu-satunya cara agar kode [Client Component](../../../05-lampiran/glosarium.md#client-component) mengetahui URL storefront atau nama situs adalah dengan menanamkan string tersebut langsung ke dalam bundel JavaScript saat build berlangsung. Karena itulah Next.js menerapkan konvensi eksplisit `NEXT_PUBLIC_*`: setiap referensi `process.env.NEXT_PUBLIC_FOO` di-inline secara statis menjadi literal string oleh Turbopack/bundler selama `next build`. Perubahan variabel `NEXT_PUBLIC_*` pada saat `docker run -e` tidak akan pernah mengubah bundel klien yang sudah terkompilasi.

Sebaliknya, variabel tanpa awalan `NEXT_PUBLIC_`—seperti `DATABASE_URL`, `REDIS_URL`, `INTERNAL_API_BASE_URL`, dan API key gateway pembayaran—hanya boleh dibaca di sisi server ([Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer), Server Component dinamis, Route Handler, atau Server Actions). Nilai variabel tersebut dibaca langsung dari `process.env` saat proses Node.js melayani request di container.

Namun, ada satu nuansa penting di Next.js App Router yang sering mengecoh tim senior sekalipun: **static prerendering saat `next build`**. Apabila sebuah halaman (seperti `src/app/page.tsx`) tidak menggunakan sinyal dinamis (`cookies()`, `headers()`, `connection()`, atau `export const dynamic = 'force-dynamic'`), Next.js akan me-render halaman tersebut satu kali ketika `next build` berjalan di CI. Jika halaman statis itu memanggil fungsi konfigurasi server di top-level modul atau langsung di dalam komponen saat build, ada dua akibat fatal:

- Build CI bisa gagal karena secret produksi seperti `DATABASE_URL` memang tidak ada di pipeline build.
- Jika CI menyediakan nilai dummy atau staging, nilai tersebut membeku ke HTML prerender dan terbawa sampai production.

Tabel berikut merangkum matriks keputusan penempatan konfigurasi agar batas antara build-time dan runtime tetap jernih:

| Jenis Konfigurasi | Contoh Variabel | Waktu Evaluasi | Boleh Mengandung Secret? | Cara Distribusi ke Klien |
|---|---|---|---|---|
| Publik build-time statis | `NEXT_PUBLIC_APP_NAME` | Saat `next build` | Tidak pernah | Di-inline otomatis ke JS klien |
| Publik dinamis lintas lingkungan | `STOREFRONT_ORIGIN`, ID analitik per env | Saat runtime server | Tidak pernah | Dikirim dari Server Component lewat props atau endpoint runtime (dengan `Cache-Control: no-store`) |
| Konfigurasi server sensitif | `DATABASE_URL`, `REDIS_URL`, `QRIS_SECRET_KEY` | Saat runtime server (lazy/boot) | Ya | Dilarang dikirim ke klien; diisolasi di `src/server/` |
| Metadata proses container | `NODE_ENV`, `PORT`, `HOSTNAME`, `APP_ENV` | Saat runtime container | Tidak | Hanya dibaca server Node.js & healthcheck |

Dengan prinsip **build once, deploy anywhere**, Anda hanya membangun satu image Docker immutable untuk satu commit Git (misalnya diberi tag commit SHA atau digest `sha256:...`). Image tersebut kemudian di-promote melewati `staging.nusamarket.test` menuju `nusamarket.test` hanya dengan menyuntikkan sekumpulan variabel runtime server berbeda dari Secret Manager atau Kubernetes Secret. Jika suatu saat tim perlu mempublikasikan nilai non-rahasia yang berubah per lingkungan (seperti URL webhook publik atau banner mode pemeliharaan), kirim nilai tersebut dari Server Component dinamis ke Client Component sebagai props, alih-alih menamainya `NEXT_PUBLIC_*`.

Desain modul pembaca konfigurasi server (`src/server/runtime-config.ts`) juga wajib mengikuti prinsip **fail-fast tanpa membocorkan nilai**:

- Validasi seluruh variabel wajib sekaligus tipe dan rentangnya (contohnya `PORT` harus bilangan bulat antara `1` sampai `65535`).
- Tolak keberadaan variabel sensitif yang tidak sengaja diberi awalan `NEXT_PUBLIC_` memakai deteksi pola (`SECRET`, `TOKEN`, `KEY`, `PASSWORD`, `PRIVATE`, `CREDENTIAL`).
- Kembalikan objek yang dibekukan dengan `Object.freeze(...)` agar modul lain tidak dapat memutasi URL database atau environment di tengah siklus hidup proses.
- Pastikan pesan error hanya menyebut **nama kunci** variabel yang bermasalah (misalnya `DATABASE_URL`), bukan nilai mentah dari variabel rahasia lain, supaya agregator log tidak menjadi titik kebocoran kredensial.

### Sinkronisasi cache lintas replika dengan custom cache handler

Setelah container ramping dan konfigurasi runtime rapi, tantangan berikutnya muncul ketika trafik meningkat dan orkestrator menjalankan beberapa replika container (`Pod A`, `Pod B`, `Pod C`) secara paralel.

```mermaid
sequenceDiagram
    participant Admin as Admin Portal
    participant LB as Load Balancer
    participant PodA as Replica Pod A
    participant PodB as Replica Pod B
    participant Store as Shared Cache Store (Redis)

    PodA->>Store: set("catalog:/produk", data, ["catalog", "home"])
    PodB->>Store: get("catalog:/produk")
    Store-->>PodB: Cache HIT (data)
    Admin->>LB: POST /api/revalidate (tag: "catalog")
    LB->>PodB: Forward request
    PodB->>Store: revalidateTag("catalog")
    Store-->>PodB: Deleted 1 entry
    PodA->>Store: get("catalog:/produk")
    Store-->>PodA: Cache MISS (baca data terbaru)
```

Pada diagram di atas, kedua pod berbagi satu penyimpanan eksternal (`SharedCacheStore`, misalnya Redis atau Valkey di production). Ketika `Pod A` menyimpan entri halaman katalog dengan tag `['catalog', 'home']`, `Pod B` langsung mendapatkan cache hit tanpa memukul layanan katalog internal. Sebaliknya, begitu admin memicu invalidasi tag `'catalog'` dan request tersebut kebetulan mendarat di `Pod B`, entri terkait langsung terhapus di shared store. Request berikutnya yang masuk ke `Pod A` otomatis mendeteksi cache miss lalu memuat harga dan stok terbaru.

Di kode lab modul ini (`kode/src/server/redis-cache-handler.ts`), kita memodelkan pola ini menggunakan interface `SharedCacheStore` dengan implementasi `InMemorySharedStore` dan `ReplicaCacheHandler` agar seluruh alur pengujian lintas pod dapat dijalankan deterministik lewat Vitest tanpa menuntut Anda menyalakan server Redis lokal. Di sistem produksi nyata, implementasi `SharedCacheStore` diganti klien Redis/Valkey yang dihubungkan melalui `cacheHandler` di `next.config.ts` (dan pada arsitektur Next.js 16 Cache Components yang menggunakan `"use cache"`, menggunakan `cacheHandlers` untuk strategi distribusi lintas pod).

Satu pertimbangan arsitektural penting untuk shared cache adalah **strategi kegagalan (degradation)** ketika Redis mengalami gangguan sesaat. Bila cache handler langsung melempar exception yang tidak tertangkap pada setiap `get()`, satu gangguan jaringan singkat di Redis bisa menjatuhkan seluruh storefront. Karena itu, adapter produksi umumnya menyertakan timeout agresif (misalnya 50–150 ms) dan fallback fail-open untuk pembacaan (memperlakukan kegagalan baca sebagai cache miss dan me-render ulang dari sumber kebenaran), sembari mencatat metrik cache error rate agar tim on-call segera mengetahuinya. Untuk operasi `revalidateTag()`, sistem sebaiknya memakai retry terbatas serta mekanisme indeks tag terpisah (Redis Set per tag) alih-alih melakukan pemindaian seluruh key (`KEYS *`) yang berpotensi memblokir single-threaded event loop Redis saat jutaan halaman produk terdaftar.

### Healthcheck, readiness, dan kontrak orkestrator

Orkestrator container membutuhkan sinyal kesehatan yang tegas untuk memutuskan apakah sebuah pod siap menerima trafik pelanggan dan apakah pod yang macet perlu di-restart. Di `kode/src/app/api/health/route.ts`, endpoint `/api/health` dirancang ringan dan mengembalikan header `Cache-Control: no-store`.

Header `no-store` di sini wajib hukumnya. Jika sebuah reverse proxy atau layer CDN secara tidak sengaja meng-cache respons `200 OK` dari `/api/health`, probe orkestrator akan menerima status palsu meskipun container di belakangnya sudah kehilangan konektivitas atau masuk kondisi tidak sehat.

Pada lingkungan produksi yang lebih kompleks, tim biasanya memisahkan dua jenis endpoint probe:

- **Liveness probe** (`/api/health` atau `/api/health/live`): memeriksa apakah event loop Node.js masih responsif dan proses belum deadlock. Endpoint ini tidak boleh memeriksa database eksternal—kalau database melambat sebentar dan liveness probe ikut gagal, Kubernetes akan me-restart seluruh pod frontend secara serentak dan memperparah badai trafik (restart loop).
- **Readiness probe** (`/api/health/ready`): memeriksa apakah pod sudah selesai inisialisasi runtime config dan mampu menjangkau dependensi kritis minimum. Jika readiness gagal, pod hanya dikeluarkan sementara dari rotasi load balancer tanpa dibunuh prosesnya, sehingga ia kembali melayani trafik otomatis begitu dependensi pulih.

### Legacy Bridge Note

Tim yang memigrasi aplikasi Next.js generasi lama—seperti repositori Pages Router (`pages/`) yang awalnya berjalan di VM dengan `pm2` dan `next start`, atau container monolitik single-stage yang menyalin seluruh repositori dengan `USER root`—biasanya menghadapi gesekan terbesar saat memindahkan aplikasi ke platform container modern. Jangan melakukan migrasi total dalam satu malam yang berisiko memutus layanan produksi.

Pendekatan jembatan yang aman berjalan bertahap:

1. **Tambahkan `.dockerignore` dan perbaiki `USER` terlebih dahulu** tanpa mengubah struktur folder `pages/` atau `app/`. Langkah ini langsung menutup kebocoran `.env` lokal dan mengurangi hak istimewa proses.
2. **Aktifkan `output: 'standalone'` dan beralih ke multi-stage `Dockerfile`.** Periksa paket native atau pembacaan file lokal (`fs.readFileSync`) pada kode lama; jika ada aset atau template email yang dimuat secara dinamis lewat string template, `@vercel/nft` mungkin tidak melacaknya sehingga Anda perlu mendaftarkannya di `outputFileTracingIncludes` pada `next.config.ts`.
3. **Audit seluruh pemanggilan `process.env`.** Kelompokkan mana yang benar-benar dibutuhkan browser (`NEXT_PUBLIC_*` non-rahasia) dan mana yang hanya berjalan di server (`getServerSideProps`, API Routes lama, Server Component, atau `src/server/dal/`). Pindahkan semua konfigurasi server ke modul terpusat `runtime-config.ts`.
4. **Ganti mekanisme cache disk lokal dengan shared cache handler** sebelum menaikkan jumlah replika di atas satu pod, terutama untuk halaman katalog atau artikel yang mengandalkan invalidasi tag on-demand.

---

## Praktik

Seluruh berkas praktik nyata berada di direktori `./kode/` pada modul ini. Pada bagian ini kita menelusuri satu per satu berkas inti proyek, lengkap dengan kode verbatim dan alasan desain di baliknya.

### Langkah 1 · Mengaktifkan `output: 'standalone'` di `next.config.ts`

Langkah pertama untuk menghasilkan image minimal adalah mengaktifkan mode tracing `standalone`. Berikut isi lengkap `kode/next.config.ts`:

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
};

export default nextConfig;
```

Saat `next build` berjalan dengan konfigurasi ini, Next.js 16.5.1 (Turbopack) menelusuri seluruh graf dependensi runtime dan membentuk `.next/standalone/server.js`. Perhatikan juga `kode/package.json` yang mem-pin versi dependensi agar build lokal dan CI konsisten:

```json
{
  "name": "nusamarket-m22-docker-runtime-config",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "next": "16.5.1",
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@types/node": "22.15.3",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "jsdom": "31.3.0",
    "typescript": "7.0.2",
    "vitest": "5.1.2"
  }
}
```

### Langkah 2 · Menyaring konteks build dengan `.dockerignore`

Sebelum Docker mengeksekusi stage mana pun, kita menyaring berkas yang tidak diperlukan dan berkas sensitif melalui `kode/.dockerignore`:

```dockerfile
# File: .dockerignore
node_modules
.next
.turbo
.git
.gitignore
.env
.env.*
coverage
dist
*.log
npm-debug.log*
pnpm-debug.log*
test
solusi
uji.ps1
```

Mengabaikan `node_modules` dan `.next` mencegah kontaminasi artefak host (misalnya binary Windows) ke image Linux Alpine sekaligus mempercepat transfer build context. Mengabaikan `.env` dan `.env.*` memastikan kredensial development lokal tidak menyelinap ke stage `builder`. Sementara itu, `test`, `solusi`, dan `uji.ps1` diabaikan agar perubahan dokumentasi atau test tidak membatalkan cache layer Docker produksi.

### Langkah 3 · Menyusun multi-stage `Dockerfile` non-root

Berikut isi lengkap `kode/Dockerfile` yang memisahkan `base`, `deps`, `builder`, dan `runner`:

```dockerfile
# File: Dockerfile
# Multi-stage Dockerfile untuk Next.js output: "standalone" (non-root)

FROM node:26-alpine AS base
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM node:26-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]
```

Perhatikan beberapa detail penting yang langsung memengaruhi keandalan runtime:

- `COPY --from=builder /app/public ./public` aman dijalankan karena direktori `kode/public/` berisi berkas `robots.txt`. Bila Anda menyalin pola `Dockerfile` ini ke layanan baru yang belum memiliki folder `public/`, pastikan folder tersebut tetap ada (misalnya dengan `.gitkeep`) agar instruksi `COPY` tidak gagal saat build.
- Flag `--chown=nextjs:nodejs` diterapkan saat menyalin `.next/standalone` dan `.next/static` agar proses dengan `USER nextjs` (UID `1001`) memiliki izin baca/tulis yang tepat tanpa menjalankan aplikasi sebagai `root`.
- `HEALTHCHECK` memakai `wget` yang sudah tersedia secara bawaan di `node:26-alpine` untuk mengetuk `http://127.0.0.1:3000/api/health` setiap 30 detik. Menggunakan `127.0.0.1` alih-alih `localhost` menghindari potensi masalah resolusi IPv6 (`::1`) pada sebagian konfigurasi container Alpine.

### Langkah 4 · Menyiapkan halaman, layout, dan endpoint `/api/health`

Aplikasi minimal di dalam `kode/src/app/` memperlihatkan pemisahan antara nilai publik build-time dan endpoint probe dinamis:

```tsx
// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 22 Docker & Runtime Config',
  description: 'Contoh multi-stage standalone container dan runtime config server',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

```tsx
// File: src/app/page.tsx

export default function HomePage() {
  const publicOrigin =
    process.env.NEXT_PUBLIC_STOREFRONT_ORIGIN ?? 'https://nusamarket.test';

  return (
    <main>
      <h1>NusaMarket Container Runtime</h1>
      <p>Origin publik build-time: {publicOrigin}</p>
      <p>Health endpoint: /api/health</p>
    </main>
  );
}
```

Pada hasil build Next.js, route `/` dikompilasi sebagai Static (`○`) karena tidak membaca API request dinamis dan hanya menggunakan nilai build-time `NEXT_PUBLIC_STOREFRONT_ORIGIN` dengan fallback `https://nusamarket.test`. Sebaliknya, endpoint `/api/health` dikompilasi sebagai Dynamic (`ƒ`) dan selalu mengirimkan respons segar tanpa di-cache:

```ts
// File: src/app/api/health/route.ts
import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'nusamarket-web',
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
```

### Langkah 5 · Mengisolasi validasi konfigurasi di `src/server/runtime-config.ts`

Seluruh pembacaan variabel server sensitif dipusatkan di satu modul agar tidak tersebar di berbagai Server Component atau Route Handler:

```ts
// File: src/server/runtime-config.ts

export interface ServerRuntimeConfig {
  readonly appEnv: 'development' | 'staging' | 'production' | 'test';
  readonly databaseUrl: string;
  readonly redisUrl: string;
  readonly internalApiBaseUrl: string;
  readonly port: number;
}

const VALID_ENVS = new Set(['development', 'staging', 'production', 'test']);
const SENSITIVE_PUBLIC_PATTERN =
  /^NEXT_PUBLIC_.*(SECRET|TOKEN|KEY|PASSWORD|PRIVATE|CREDENTIAL)/i;

export function findSensitivePublicEnvKeys(
  env: Record<string, string | undefined>
): string[] {
  return Object.keys(env).filter((key) => SENSITIVE_PUBLIC_PATTERN.test(key));
}

export function loadServerRuntimeConfig(
  env: Record<string, string | undefined> = process.env
): ServerRuntimeConfig {
  const leaks = findSensitivePublicEnvKeys(env);
  if (leaks.length > 0) {
    throw new Error(
      `Variabel sensitif tidak boleh memakai awalan NEXT_PUBLIC_: ${leaks.join(', ')}`
    );
  }

  const rawEnv = env.APP_ENV ?? env.NODE_ENV ?? 'development';
  if (!VALID_ENVS.has(rawEnv)) {
    throw new Error(`APP_ENV tidak valid: ${rawEnv}`);
  }

  const databaseUrl = env.DATABASE_URL?.trim();
  const redisUrl = env.REDIS_URL?.trim();
  const internalApiBaseUrl = env.INTERNAL_API_BASE_URL?.trim();

  if (!databaseUrl) {
    throw new Error('Variabel runtime wajib DATABASE_URL belum disetel.');
  }
  if (!redisUrl) {
    throw new Error('Variabel runtime wajib REDIS_URL belum disetel.');
  }
  if (!internalApiBaseUrl) {
    throw new Error('Variabel runtime wajib INTERNAL_API_BASE_URL belum disetel.');
  }

  const rawPort = env.PORT?.trim() ?? '3000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT tidak valid: ${rawPort}`);
  }

  return Object.freeze({
    appEnv: rawEnv as ServerRuntimeConfig['appEnv'],
    databaseUrl,
    redisUrl,
    internalApiBaseUrl,
    port,
  });
}
```

Fungsi `loadServerRuntimeConfig` menerima parameter `env` opsional yang default-nya `process.env`. Pola dependency injection sederhana ini membuat fungsi sangat mudah diuji di Vitest tanpa memutasi state global `process.env`. Saat dipanggil, ia pertama kali memeriksa kebocoran `NEXT_PUBLIC_*` sensitif, memvalidasi daftar `APP_ENV`, menolak variabel wajib yang kosong atau hanya berisi spasi (`.trim()`), memvalidasi rentang port TCP, lalu mengembalikan objek beku (`Object.freeze`). Perhatikan bahwa untuk `DATABASE_URL`, `REDIS_URL`, dan `INTERNAL_API_BASE_URL`, pesan error hanya menyebut nama kunci variabel—tidak pernah mencetak nilai kredensialnya.

### Langkah 6 · Merancang abstraksi shared cache lintas pod

Untuk memisahkan logika invalidasi tag dari detail konektor Redis, `kode/src/server/redis-cache-handler.ts` mendefinisikan interface `SharedCacheStore` bersama implementasi `ReplicaCacheHandler`:

```ts
// File: src/server/redis-cache-handler.ts

export interface CacheEntry {
  value: unknown;
  tags: string[];
  lastModified: number;
}

export interface SharedCacheStore {
  get(key: string): CacheEntry | undefined;
  set(key: string, entry: CacheEntry): void;
  delete(key: string): void;
  entries(): IterableIterator<[string, CacheEntry]>;
}

export class InMemorySharedStore implements SharedCacheStore {
  private readonly map = new Map<string, CacheEntry>();

  get(key: string): CacheEntry | undefined {
    return this.map.get(key);
  }

  set(key: string, entry: CacheEntry): void {
    this.map.set(key, entry);
  }

  delete(key: string): void {
    this.map.delete(key);
  }

  entries(): IterableIterator<[string, CacheEntry]> {
    return this.map.entries();
  }
}

export class ReplicaCacheHandler {
  constructor(private readonly store: SharedCacheStore) {}

  async get(key: string): Promise<CacheEntry | null> {
    return this.store.get(key) ?? null;
  }

  async set(key: string, value: unknown, tags: string[] = []): Promise<void> {
    this.store.set(key, {
      value,
      tags: [...tags],
      lastModified: Date.now(),
    });
  }

  async revalidateTag(tag: string): Promise<number> {
    let invalidated = 0;
    for (const [key, entry] of this.store.entries()) {
      if (entry.tags.includes(tag)) {
        this.store.delete(key);
        invalidated += 1;
      }
    }
    return invalidated;
  }
}
```

Perhatikan bagaimana `set()` melakukan shallow copy array `tags: [...tags]`. Langkah kecil ini mencegah mutasi tidak sengaja dari pemanggil setelah entri tersimpan di cache. Sementara di unit test, dua instance `ReplicaCacheHandler` (`podA` dan `podB`) disuntikkan satu instance `InMemorySharedStore` yang sama untuk mensimulasikan dua container berbeda yang berbagi cluster Redis.

### Langkah 7 · Menguji kontrak container dan runtime di `test/runtime-config.test.ts`

Keempat aspek utama modul diverifikasi secara otomatis oleh `kode/test/runtime-config.test.ts`:

```ts
// File: test/runtime-config.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  findSensitivePublicEnvKeys,
  loadServerRuntimeConfig,
} from '../src/server/runtime-config';
import {
  InMemorySharedStore,
  ReplicaCacheHandler,
} from '../src/server/redis-cache-handler';
import { GET as healthGet } from '../src/app/api/health/route';

describe('Modul 22 — Containerization & Runtime Config', () => {
  it('memvalidasi konfigurasi multi-stage standalone dan non-root di Dockerfile', () => {
    const dockerfile = fs.readFileSync(
      path.resolve(__dirname, '../Dockerfile'),
      'utf8'
    );
    const nextConfig = fs.readFileSync(
      path.resolve(__dirname, '../next.config.ts'),
      'utf8'
    );

    expect(nextConfig).toContain("output: 'standalone'");
    expect(dockerfile).toContain('AS builder');
    expect(dockerfile).toContain('AS runner');
    expect(dockerfile).toContain('USER nextjs');
    expect(dockerfile).toContain('.next/standalone');
    expect(dockerfile).toContain('CMD ["node", "server.js"]');
  });

  it('memuat konfigurasi runtime server dan menolak NEXT_PUBLIC_* sensitif', () => {
    const config = loadServerRuntimeConfig({
      APP_ENV: 'production',
      DATABASE_URL: 'postgres://nusamarket.test:5432/app',
      REDIS_URL: 'redis://cache.nusamarket.test:6379',
      INTERNAL_API_BASE_URL: 'http://catalog-service:4000',
      PORT: '3000',
    });

    expect(config.appEnv).toBe('production');
    expect(config.port).toBe(3000);
    expect(Object.isFrozen(config)).toBe(true);

    expect(() =>
      loadServerRuntimeConfig({
        DATABASE_URL: 'postgres://nusamarket.test:5432/app',
        REDIS_URL: 'redis://cache.nusamarket.test:6379',
        INTERNAL_API_BASE_URL: 'http://catalog-service:4000',
        NEXT_PUBLIC_PAYMENT_SECRET: 'rahasia',
      })
    ).toThrow(/NEXT_PUBLIC_/);

    expect(
      findSensitivePublicEnvKeys({
        NEXT_PUBLIC_STOREFRONT_ORIGIN: 'https://nusamarket.test',
        NEXT_PUBLIC_API_TOKEN: 'tok-123',
      })
    ).toEqual(['NEXT_PUBLIC_API_TOKEN']);
  });

  it('membagikan invalidasi cache lintas replika melalui ReplicaCacheHandler', async () => {
    const sharedStore = new InMemorySharedStore();
    const podA = new ReplicaCacheHandler(sharedStore);
    const podB = new ReplicaCacheHandler(sharedStore);

    await podA.set('catalog:/produk', { total: 42 }, ['catalog', 'home']);
    expect((await podB.get('catalog:/produk'))?.value).toEqual({ total: 42 });

    const cleared = await podB.revalidateTag('catalog');
    expect(cleared).toBe(1);
    expect(await podA.get('catalog:/produk')).toBeNull();
  });

  it('endpoint /api/health mengembalikan status ok dengan Cache-Control no-store', async () => {
    const response = await healthGet();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body.status).toBe('ok');
    expect(body.service).toBe('nusamarket-web');
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut dari root folder `kode/` menggunakan PowerShell (`pwsh`). Pastikan Node.js `>= 26` dan pnpm `>= 10` sudah tersedia.

```powershell
cd 02-nextjs/bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` akan menjalankan tujuh pemeriksaan berurutan: versi Node/pnpm, `next build` + `tsc --noEmit` + `vitest run` di `kode/`, `tsc --noEmit` + `vitest run` pada `solusi/latihan-1..4`, audit header `File:`, pemeriksaan bebas UTF-8 BOM/byte NUL, kelengkapan `pnpm-lock.yaml`, serta verifikasi konfigurasi `standalone` dan `USER nextjs`. Berikut contoh keluaran aktual yang diharapkan:

```text
=== Menguji Modul 22 Next.js · Containerization & Runtime Config ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0

▲ Next.js 16.5.1 (Turbopack)
✓ Running next.config.ts took 104ms

  Creating an optimized production build ...
✓ Compiled successfully in 805ms
  Running TypeScript ...
  Finished TypeScript in 1265ms ...
  Generating static pages using 5 workers (4/4) in 280ms

Route (app)
┌ ○ /
├ ○ /_not-found
└ ƒ /api/health

 ✓ test/runtime-config.test.ts (4 tests) 14ms
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
 ✓ test/docker-audit.test.ts (2 tests) 3ms
 ✓ test/runtime-parser.test.ts (2 tests) 6ms
 ✓ test/public-env-guard.test.ts (2 tests) 5ms
 ✓ test/shared-cache-handler.test.ts (1 test) 5ms
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Standalone Dockerfile non-root & runtime config terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 22 Next.js).
```

Bila Docker daemon tersedia di mesin lokal, Anda juga dapat membangun dan menguji container secara langsung tanpa menyentuh image staging:

```powershell
docker build -t nusamarket-m22:local .
docker run --rm -p 3000:3000 `
  -e APP_ENV=staging `
  -e DATABASE_URL=postgres://db.nusamarket.test:5432/app `
  -e REDIS_URL=redis://cache.nusamarket.test:6379 `
  -e INTERNAL_API_BASE_URL=http://api-internal.nusamarket.test:4000 `
  nusamarket-m22:local
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jalankan proses Node.js menggunakan akun non-root (`USER nextjs`, UID/GID `1001`), tetapkan `NODE_ENV=production`, `NEXT_TELEMETRY_DISABLED=1`, dan `HOSTNAME=0.0.0.0`, suntikkan seluruh secret hanya saat runtime melalui Secret Manager orkestrator, serta sediakan endpoint `/api/health` ber-header `Cache-Control: no-store` untuk probe Kubernetes atau ECS.

Selain ketentuan wajib di atas, terapkan konvensi operasional berikut pada setiap layanan Next.js produksi:

- **Pin versi base image dan manajer paket:** hindari tag mengambang seperti `node:latest`. Di lingkungan yang mengutamakan keamanan supply chain (dibahas lebih dalam di Modul 23), kunci digest `sha256` base image dan jalankan `pnpm install --frozen-lockfile` agar build selalu deterministik.
- **Batasi ruang lingkup file yang masuk ke container:** selalu rawat `.dockerignore` setiap kali menambahkan folder skrip lokal, laporan E2E (`playwright-report/`), atau file dump database agar tidak ikut terbawa ke stage `builder`.
- **Gunakan `Object.freeze` dan `"server-only"` pada modul konfigurasi:** tambahkan `import 'server-only';` pada `src/server/runtime-config.ts` di aplikasi Next.js lengkap sehingga bundler langsung gagal jika ada Client Component yang tidak sengaja mengimpor konfigurasi server.
- **Hormati batas build-time vs runtime:** jangan memvalidasi `DATABASE_URL` atau `QRIS_SECRET_KEY` di level top-level file `next.config.ts` maupun halaman statis yang di-prerender saat `next build`. Lakukan validasi di startup runtime (misalnya `instrumentation.ts` dengan pengecekan `process.env.NEXT_RUNTIME === 'nodejs'`) atau secara lazy dengan singleton yang di-memoize saat request server pertama tiba.
- **Gunakan read-only root filesystem bila memungkinkan:** container produksi idealnya berjalan dengan `readOnlyRootFilesystem: true` dan hanya me-mount direktori sementara (`/tmp`) apabila benar-benar diperlukan. Model `output: 'standalone'` yang dipasangkan dengan shared cache Redis membuat server Node.js tidak perlu menulis ke disk lokal container.
- **Pisahkan log terstruktur dari nilai rahasia:** catat hanya nama variabel dan status validasi (misalnya `missing required env: REDIS_URL`), jangan pernah melakukan `console.log(process.env)` saat debugging kegagalan deploy di staging maupun production.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Jangan pernah meletakkan kunci rahasia di `ARG` atau `ENV` di dalam `Dockerfile` pada stage `builder` maupun `runner`, dan jangan menamai variabel rahasia dengan awalan `NEXT_PUBLIC_`. Nilai pada `ARG` dan `ENV` terekam permanen di riwayat layer image (`docker history`), sedangkan `NEXT_PUBLIC_*` langsung terbuka kepada siapa pun lewat DevTools browser.

### 1. Menaruh kredensial di `Dockerfile` atau memakai awalan `NEXT_PUBLIC_*`

**Kode salah:**

```dockerfile
# Anti-pattern: secret terekam permanen di history layer image
FROM node:26-alpine AS builder
ARG QRIS_SECRET_KEY
ENV NEXT_PUBLIC_QRIS_SECRET_KEY=$QRIS_SECRET_KEY
RUN pnpm build
```

**Akibatnya:** siapa pun yang memiliki akses pull ke registry container dapat membaca nilai `QRIS_SECRET_KEY` lewat `docker history --no-trunc`. Lebih parah lagi, awalan `NEXT_PUBLIC_` menyalin kunci pembayaran tersebut ke dalam chunk JavaScript publik yang diunduh setiap browser pengunjung `nusamarket.test`.

**Kode benar:**

Biarkan `Dockerfile` bersih dari secret. Suntikkan kredensial server hanya ketika container dijalankan oleh orkestrator, lalu validasi lewat `loadServerRuntimeConfig()` yang otomatis menolak pola `NEXT_PUBLIC_*` sensitif.

```powershell
# Injeksi runtime saat menjalankan container (bukan saat docker build)
docker run --rm -p 3000:3000 `
  -e APP_ENV=production `
  -e DATABASE_URL="postgres://db.nusamarket.test:5432/prod" `
  -e REDIS_URL="redis://cache.nusamarket.test:6379" `
  -e INTERNAL_API_BASE_URL="http://api-internal.nusamarket.test:4000" `
  nusamarket-web:sha-a1b2c3d
```

### 2. Single-stage `Dockerfile` sebagai `root` tanpa `.dockerignore`

**Kode salah:**

```dockerfile
# Anti-pattern: image bengkak, devDependencies ikut terbawa, berjalan sebagai root
FROM node:26
WORKDIR /app
COPY . .
RUN npm install && npm run build
CMD ["npm", "run", "start"]
```

**Akibatnya:** ukuran image membengkak drastis, file `.env` lokal ikut tersalin oleh `COPY . .`, `npm run start` berjalan di bawah `npm` sehingga `SIGTERM` sering gagal diteruskan secara bersih ke Next.js, dan proses dieksekusi sebagai `root` dengan permukaan serangan luas.

**Kode benar:**

Gunakan pola multi-stage `base → deps → builder → runner` berbasis `node:26-alpine` dengan `output: 'standalone'`, `.dockerignore` ketat, `USER nextjs`, dan `CMD ["node", "server.js"]` sebagaimana dicontohkan di `kode/Dockerfile`.

### 3. Lupa menyalin `.next/static` dan `public/` ke stage `runner`

**Kode salah:**

```dockerfile
# Anti-pattern: hanya menyalin hasil standalone
FROM node:26-alpine AS runner
WORKDIR /app
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
USER nextjs
CMD ["node", "server.js"]
```

**Akibatnya:** endpoint `/api/health` tetap membalas `200 OK` dan HTML halaman utama terlihat muncul saat dicek memakai `curl`, namun saat dibuka di browser seluruh file `/_next/static/*` serta `/robots.txt` gagal dimuat dengan error `404 Not Found` sehingga halaman tampil tanpa styling dan tidak interaktif.

**Kode benar:**

Selalu salin kedua folder aset statis secara eksplisit ke dalam direktori kerja `runner`:

```dockerfile
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
```

### 4. Mengandalkan cache memori lokal pada deployment multi-replika

**Kode salah:**

```ts
// Anti-pattern: Map lokal hanya hidup di satu pod
const localCatalogCache = new Map<string, { priceIdr: number; tags: string[] }>();

export function updateCatalogPrice(slug: string, priceIdr: number) {
  localCatalogCache.set(slug, { priceIdr, tags: ['catalog'] });
}

export function invalidateCatalog() {
  localCatalogCache.clear(); // Pod lain tetap menyimpan harga lama!
}
```

**Akibatnya:** saat promo flash-sale NusaMarket dimulai di atas empat replika pod, hanya satu pod yang menghapus cache lokalnya ketika admin memicu invalidasi. Tiga pod lainnya terus menampilkan harga lama sehingga memicu selisih tampilan dengan harga validasi akhir di server checkout.

**Kode benar:**

Simpan dan invalidasi entri melalui shared cache store terpusat (`ReplicaCacheHandler` di `kode/src/server/redis-cache-handler.ts`, yang di production terhubung ke Redis/Valkey bersama):

```ts
const sharedStore = new InMemorySharedStore(); // Production: adapter Redis/Valkey
const podA = new ReplicaCacheHandler(sharedStore);
const podB = new ReplicaCacheHandler(sharedStore);

await podA.set('catalog:/kopi-gayo', { priceIdr: 85_000 }, ['catalog', 'home']);
await podB.revalidateTag('catalog'); // Menghapus entri yang terlihat oleh Pod A dan Pod B
```

---

## Di dunia nyata

Bayangkan skenario operasional pada **NusaMarket** (`nusamarket.test`), platform e-commerce produk lokal kurasi dan majalah editorial ulasan yang dikelola PT Nusa Niaga Digital. Selama persiapan kampanye Harbolnas, tim merilis fitur promo flash-sale dengan checkout QRIS sandbox. Seluruh harga produk disimpan dalam integer Rupiah tanpa floating-point dan diformat di UI menggunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`—misalnya harga Kopi Gayo Arabika `85000` ditampilkan sebagai `Rp85.000`.

Pada arsitektur lama sebelum adopsi modul ini, container frontend NusaMarket di-build dalam satu stage tanpa `.dockerignore` dengan ukuran mendekati 1,2 GB. Ketika trafik promo melonjak lima kali lipat, autoscaler membutuhkan lebih dari 90 detik hanya untuk menarik image dan menyalakan setiap pod baru. Di saat bersamaan, tim menemukan insiden kritis pada audit pra-rilis: URL `staging.nusamarket.test` ikut terbakar ke halaman production akibat developer menganggap `NEXT_PUBLIC_STOREFRONT_ORIGIN` bisa diubah lewat `docker run -e`, dan salah satu konfigurasi lama sempat menamai API key sandbox sebagai `NEXT_PUBLIC_QRIS_SECRET_KEY`.

Setelah menerapkan pola Modul 22, tim NusaMarket menata ulang pipeline rilisnya menjadi tiga lapis perlindungan yang saling melengkapi:

1. **Gate build di CI:** `auditContainerSetup` dan `assertNoSensitivePublicVars` berjalan lebih dulu sebelum `docker build`. Jika sebuah Pull Request menambahkan `NEXT_PUBLIC_*` mengandung kata sensitif atau menghapus `USER nextjs`, pipeline langsung gagal dalam hitungan detik.
2. **Satu artefak immutable lintas lingkungan:** image `output: 'standalone'` dibangun satu kali per commit SHA tanpa secret apa pun di layer Docker. Saat dipromosikan dari `staging.nusamarket.test` ke `nusamarket.test`, orkestrator hanya mengganti nilai runtime `APP_ENV`, `DATABASE_URL`, `REDIS_URL`, dan `INTERNAL_API_BASE_URL` dari Secret Manager. Saat tim keamanan mewajibkan rotasi password database setiap kuartal, operasi selesai lewat restart bertahap (rolling restart) tanpa perlu mem-build ulang kode aplikasi.
3. **Konsistensi cache flash-sale lintas replika:** ketika merchant menurunkan harga Kopi Gayo dari `85000` menjadi `69000` (`Rp69.000`) tepat pukul 12.00 WIB, event invalidasi tag `'catalog'` menghapus entri di shared cache store sehingga seluruh 8 replika pod segera menyajikan harga promo yang identik dengan validasi [idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) checkout QRIS di server. Sementara itu, probe `/api/health` ber-header `Cache-Control: no-store` memastikan pod baru hanya menerima trafik setelah server benar-benar siap merespons.

---

## Latihan

Seluruh latihan memiliki paket TypeScript + Vitest mandiri di subfolder `solusi/latihan-1/` hingga `solusi/latihan-4/`. Anda dapat mengerjakannya dengan membuat implementasi sendiri terlebih dahulu, lalu membandingkan dan menjalankan test di masing-masing folder solusi.

1. **[Dasar] Latihan 1 — Audit `.dockerignore` & Multi-Stage `Dockerfile` (`solusi/latihan-1/`)**
   Buat fungsi `auditContainerSetup({ dockerfile, dockerignore, nextConfig })` di `src/docker-audit.ts` yang memvalidasi lima aturan keamanan container: `output: 'standalone'` (atau kutip ganda) aktif di `next.config.ts`, `Dockerfile` memisahkan stage `builder` dan `runner`, proses berjalan sebagai user non-root (menolak `USER root`), stage `runner` menyalin `.next/standalone`, serta `.dockerignore` mengecualikan `node_modules` dan `.env`.
   - *Kriteria selesai:* menjalankan `pnpm test` di `solusi/latihan-1/` meloloskan 2/2 skenario di `test/docker-audit.test.ts` dan `pnpm run typecheck` selesai tanpa error.

2. **[Menengah] Latihan 2 — Parser Runtime Config Fail-Fast (`solusi/latihan-2/`)**
   Implementasikan `parseRuntimeConfig(env)` di `src/runtime-parser.ts` yang memvalidasi keberadaan `DATABASE_URL` dan `REDIS_URL` (setelah `.trim()`), memvalidasi `PORT` sebagai bilangan bulat `1..65535` dengan default `'3000'`, melempar error deskriptif tanpa membocorkan nilai variabel rahasia lain, dan mengembalikan objek beku menggunakan `Object.freeze(...)`.
   - *Kriteria selesai:* menjalankan `pnpm test` di `solusi/latihan-2/` meloloskan 2/2 skenario di `test/runtime-parser.test.ts` (termasuk asersi `Object.isFrozen(cfg) === true`) dan `pnpm run typecheck` lulus bersih.

3. **[Menengah] Latihan 3 — Detektor Kebocoran Build-Time (`solusi/latihan-3/`)**
   Tulis utilitas `assertNoSensitivePublicVars(env)` di `src/public-env-guard.ts` yang menolak setiap kunci environment berawalan `NEXT_PUBLIC_` apabila mengandung kata sensitif (`SECRET`, `TOKEN`, `KEY`, `PASSWORD`, atau `PRIVATE`, case-insensitive), sambil tetap mengizinkan variabel publik aman seperti `NEXT_PUBLIC_SITE_NAME` serta variabel server sensitif tanpa awalan `NEXT_PUBLIC_` seperti `PAYMENT_SECRET_KEY`.
   - *Kriteria selesai:* menjalankan `pnpm test` di `solusi/latihan-3/` meloloskan 2/2 skenario di `test/public-env-guard.test.ts` dengan pesan error yang menyebut nama kunci pelanggar dan `pnpm run typecheck` lulus tanpa error.

4. **[Tantangan] Latihan 4 — Adapter Cache Handler Multi-Replika (`solusi/latihan-4/`)**
   Bangun class `SharedCacheHandler` di `src/shared-cache-handler.ts` dengan method asinkron `get<T>(key)`, `set<T>(key, value, tags)`, dan `revalidateTag(tag)` yang mengembalikan jumlah entri terhapus serta tidak menghapus entri bertag lain. Pastikan array `tags` di-copy secara defensif agar mutasi eksternal tidak merusak metadata cache.
   - *Kriteria selesai:* menjalankan `pnpm test` di `solusi/latihan-4/` meloloskan skenario di `test/shared-cache-handler.test.ts` (`revalidateTag('produk')` menghapus `/produk/a` sekaligus membiarkan `/tentang` tetap tersedia) dan `pnpm run typecheck` lulus bersih.

---

## Ringkasan

- Mode `output: 'standalone'` memanfaatkan `@vercel/nft` (Node File Tracing) untuk memangkas dependensi runtime menjadi `.next/standalone/server.js`, tetapi Anda tetap wajib menyalin `public/` dan `.next/static/` ke stage `runner`.
- Multi-stage `Dockerfile` (`base → deps → builder → runner`) bersama `.dockerignore` ketat mempercepat cache build CI, mencegah kebocoran `.env` lokal, dan memastikan container berjalan sebagai user non-root (`USER nextjs`).
- `CMD ["node", "server.js"]` dalam exec form dan `ENV HOSTNAME=0.0.0.0` memastikan container dapat menerima trafik jaringan eksternal serta merespons sinyal `SIGTERM` dengan tertib saat rolling deployment.
- Variabel `NEXT_PUBLIC_*` dibekukan secara statis saat `next build`, sedangkan konfigurasi server dibaca saat runtime melalui modul fail-fast immutable (`src/server/runtime-config.ts`) guna mewujudkan prinsip build once, deploy anywhere.
- Pesan error validasi runtime hanya boleh menyebut nama kunci yang bermasalah dan dilarang membocorkan nilai secret ke log maupun riwayat layer `docker history`.
- Endpoint `/api/health` wajib mengembalikan `Cache-Control: no-store` agar probe liveness/readiness orkestrator tidak pernah membaca status `200 OK` basi dari proxy atau CDN.
- Shared cache handler menyinkronkan pembacaan dan `revalidateTag()` antar-replika pod di balik load balancer sehingga seluruh pengguna melihat data katalog dan harga terbaru secara konsisten.

---

## Referensi resmi

- [Next.js Docs: Output File Tracing (`output: 'standalone'`)](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)
- [Next.js Docs: Deploying & Docker](https://nextjs.org/docs/app/getting-started/deploying)
- [Next.js Docs: Self-Hosting Guide](https://nextjs.org/docs/app/guides/self-hosting)
- [Next.js Docs: Environment Variables (`NEXT_PUBLIC_*` & Runtime)](https://nextjs.org/docs/app/guides/environment-variables)
- [Docker Docs: Multi-Stage Builds](https://docs.docker.com/build/building/multi-stage/)
- [Docker Docs: Dockerfile Reference (`HEALTHCHECK`, `USER`, `CMD`)](https://docs.docker.com/reference/dockerfile/)

---

## Checkpoint capstone

Checklist kesiapan **Milestone M4** pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md):

- [x] Multi-stage `Dockerfile` menghasilkan image `output: "standalone"` non-root dengan konfigurasi environment runtime server terpisah dari build-time pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).
- [ ] Uji mandiri: jalankan `pwsh -NoProfile -File .\uji.ps1` di folder `kode/` dan pastikan seluruh `7/7` pemeriksaan lulus tanpa error.
- [ ] Uji mandiri: pastikan tidak ada variabel berawalan `NEXT_PUBLIC_*` yang mengandung kredensial pembayaran QRIS atau database (`BR-04` proteksi kebocoran data server) sebelum membangun image promosi staging/production.
- [ ] Uji mandiri: verifikasi endpoint `/api/health` selalu membalas status `200` dengan header `Cache-Control: no-store` ketika dijalankan di dalam container.

---

**Navigasi:** [← Bagian V: DevOps & Operasi](../README.md) · [Modul 23: CI/CD, Supply Chain Security & Feature Flags →](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Silabus](../../../SILABUS.md)
