# Modul 28 · Next.js sebagai BFF Penuh dengan PostgreSQL & Drizzle/Prisma

**Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami Route Handlers, Server Actions, dan DAL `"server-only"`.

> **Ringkasan singkat:** Merancang Next.js sebagai [BFF](../../../05-lampiran/glosarium.md#bff) penuh yang terhubung ke PostgreSQL (`infra/` profile `nextjs`) melalui singleton connection pool, transaksi checkout dengan [idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) QRIS sandbox dan validasi stok di server, serta kapan backend terpisah wajib hadir.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengelola singleton database connection pool (`globalThis`) di Next.js agar hot-reload development tidak membuka ratusan koneksi PostgreSQL.
2. Mengimplementasikan transaksi checkout atomik dengan validasi stok server-side dan deduplikasi [idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) untuk pembayaran QRIS sandbox.
3. Menghubungkan konfigurasi koneksi ke `infra/docker-compose.yml` profile `nextjs` (port `55433`, database `nusamarket`) atau fallback in-memory deterministik untuk pengujian CI tanpa Docker.
4. Menilai secara arsitektural kapan Next.js cukup menjadi full-stack BFF dan kapan backend terpisah (NestJS, Spring Boot, atau ASP.NET Core) wajib dipisahkan.

---

## Konsep

### 1. Singleton Pool & Repository Port (Drizzle / Prisma-Ready)

Di mode development (`next dev`), Next.js memuat ulang modul secara berkala melalui hot module replacement. Jika Anda memanggil `new Pool()` atau `new PrismaClient()` langsung di tingkat modul tanpa menampungnya di `globalThis`, setiap reload menciptakan pool baru hingga batas `max_connections` PostgreSQL habis.

Pada lab ini kita memisahkan kontrak `CheckoutRepository` dari implementasi pool sehingga dapat memakai `InMemoryPostgresCheckoutRepo` saat test Vitest/CI maupun PostgreSQL nyata (`postgres://postgres:postgres@localhost:55433/nusamarket`) saat menjalankan `docker compose --profile nextjs up -d`.

```mermaid
flowchart LR
    A["Client Checkout Form"] -->|"POST /api/checkout + Idempotency-Key"| B["Route Handler BFF"]
    B --> C["Cek Idempotency Key di Pool Singleton"]
    C -->|"Sudah ada"| D["Kembalikan Order Tersimpan"]
    C -->|"Baru"| E["Transaksi DB: Potong Stok & Simpan Order"]
```

### 2. Kapan Next.js BFF Cukup vs Backend Terpisah?

| Skenario | Next.js Full-Stack BFF | Backend Terpisah (NestJS / Spring / .NET) |
| :--- | :--- | :--- |
| Tim & Domain | 1–2 tim produk, CRUD + transaksi terukur | Multi-tim, domain kompleks, event-driven berat |
| Worker & Antrean | Job ringan via cron / webhook | Consumer Kafka/RabbitMQ jangka panjang 24/7 |
| Konsumen API | Hanya UI web Next.js ini | Dipakai juga oleh aplikasi mobile native & partner B2B |

### Legacy Bridge Note

Pada proyek Next.js lama, developer sering menaruh `const prisma = new PrismaClient()` langsung tanpa guard `globalThis`, lalu memanggil database langsung di komponen halaman tanpa lapisan DAL. Memindahkannya ke singleton `globalThis` + port `CheckoutRepository` membuat transaksi aman diuji dan siap bermigrasi ke microservice kapan saja.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/server/db/pool-singleton.ts`](kode/src/server/db/pool-singleton.ts) — singleton `globalThis` dan pembacaan `DATABASE_URL` default `infra/` (`55433`).
- [`kode/src/server/db/checkout-tx.ts`](kode/src/server/db/checkout-tx.ts) — transaksi checkout atomik dengan validasi stok dan idempotency key.
- [`kode/src/app/api/checkout/route.ts`](kode/src/app/api/checkout/route.ts) — Route Handler POST dengan validasi Zod dan header `Idempotency-Key`.

```powershell
cd 02-nextjs/bagian-6-integrasi-dan-topik-khusus/28-nextjs-sebagai-bff-penuh-postgresql-dan-orm/kode
.\uji.ps1
```

Hasil yang diharapkan: `next build`, `tsc --noEmit`, `vitest run` (3/3 test), dan `solusi/latihan-1..4` seluruhnya lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Gunakan `SELECT ... FOR UPDATE` atau `UPDATE ... WHERE stock >= $qty` dalam satu transaksi SQL atomik untuk mencegah overselling saat dua pembeli menekan tombol bayar pada milidetik yang sama.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengecek stok dengan `SELECT stock` lalu menguranginya di query terpisah tanpa transaksi membuka celah race condition. Selalu gabungkan pengecekan stok, pengurangan stok, dan pencatatan idempotency key di dalam satu transaksi database.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Singleton Pool Guard (`solusi/latihan-1/`):**
   Implementasikan `getSingletonPool(factory)` berbasis `globalThis` agar instansiasi ulang hanya terjadi sekali.
2. **Latihan 2 — Transaksi Checkout Idempoten (`solusi/latihan-2/`):**
   Buat `executeIdempotentCheckout(repo, input)` yang mengembalikan hasil order identik tanpa memotong stok dua kali saat `idempotencyKey` sama dikirim ulang.
3. **Latihan 3 — Pemotongan Stok Atomik (`solusi/latihan-3/`):**
   Tulis `reserveStockAtomically(inventory, productId, qty)` yang menolak transaksi jika stok tidak mencukupi tanpa mengubah sisa stok.
4. **Latihan 4 — Matriks Keputusan BFF vs Backend Terpisah (`solusi/latihan-4/`):**
   Implementasikan `decideBffVsSeparateBackend(criteria)` berdasarkan kebutuhan mobile consumer, worker 24/7, dan jumlah tim.

---

## Di dunia nyata

Banyak startup ritel memulai dengan Next.js sebagai BFF penuh ke PostgreSQL sebelum memisahkan layanan pembayaran atau gudang ke microservice terpisah saat tim backend bertambah besar.

---

## Ringkasan

- Gunakan singleton `globalThis` untuk menjaga connection pool PostgreSQL tetap stabil di development maupun serverless/container.
- Gabungkan validasi stok dan idempotency key dalam satu transaksi server-side BFF.

---

## Referensi resmi

- [Next.js Docs: Route Handlers](https://nextjs.org/docs/app/building-your-application/routing/route-handlers)
- [PostgreSQL Docs: Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html)

---

## Checkpoint capstone

- [x] Integrasi database PostgreSQL (`infra/` profile `nextjs`) + transaksi checkout idempotent di Route Handler / Action BFF diterapkan pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).

---

**Navigasi:** [← Modul 27: Cache Components, PPR & Edge vs Node Runtime](../27-cache-components-ppr-dan-edge-runtime-tradeoff/README.md) · [Modul 29: Technical SEO, OpenGraph Dinamis, Sitemap & Proxy Lanjutan →](../29-technical-seo-opengraph-dinamis-sitemap-dan-proxy-lanjutan/README.md) · [Silabus](../../../SILABUS.md)
