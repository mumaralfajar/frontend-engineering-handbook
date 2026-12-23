# Modul 28 · Next.js sebagai BFF Penuh dengan PostgreSQL & Drizzle/Prisma

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±5 jam
>
> **Prasyarat:** Memahami [Route Handler](../../../05-lampiran/glosarium.md#route-handler), [Server Actions](../../../05-lampiran/glosarium.md#server-actions), dan [Data Access Layer (DAL)](../../../05-lampiran/glosarium.md#data-access-layer) `"server-only"`, serta opsional layanan Docker dari [infra](../../../infra/README.md) profile `nextjs`.

Modul ini memandu Anda merancang Next.js 16.5 App Router sebagai [BFF](../../../05-lampiran/glosarium.md#bff) penuh yang terhubung langsung ke PostgreSQL melalui singleton connection pool, transaksi checkout atomik dengan penguncian baris `SELECT ... FOR UPDATE`, serta validasi [idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) berbasis fingerprint SHA-256 untuk pembayaran QRIS sandbox. Anda juga akan membandingkan pendekatan raw SQL (`pg`), Drizzle ORM, dan Prisma ORM, sekaligus mengevaluasi batas arsitektural kapan Next.js cukup menopang beban penuh dan kapan backend terpisah wajib dibangun.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi singleton connection pool PostgreSQL berbasis `globalThis` agar proses [HMR](../../../05-lampiran/glosarium.md#hmr) di development maupun eksekusi berulang di container tidak menghabiskan kuota `max_connections` server database.
2. Merancang skema relasional checkout PostgreSQL lengkap dengan constraint integritas (`CHECK`, `UNIQUE`, dan `FOREIGN KEY`) serta mengimplementasikan transaksi atomik `BEGIN` / `SELECT ... FOR UPDATE` / `UPDATE` / `INSERT` / `COMMIT` / `ROLLBACK` menggunakan `PgCheckoutRepo` dan driver `pg`.
3. Membuat mekanisme deduplikasi idempotency berbasis fingerprint SHA-256 (`computeCheckoutFingerprint`) yang mengembalikan order tersimpan untuk retry identik dan melempar `IdempotencyConflictError` (`409 Conflict`) ketika `Idempotency-Key` yang sama dipakai ulang dengan payload berbeda.
4. Membedakan peran adapter PostgreSQL nyata (`PgCheckoutRepo`) dari simulator offline in-memory (`InMemoryPostgresCheckoutRepo`) serta memilih kapan memakai raw SQL (`pg`), Drizzle ORM, atau Prisma ORM pada sistem production.
5. Menguji logika BFF secara berlapis menggunakan unit test Vitest tanpa Docker maupun integration test PostgreSQL nyata (`pnpm run test:pg`) saat variabel `DATABASE_URL` diaktifkan.
6. Mengevaluasi trade-off arsitektural secara objektif untuk menentukan kapan Next.js cukup berperan sebagai full-stack BFF dan kapan domain, tim, atau kebutuhan worker 24/7 menuntut pemisahan layanan backend tersendiri.

## Konsep

### Masalah yang diselesaikan

Pada tahap awal pengembangan **NusaMarket** (`nusamarket.test`), katalog produk dan artikel editorial berjalan mulus dengan data mock serta API eksternal sederhana. Masalah serius baru muncul begitu fitur transaksi pembayaran QRIS sandbox diaktifkan untuk lalu lintas pembeli nyata, terutama saat promo flash sale berlangsung.

Pertama, ketika seorang developer menjalankan `new Pool()` atau `new PrismaClient()` langsung di tingkat modul tanpa penjaga singleton, setiap siklus [HMR](../../../05-lampiran/glosarium.md#hmr) di `next dev` membuka pool koneksi baru tanpa menutup pool lama. Dalam beberapa belas kali penyimpanan berkas saja, PostgreSQL menolak permintaan baru dengan error `too many clients already`. Kedua, jaringan seluler di Indonesia sering mengalami gangguan sesaat setelah pengguna menekan tombol **Bayar QRIS**. Browser atau lapisan HTTP client melakukan retry otomatis dengan permintaan `POST /api/checkout` yang sama. Tanpa pelacakan [idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) yang terikat pada hash payload, sistem berisiko membuat dua order berbeda dan memotong stok dua kali untuk satu niat beli.

Ketiga, pada momen stok tersisa sedikit — misalnya kopi sangrai lokal atau keramik artisan yang hanya tersisa satu atau dua unit — dua pembeli di tab berbeda dapat mengirim permintaan checkout pada milidetik yang persis sama. Apabila BFF membaca `stock_qty` dalam satu query `SELECT` terpisah lalu menjalankan `UPDATE` di query berikutnya tanpa transaksi dan row-level lock, kedua permintaan sama-sama melihat stok mencukupi. Akibatnya terjadi overselling dan saldo stok di database menjadi negatif atau tidak konsisten dengan catatan order. Keempat, apabila pengembang memercayai nilai harga atau `totalIdr` yang dikirim dari browser, penyerang dapat memodifikasi payload JSON untuk membayar Rp1.000 bagi barang seharga Rp420.000.

Modul ini menyelesaikan keempat masalah tersebut melalui pemisahan tanggung jawab yang disiplin di lapisan server Next.js: validasi bentuk input memakai [Zod](../../../05-lampiran/glosarium.md#zod) di Route Handler, penjaga singleton pool di `globalThis`, kontrak `CheckoutRepository` yang memisahkan domain dari detail driver database, transaksi PostgreSQL ACID yang mengunci baris idempotency maupun baris produk dengan `FOR UPDATE`, serta fingerprint SHA-256 yang mencegah pemakaian ulang kunci untuk payload yang berbeda.

### Singleton connection pool di environment development, container, dan serverless

Koneksi TCP ke PostgreSQL bukanlah objek ringan di memori JavaScript. Setiap koneksi membutuhkan proses backend terpisah di sisi server PostgreSQL (sekitar beberapa megabyte memori kerja per koneksi, ditambah overhead autentikasi dan handshake TLS bila aktif). Karena itu, aplikasi Node.js tidak pernah membuka satu koneksi baru per request HTTP; ia memanfaatkan **connection pool** yang meminjamkan koneksi siap pakai ke handler yang sedang berjalan lalu mengembalikannya (`client.release()`) ketika query selesai.

Di ekosistem Next.js, lifecycle modul berbeda antara tiga lingkungan eksekusi:

- **Development (`next dev`):** Webpack/Turbopack memuat ulang modul saat Anda menyimpan perubahan kode. Scope modul lokal direset, tetapi objek global proses (`globalThis`) tetap bertahan selama proses Node.js utama belum dimatikan. Menaruh referensi konfigurasi atau instance `Pool` di `globalThis` menjamin hanya satu pool yang dibentuk sepanjang sesi development.
- **Container Node.js jangka panjang (`next start` atau Docker `output: "standalone"`):** Satu container melayani banyak request konkuren selama berjam-jam. Pool singleton dengan ukuran terukur (misalnya `max: 10` per replica) bekerja sangat efisien karena koneksi tetap hangat di memori. Perhitungannya harus mempertimbangkan total replica: 8 container × 10 koneksi = 80 koneksi aktif ke PostgreSQL.
- **Serverless / Function-as-a-Service:** Platform dapat menghidupkan puluhan hingga ratusan isolate terpisah saat lonjakan trafik. Di lingkungan seperti ini, `globalThis` hanya menjaga reuse di dalam satu isolate yang hangat (warm invocation), bukan lintas seluruh armada isolate. Oleh karena itu, arsitektur production berbasis serverless wajib menempatkan **connection pooler** eksternal seperti PgBouncer atau proxy terkelola di antara fungsi BFF dan server PostgreSQL utama.

Selain mencegah kebocoran koneksi, menyimpan konfigurasi pool di satu modul terpusat (`pool-singleton.ts`) memudahkan penerapan prinsip [Runtime Config](../../../05-lampiran/glosarium.md#runtime-config): variabel `DATABASE_URL` dan `DB_MAX_CONNECTIONS` dibaca saat runtime server tanpa di-bake ke bundle client maupun image statis.

```typescript
// Ilustrasi konseptual pembuatan Pool singleton berbasis globalThis
import { Pool } from 'pg';

const globalForPg = globalThis as typeof globalThis & {
  __nusaPgPool?: Pool;
};

export function getSharedPool(connectionString: string, max: number): Pool {
  if (!globalForPg.__nusaPgPool) {
    globalForPg.__nusaPgPool = new Pool({
      connectionString,
      max,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return globalForPg.__nusaPgPool;
}
```

Perlu dicatat bahwa di laboratorium modul ini, berkas nyata `kode/src/server/db/pool-singleton.ts` menyimpan objek konfigurasi `DbPoolConfig` (`connectionString` dan `maxConnections`) di `globalThis.__nusaMarketPool` agar aman di-test tanpa membuka socket TCP ketika Docker tidak dijalankan. Pada aplikasi production yang benar-benar terhubung ke PostgreSQL, objek `Pool` dari paket `pg` sendiri (atau instance `drizzle(pool)` / `PrismaClient`) lah yang disimpan di `globalThis` mengikuti pola yang sama persis.

### Batas transaksi atomik, PostgreSQL row locking, dan pencegahan overselling

Untuk memahami mengapa [race condition](../../../05-lampiran/glosarium.md#race-condition) stok tidak cukup diselesaikan dengan kode JavaScript `if (stock >= qty)`, kita perlu meninjau bagaimana PostgreSQL mengeksekusi transaksi dengan isolation level default `READ COMMITTED`.

Pada `READ COMMITTED`, setiap pernyataan SQL di luar penguncian eksplisit melihat snapshot data yang sudah di-commit sebelum pernyataan tersebut dimulai. Bayangkan sisa stok produk `nm-02` adalah `1`. Request A dan Request B tiba hampir bersamaan:

1. Tanpa transaksi dan tanpa lock: Request A menjalankan `SELECT stock_qty FROM products WHERE id = 'nm-02'` dan mendapat `1`. Di waktu yang hampir sama, Request B menjalankan `SELECT` serupa dan juga mendapat `1`. Keduanya lolos pemeriksaan di memori Node.js, lalu keduanya menjalankan `UPDATE products SET stock_qty = stock_qty - 1`. Jika tidak ada constraint `CHECK (stock_qty >= 0)`, stok menjadi `-1`. Jika ada constraint, Request B gagal mendadak setelah mungkin telanjur memicu efek samping lain di aplikasi.
2. Dengan transaksi `BEGIN` dan `SELECT ... FOR UPDATE`: Request A membuka transaksi dan mengeksekusi `SELECT price_idr, stock_qty FROM products WHERE id = $1 FOR UPDATE`. Klausul `FOR UPDATE` memasang **exclusive row-level lock** pada baris `nm-02`. Ketika Request B menjalankan query `SELECT ... FOR UPDATE` pada baris yang sama, PostgreSQL menahan Request B sampai Request A selesai memanggil `COMMIT` atau `ROLLBACK`. Setelah Request A meng-commit pengurangan stok dari `1` menjadi `0`, barulah kunci dilepas. Request B langsung membaca nilai terbaru `stock_qty = 0` dan langsung menolak checkout secara bersih dengan error stok tidak mencukupi, lalu memanggil `ROLLBACK`.

Selain `SELECT ... FOR UPDATE`, ada pula pola **conditional atomic update** (`UPDATE products SET stock_qty = stock_qty - $1 WHERE id = $2 AND stock_qty >= $1 RETURNING price_idr, stock_qty`). Pola ini sangat ringkas karena hanya membutuhkan satu round-trip SQL untuk mengunci, memeriksa syarat, dan mengurangi stok sekaligus. Namun, pada alur checkout NusaMarket yang juga perlu mengunci dan memvalidasi baris `orders` berdasarkan `idempotency_key` terlebih dahulu, `PgCheckoutRepo` memilih pola eksplisit `BEGIN` → `SELECT orders ... FOR UPDATE` → `SELECT products ... FOR UPDATE` → `UPDATE products` → `INSERT INTO orders` → `COMMIT` agar urutan pemeriksaan mudah diaudit, konsisten, dan langsung membaca `price_idr` server-side dari baris yang sudah terkunci.

Satu detail krusial pada `pg` ketika bekerja dengan transaksi manual adalah **client pinning**. Anda tidak boleh memanggil `pool.query('BEGIN')` lalu `pool.query('SELECT ...')` karena setiap panggilan `pool.query(...)` bebas mengambil koneksi berbeda dari pool. Anda **wajib** meminjam satu koneksi khusus dengan `const client = await this.pool.connect()`, menjalankan seluruh perintah transaksi pada `client` yang sama, memanggil `await client.query('ROLLBACK')` di blok `catch`, dan **selalu** memanggil `client.release()` di blok `finally` agar koneksi kembali ke pool walaupun terjadi error.

### Idempotency key, fingerprint SHA-256, dan deteksi konflik payload (409)

Idempotency berarti operasi mutasi yang sama dapat dikirim berulang kali dan tetap menghasilkan keadaan database serta respons yang identik seolah-olah hanya dieksekusi sekali. Pada transaksi pembayaran seperti QRIS di NusaMarket, header `Idempotency-Key` dibangkitkan oleh klien per niat checkout (umumnya UUID v4) dan dipertahankan selama klien masih me-retry permintaan tersebut.

Akan tetapi, sekadar mencocokkan nilai string `idempotency_key` di tabel `orders` belum cukup aman. Pertimbangkan skenario bug klien atau penyalahgunaan berikut: sebuah permintaan pertama dikirim dengan header `Idempotency-Key: idem-001` untuk membeli `nm-01` sebanyak `3` unit (total `Rp255.000`). Beberapa detik kemudian, akibat bug manajemen state di form atau manipulasi permintaan, header yang sama `idem-001` dikirim lagi, tetapi kali ini payload-nya berubah menjadi `nm-01` sebanyak `1` unit (`Rp85.000`).

Jika server langsung mengembalikan order pertama tanpa memeriksa kesamaan payload, pengguna yang mengira telah memesan `1` unit akan menerima payload QRIS untuk `3` unit — sebuah bug bisnis yang sangat berbahaya. Sebaliknya, jika server membuat order baru, sifat idempotency runtuh.

Solusi standar industri adalah menyimpan **request fingerprint** berupa hash kriptografis SHA-256 dari bentuk payload kanonis yang relevan secara bisnis:

```typescript
// Ilustrasi alur deduplikasi berbasis fingerprint
const fingerprint = computeCheckoutFingerprint({
  productId: input.productId,
  quantity: input.quantity,
});
```

Di dalam `kode/src/server/db/checkout-tx.ts`, `computeCheckoutFingerprint` menserialisasi objek kanonis `{ productId, quantity }` dengan urutan properti deterministik ke JSON lalu menghitung digest SHA-256 dalam format heksadesimal 64 karakter. Ketika baris `orders` dengan `idempotency_key` yang sama sudah ada:

- **Fingerprint sama:** server mengembalikan hasil order yang sudah tersimpan dengan penanda `deduplicated: true` tanpa memotong stok lagi dan tanpa membuat baris order kedua.
- **Fingerprint berbeda:** server melempar `IdempotencyConflictError` yang memiliki properti `readonly status = 409`, sehingga klien tahu pasti bahwa kunci tersebut tidak boleh dipakai ulang untuk payload berbeda.

Perhatikan juga perilaku concurrency pada baris baru yang belum ada di tabel `orders`. Dua request paralel dengan `idempotency_key` **baru** yang identik bisa sama-sama tidak menemukan baris saat `SELECT ... FOR UPDATE`. Di titik inilah constraint `UNIQUE` pada kolom `idempotency_key` di `sql/checkout-schema.sql` bertindak sebagai jaring pengaman terakhir tingkat kernel database: hanya satu transaksi yang berhasil melakukan `INSERT`, sementara transaksi kedua akan gagal karena pelanggaran keunikan (kode error PostgreSQL `23505`) dan melakukan `ROLLBACK`. Di sistem production berskala besar, Anda bahkan dapat menangkap `23505` untuk membaca ulang baris pemenang (atau memakai tabel `idempotency_keys` tersendiri dengan status `IN_PROGRESS` / `COMPLETED`).

```mermaid
flowchart LR
    A["Client Checkout Form"] -->|"POST /api/checkout + Idempotency-Key"| B["Route Handler BFF (Zod)"]
    B --> C["computeCheckoutFingerprint (SHA-256)"]
    C --> D["BEGIN Transaksi di Pool Client"]
    D --> E{"Row orders FOR UPDATE ada?"}
    E -->|"Ada & fingerprint cocok"| F["COMMIT & Return Order (deduplicated: true)"]
    E -->|"Ada & fingerprint beda"| G["ROLLBACK & IdempotencyConflictError (409)"]
    E -->|"Belum ada"| H["SELECT products FOR UPDATE"]
    H --> I{"Stok >= quantity?"}
    I -->|"Tidak"| J["ROLLBACK & Error Stok Kurang"]
    I -->|"Ya"| K["UPDATE stok + INSERT orders + COMMIT"]
```

Diagram di atas memperlihatkan bahwa keamanan transaksi tidak bergantung pada satu lapisan saja. Validasi Zod menjaga bentuk input di tepi HTTP, fingerprint SHA-256 menjaga kesetiaan semantik permintaan, `FOR UPDATE` menjaga urutan akses baris, dan constraint `UNIQUE` serta `CHECK` di PostgreSQL menjaga invarian data meski ada bug di lapisan aplikasi.

### Arsitektur Repository Port: PgCheckoutRepo vs simulator offline in-memory

Salah satu keputusan desain terpenting pada Modul 28 adalah memisahkan kontrak domain (`CheckoutRepository`) dari implementasi penyimpanan konkretnya. Dengan pendekatan ports and adapters yang sederhana ini, kode BFF mendefinisikan satu interface ringkas:

```typescript
export interface CheckoutRepository {
  executeCheckout(input: CheckoutInput): Promise<CheckoutOrderResult>;
}
```

Di balik kontrak yang sama terdapat dua implementasi nyata di direktori `kode/src/server/db/`:

1. **`PgCheckoutRepo` (`src/server/db/pg-checkout-repo.ts`)** — **adapter PostgreSQL nyata** yang menerima instance `Pool` dari paket `pg` (`8.23.1`, lengkap dengan `@types/pg` `8.23.1`). Kelas ini menjalankan transaksi SQL sungguhan (`BEGIN`, `SELECT ... FOR UPDATE`, `UPDATE`, `INSERT`, `COMMIT`, `ROLLBACK`) terhadap skema `sql/checkout-schema.sql`, serta diuji melalui integration test `test/postgres-checkout.integration.spec.ts` menggunakan skrip `pnpm run test:pg` ketika `DATABASE_URL` diisi.
2. **`InMemoryPostgresCheckoutRepo` (`src/server/db/checkout-tx.ts`)** — **simulator offline in-memory** berbasis `Map` yang disediakan khusus untuk menjalankan unit test Vitest secara instan di CI atau laptop pembelajar tanpa mewajibkan container PostgreSQL aktif. Meskipun namanya menyertakan kata `Postgres` untuk mencerminkan perilaku bisnis yang disimulasikannya (deduplikasi, fingerprint SHA-256, `IdempotencyConflictError`, serta validasi stok), kelas ini **bukan** database relasional, tidak memiliki isolasi transaksi antar-proses, dan tidak menyimpan data secara persisten setelah proses Node.js berhenti.

Pemisahan ini memberi dua keuntungan praktis sekaligus. Pertama, pengujian unit bisnis di `pnpm test` tetap selesai dalam hitungan kurang dari satu detik tanpa ketergantungan jaringan atau Docker. Kedua, ketika `DATABASE_URL` diarahkan ke PostgreSQL profile `nextjs` di port `55433`, kontrak perilaku yang sama persis dapat diverifikasi langsung terhadap database sungguhan untuk menangkap hal-hal yang tidak pernah bisa disimulasikan oleh `Map` di memori: sintaks SQL, tipe kolom PostgreSQL, pelanggaran `CHECK`/`UNIQUE`, perilaku `FOR UPDATE`, hingga pengembalian koneksi ke pool.

### Raw SQL (`pg`), Drizzle ORM, dan Prisma ORM: trade-off produksi

Judul modul ini menyebut PostgreSQL sekaligus Drizzle/Prisma karena di dunia nyata tim Next.js sering dihadapkan pada pilihan lapisan akses data. Repository laboratorium `kode/` sengaja memasang driver `pg` (`8.23.1`) secara langsung tanpa ORM agar Anda melihat mekanisme transaksi, parameterisasi `$1/$2`, dan row locking secara transparan tanpa "sihir" abstraksi. Setelah fondasi tersebut jelas, Anda akan lebih bijak memilih alat yang tepat untuk proyek production.

| Aspek | Raw SQL (`pg`) | Drizzle ORM | Prisma ORM |
| :--- | :--- | :--- | :--- |
| Kontrol SQL & Locking | Penuh (`FOR UPDATE`, CTE, partial index, window function) | Sangat tinggi (SQL-like query builder + `for('update')`) | Baik untuk CRUD, sering perlu `$queryRaw` untuk locking khusus |
| Overhead Runtime & Cold Start | Paling ringan (driver JS murni) | Ringan (bundle tipis, ramah edge/serverless) | Lebih berat karena query engine / adapter driver tambahan |
| Keamanan Tipe End-to-End | Manual via interface baris (`QueryResult<OrderRow>`) | Otomatis dari definisi skema TypeScript | Otomatis dari `schema.prisma` lewat codegen |
| Alur Migrasi Skema | File `.sql` manual / tool eksternal (Flyway, Goose, dbmate) | `drizzle-kit generate` & `migrate` berbasis SQL jelas | `prisma migrate dev` / `deploy` terintegrasi matang |
| Kurva Belajar Tim | Butuh disiplin SQL & review manual | Cepat bagi developer yang nyaman dengan SQL | Sangat ramah untuk tim aplikasi yang menyukai API relasional |

Pada proyek Next.js full-stack skala menengah seperti NusaMarket, banyak tim memilih **Drizzle ORM** di atas `pg.Pool` ketika ingin keseimbangan antara type safety otomatis dan visibilitas SQL eksplisit, atau **Prisma ORM** ketika ekosistem tim sudah matang dengan Prisma Migrate dan Studio. Apa pun ORM-nya, prinsip Modul 28 tidak berubah: simpan instance client/pool di singleton `globalThis`, jalankan seluruh pembacaan stok dan pencatatan order dalam satu blok transaksi, dan selalu audit SQL yang dihasilkan ORM untuk memastikan tidak terjadi query `N+1` maupun celah locking.

### Kapan Next.js cukup menjadi BFF penuh vs backend terpisah

Kemudahan menempatkan Route Handlers, Server Actions, dan driver PostgreSQL di satu repository Next.js kerap menggoda tim untuk membangun *semua* kebutuhan backend di sana. Namun, Next.js dioptimalkan sebagai web runtime berorientasi siklus request–response HTTP dan rendering UI. Ia bukan orkestrator proses latar belakang atau platform microservice serbaguna.

| Kriteria | Next.js Full-Stack BFF | Backend Terpisah (NestJS / Spring Boot / ASP.NET Core / Go) |
| :--- | :--- | :--- |
| Komposisi Tim & Domain | 1–2 tim produk, batas domain masih rapat, CRUD + transaksi terukur | Lebih dari 2 tim atau domain lintas departemen yang butuh deploy independen |
| Worker & Antrean | Tugas ringan via cron HTTP, webhook, atau queue eksternal sederhana | Consumer Kafka/RabbitMQ jangka panjang 24/7, rekonsiliasi berat, atau batch PDF besar |
| Konsumen API | Hanya UI web Next.js ini | Dipakai juga oleh aplikasi mobile native (iOS/Android), perangkat POS, atau partner B2B |
| Kepatuhan & Skala Koneksi | Beban koneksi terkendali di balik pool singleton / PgBouncer | Isolasi jaringan ketat antar-zona, audit domain finansial khusus, atau SLA terpisah |

Logika keputusan inilah yang nantinya Anda implementasikan di Latihan 4 (`decideBffVsSeparateBackend`). Selama tim Anda hanya terdiri dari 1–2 skuad produk tanpa aplikasi mobile native dan tanpa worker 24/7, menjadikan Next.js sebagai BFF penuh menghemat biaya koordinasi, mempercepat iterasi fitur, dan mempertahankan satu kontrak TypeScript terpadu dari database hingga komponen React. Begitu salah satu pemicu struktural muncul — misalnya aplikasi mobile native harus memakai API checkout yang sama, atau ada consumer antrean pembayaran yang wajib berjalan terus menerus — pisahkan inti domain transaksi ke backend khusus dan biarkan Next.js kembali menjadi lapisan BFF tipis yang meneruskan permintaan.

### Keamanan BFF, validasi harga server-side, dan integrasi QRIS sandbox

Pada aplikasi e-commerce seperti NusaMarket, ada empat aturan emas yang wajib ditegakkan di batas Route Handler dan DAL:

1. **Jangan pernah mempercayai harga dari client.** Perhatikan `BodySchema` pada `route.ts`: klien hanya mengirim `productId` dan `quantity` (`z.number().int().positive().max(20)`). Harga satuan `price_idr` selalu dibaca langsung dari tabel `products` di dalam transaksi PostgreSQL, lalu `totalIdr` dihitung di server sebagai integer Rupiah (`product.price_idr * input.quantity`). Tidak ada bilangan pecahan floating-point yang boleh menyentuh kalkulasi uang.
2. **Validasi tipe dan batas jumlah secara ketat di tepi HTTP.** Membatasi `quantity` sebagai bilangan bulat positif maksimum `20` mencegah serangan payload negatif (yang bisa "menambah" stok secara curang jika tidak ditolak) serta mencegah integer overflow atau borongan stok tidak wajar.
3. **Pisahkan format internal dan format tampilan.** Di PostgreSQL, nilai uang disimpan sebagai `INTEGER` (Rupiah utuh, atau `BIGINT` jika nilai order berpotensi melampaui ~2,1 miliar rupiah), dan waktu pembuatan order disimpan sebagai `TIMESTAMPTZ` dalam UTC (`TZ: UTC` pada container `infra/`). Pemformatan menjadi string `"Rp170.000"` memakai `Intl.NumberFormat('id-ID', ...)` maupun konversi zona waktu ke `Asia/Jakarta` (WIB), `Asia/Makassar` (WITA), atau `Asia/Jayapura` (WIT) hanya dilakukan di lapisan presentasi.
4. **Minimalkan kebocoran detail internal dan patuhi prinsip [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).** Jangan pernah memasukkan stack trace SQL, kredensial `DATABASE_URL`, atau data pribadi sensitif ke respons HTTP maupun log publik. Di dalam Route Handler `kode/src/app/api/checkout/route.ts`, hanya `host` dari URL pool (`new URL(pool.connectionString).host`) yang diekspos untuk keperluan verifikasi lab lokal — di production, bahkan metadata host database internal pun sebaiknya tidak dikembalikan ke browser.

### Legacy Bridge Note

Saat bekerja di codebase enterprise Next.js generasi sebelumnya, Anda hampir pasti akan menemukan kombinasi pola legacy berikut yang perlu dimigrasikan secara bertahap tanpa menghentikan layanan:

- **Pages Router (`pages/api/*.ts`) dan `getServerSideProps` API proxy lama:** Di arsitektur lama, endpoint BFF ditulis di `pages/api/checkout.ts` dengan objek `(req: NextApiRequest, res: NextApiResponse)` khas Node.js, sedangkan data halaman di-fetch lewat `getServerSideProps` yang memanggil database atau mem-proxy API lain tanpa batas `"server-only"`. Di App Router Next.js 16.5, endpoint HTTP pindah ke Route Handler Web Standard (`src/app/api/checkout/route.ts` memakai `NextRequest` / `NextResponse`), sedangkan pembacaan data halaman langsung memanggil modul DAL `"server-only"` dari Server Component.
- **Koneksi database tanpa singleton pool di mode dev/serverless:** Pola klasik `const prisma = new PrismaClient()` atau `const pool = new Pool()` di top-level modul tanpa guard `globalThis` sangat sering menimbulkan error batas koneksi saat developer melakukan HMR maupun saat scaling horizontal. Membungkusnya di `pool-singleton.ts` adalah perbaikan pertama dengan risiko terendah dan dampak paling besar.
- **`middleware.ts` lama dibanding `proxy.ts`:** Aplikasi legacy kerap menaruh pengecekan sesi atau bahkan upaya koneksi database langsung di `middleware.ts`. Sejak Next.js 16, konvensi tersebut digantikan oleh [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) yang khusus menangani redirect optimistik, rewrite, dan header keamanan seperti CSP nonce — sementara transaksi PostgreSQL dan verifikasi otorisasi ulang tetap tinggal di DAL dan Route Handler pada Node.js runtime.
- **Metadata manual `next-seo` atau `next/head` di halaman checkout/katalog:** Pada proyek Pages Router lama, banyak halaman transaksi dan katalog yang mencampur logika data fetching `getServerSideProps` dengan tag `<Head>` manual atau `next-seo`. Saat memodernisasi ke App Router, pindahkan metadata ke API `metadata` / `generateMetadata` di `layout.tsx` atau `page.tsx` dan pastikan halaman checkout sensitif disetel `robots: { index: false }` sementara katalog publik tetap SEO-optimal.

## Praktik

Pada bagian praktik ini, kita membedah seluruh berkas nyata di folder `./kode/` dan memahami alasan desain setiap barisnya.

### Langkah 1 · Meninjau dependensi dan menyiapkan PostgreSQL opsional

Paket `kode/package.json` **sudah memasang** driver PostgreSQL `pg` (`8.23.1`) beserta definisi tipenya `@types/pg` (`8.23.1`), serta menyediakan skrip khusus `test:pg` untuk menjalankan integration test PostgreSQL nyata secara terpisah dari unit test offline.

```json
// File: package.json
{
  "name": "nusamarket-m28-bff-postgres-orm",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:pg": "vitest run test/postgres-checkout.integration.spec.ts"
  },
  "dependencies": {
    "next": "16.5.1",
    "pg": "8.23.1",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "zod": "4.6.7"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@types/node": "22.15.3",
    "@types/pg": "8.23.1",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "jsdom": "31.3.0",
    "typescript": "7.0.2",
    "vitest": "5.1.2"
  }
}
```

Jika Anda ingin menguji adapter PostgreSQL nyata menggunakan infrastruktur lokal opsional dari repo ini, jalankan profile `nextjs` pada `infra/docker-compose.yml` dari root repository. Service `postgres` berjalan pada image `pgvector/pgvector:0.8.7-pg19-trixie`, database `nusamarket`, zona waktu `TZ: UTC`, dan port host `55433` agar tidak bentrok dengan PostgreSQL lokal lain di port `5432`.

```powershell
# Jalankan dari root repo frontend-engineering-handbook (opsional untuk test:pg)
docker compose -f infra/docker-compose.yml --profile nextjs up -d
```

### Langkah 2 · Merancang skema DDL PostgreSQL

Skema `sql/checkout-schema.sql` menanamkan aturan integritas data langsung di level database. Kolom `price_idr` dan `stock_qty` dijaga constraint `CHECK`, `idempotency_key` dijaga `UNIQUE`, dan `request_fingerprint` wajib diisi (`NOT NULL`) untuk menyimpan hash SHA-256 payload. Seed awal memakai `ON CONFLICT (id) DO NOTHING` sehingga skrip bersifat idempoten dan aman dijalankan ulang setiap suite test dimulai.

```sql
-- File: sql/checkout-schema.sql
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  price_idr INTEGER NOT NULL CHECK (price_idr > 0),
  stock_qty INTEGER NOT NULL CHECK (stock_qty >= 0)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  request_fingerprint TEXT NOT NULL,
  product_id TEXT NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  total_idr INTEGER NOT NULL CHECK (total_idr > 0),
  qris_payload TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO products (id, price_idr, stock_qty) VALUES
  ('nm-01', 85000, 10),
  ('nm-02', 420000, 4)
ON CONFLICT (id) DO NOTHING;
```

Perhatikan tipe `TIMESTAMPTZ` dengan `DEFAULT NOW()` pada `created_at`: seluruh catatan waktu order disimpan dalam UTC yang bebas ambiguitas saat aplikasi melayani pembeli di WIB, WITA, maupun WIT.

### Langkah 3 · Mengonfigurasi singleton pool di `globalThis`

Berkas `src/server/db/pool-singleton.ts` memusatkan pembacaan `DATABASE_URL` dan `DB_MAX_CONNECTIONS` dengan nilai default port `55433` milik `infra/`. Penjaga `globalForDb.__nusaMarketPool` memastikan pemanggilan berulang mengembalikan referensi objek yang identik.

```typescript
// File: src/server/db/pool-singleton.ts

export interface DbPoolConfig {
  connectionString: string;
  maxConnections: number;
}

const DEFAULT_LOCAL_POSTGRES =
  'postgres://postgres:postgres@localhost:55433/nusamarket';

const globalForDb = globalThis as typeof globalThis & {
  __nusaMarketPool?: DbPoolConfig;
};

export function getDbPoolConfig(
  env: Record<string, string | undefined> = process.env
): DbPoolConfig {
  if (!globalForDb.__nusaMarketPool) {
    globalForDb.__nusaMarketPool = {
      connectionString: env.DATABASE_URL?.trim() || DEFAULT_LOCAL_POSTGRES,
      maxConnections: Number(env.DB_MAX_CONNECTIONS ?? '10'),
    };
  }
  return globalForDb.__nusaMarketPool;
}
```

### Langkah 4 · Mendefinisikan kontrak, fingerprint SHA-256, dan simulator offline in-memory

Berkas `src/server/db/checkout-tx.ts` berisi empat elemen penting: tipe kontrak (`CheckoutInput`, `CheckoutOrderResult`, `CheckoutRepository`), error terstruktur `IdempotencyConflictError` berstatus `409`, helper kanonis `computeCheckoutFingerprint` berbasis `node:crypto` SHA-256, serta `InMemoryPostgresCheckoutRepo` yang secara eksplisit berperan sebagai **simulator offline in-memory** untuk unit test tanpa PostgreSQL aktif.

```typescript
// File: src/server/db/checkout-tx.ts
import { createHash } from 'node:crypto';

export interface CheckoutInput {
  idempotencyKey: string;
  productId: string;
  quantity: number;
}

export interface CheckoutOrderResult {
  orderId: string;
  productId: string;
  quantity: number;
  totalIdr: number;
  qrisPayload: string;
  deduplicated: boolean;
}

export interface CheckoutRepository {
  executeCheckout(input: CheckoutInput): Promise<CheckoutOrderResult>;
}

export class IdempotencyConflictError extends Error {
  readonly status = 409;

  constructor(message: string) {
    super(message);
    this.name = 'IdempotencyConflictError';
  }
}

export function computeCheckoutFingerprint(input: Pick<CheckoutInput, 'productId' | 'quantity'>): string {
  const canonical = JSON.stringify({
    productId: input.productId,
    quantity: input.quantity,
  });
  return createHash('sha256').update(canonical).digest('hex');
}

interface StoredIdempotencyRecord {
  readonly fingerprint: string;
  readonly result: CheckoutOrderResult;
}

/**
 * Simulator offline in-memory untuk unit test tanpa database PostgreSQL aktif.
 * Untuk adapter PostgreSQL nyata, gunakan `PgCheckoutRepo` di `src/server/db/pg-checkout-repo.ts`
 * bersama skema `sql/checkout-schema.sql`.
 */
export class InMemoryPostgresCheckoutRepo implements CheckoutRepository {
  private readonly stock = new Map<string, { priceIdr: number; qty: number }>([
    ['nm-01', { priceIdr: 85000, qty: 10 }],
    ['nm-02', { priceIdr: 420000, qty: 4 }],
  ]);
  private readonly idempotencyStore = new Map<string, StoredIdempotencyRecord>();

  async executeCheckout(input: CheckoutInput): Promise<CheckoutOrderResult> {
    const fingerprint = computeCheckoutFingerprint(input);
    const existing = this.idempotencyStore.get(input.idempotencyKey);
    if (existing) {
      if (existing.fingerprint !== fingerprint) {
        throw new IdempotencyConflictError(
          `Idempotency-Key '${input.idempotencyKey}' sudah digunakan untuk payload berbeda (409 Conflict).`,
        );
      }
      return { ...existing.result, deduplicated: true };
    }

    const item = this.stock.get(input.productId);
    if (!item) {
      throw new Error(`Produk tidak ditemukan: ${input.productId}`);
    }
    if (input.quantity <= 0 || item.qty < input.quantity) {
      throw new Error(`Stok tidak mencukupi untuk ${input.productId}`);
    }

    item.qty -= input.quantity;
    const totalIdr = item.priceIdr * input.quantity;
    const created: CheckoutOrderResult = {
      orderId: `ORD-${this.idempotencyStore.size + 101}`,
      productId: input.productId,
      quantity: input.quantity,
      totalIdr,
      qrisPayload: `00020101021226NUSA520454995406${totalIdr}`,
      deduplicated: false,
    };
    this.idempotencyStore.set(input.idempotencyKey, {
      fingerprint,
      result: created,
    });
    return created;
  }

  getStock(productId: string): number {
    return this.stock.get(productId)?.qty ?? 0;
  }
}
```

### Langkah 5 · Mengimplementasikan adapter PostgreSQL nyata `PgCheckoutRepo`

Berkas `src/server/db/pg-checkout-repo.ts` adalah implementasi produksi sesungguhnya dari kontrak `CheckoutRepository`. Perhatikan urutan operasi yang disiplin:

1. Validasi cepat `input.quantity <= 0` sebelum meminjam koneksi pool, sehingga input sampah tidak membebani PostgreSQL.
2. Hitung fingerprint SHA-256 dan pin satu `client` melalui `this.pool.connect()`.
3. Jalankan `BEGIN`, lalu kunci dan cek baris `orders` dengan `WHERE idempotency_key = $1 FOR UPDATE`. Jika ada dan fingerprint berbeda, lempar `IdempotencyConflictError` yang langsung memicu `ROLLBACK` di blok `catch`. Jika cocok, lakukan `COMMIT` dan kembalikan `deduplicated: true`.
4. Kunci baris produk via `SELECT price_idr, stock_qty FROM products WHERE id = $1 FOR UPDATE`. Validasi keberadaan produk dan kecukupan stok.
5. Kurangi stok (`UPDATE`), buat ID order unik (`randomUUID()`), hitung `totalIdr` di server dari `product.price_idr`, simpan order (`INSERT`), lalu `COMMIT`.
6. Selalu jalankan `client.release()` pada blok `finally` agar pool tidak pernah bocor.

```typescript
// File: src/server/db/pg-checkout-repo.ts
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import {
  type CheckoutInput,
  type CheckoutOrderResult,
  type CheckoutRepository,
  computeCheckoutFingerprint,
  IdempotencyConflictError,
} from './checkout-tx';

interface OrderRow {
  id: string;
  request_fingerprint: string;
  product_id: string;
  quantity: number;
  total_idr: number;
  qris_payload: string;
}

interface ProductRow {
  price_idr: number;
  stock_qty: number;
}

export class PgCheckoutRepo implements CheckoutRepository {
  constructor(private readonly pool: Pool) {}

  async executeCheckout(input: CheckoutInput): Promise<CheckoutOrderResult> {
    if (input.quantity <= 0) {
      throw new Error(`Kuantitas checkout harus positif untuk ${input.productId}`);
    }

    const fingerprint = computeCheckoutFingerprint(input);
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      const existingRes = await client.query<OrderRow>(
        `SELECT id, request_fingerprint, product_id, quantity, total_idr, qris_payload
         FROM orders
         WHERE idempotency_key = $1
         FOR UPDATE`,
        [input.idempotencyKey],
      );
      const existing = existingRes.rows[0];
      if (existing) {
        if (existing.request_fingerprint !== fingerprint) {
          throw new IdempotencyConflictError(
            `Idempotency-Key '${input.idempotencyKey}' sudah digunakan untuk payload berbeda (409 Conflict).`,
          );
        }
        await client.query('COMMIT');
        return {
          orderId: existing.id,
          productId: existing.product_id,
          quantity: existing.quantity,
          totalIdr: existing.total_idr,
          qrisPayload: existing.qris_payload,
          deduplicated: true,
        };
      }

      const productRes = await client.query<ProductRow>(
        `SELECT price_idr, stock_qty
         FROM products
         WHERE id = $1
         FOR UPDATE`,
        [input.productId],
      );
      const product = productRes.rows[0];
      if (!product) {
        throw new Error(`Produk tidak ditemukan: ${input.productId}`);
      }
      if (product.stock_qty < input.quantity) {
        throw new Error(`Stok tidak mencukupi untuk ${input.productId}`);
      }

      await client.query(
        `UPDATE products
         SET stock_qty = stock_qty - $1
         WHERE id = $2`,
        [input.quantity, input.productId],
      );

      const orderId = `ORD-${randomUUID().slice(0, 8).toUpperCase()}`;
      const totalIdr = product.price_idr * input.quantity;
      const qrisPayload = `00020101021226NUSA520454995406${totalIdr}`;

      await client.query(
        `INSERT INTO orders (
           id, idempotency_key, request_fingerprint, product_id, quantity, total_idr, qris_payload
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [orderId, input.idempotencyKey, fingerprint, input.productId, input.quantity, totalIdr, qrisPayload],
      );

      await client.query('COMMIT');
      return {
        orderId,
        productId: input.productId,
        quantity: input.quantity,
        totalIdr,
        qrisPayload,
        deduplicated: false,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
```

### Langkah 6 · Menghubungkan Route Handler BFF `/api/checkout`

Berkas `src/app/api/checkout/route.ts` memvalidasi keberadaan header `Idempotency-Key`, mem-parse JSON secara defensif, dan memeriksa struktur payload dengan skema Zod. Pada lab offline ini, `defaultRepo` diinstansiasi memakai simulator offline in-memory `InMemoryPostgresCheckoutRepo` agar `next build` dan unit test Vitest berjalan tanpa container database aktif; ketika men-deploy dengan PostgreSQL nyata, gantilah komposisi tersebut dengan `new PgCheckoutRepo(sharedPool)` dan petakan tiap kelas error secara presisi (`IdempotencyConflictError` ke `409`, produk tidak ditemukan ke `404`, error tak terduga ke `500`).

```typescript
// File: src/app/api/checkout/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { InMemoryPostgresCheckoutRepo } from '@/server/db/checkout-tx';
import { getDbPoolConfig } from '@/server/db/pool-singleton';

const BodySchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive().max(20),
});

const defaultRepo = new InMemoryPostgresCheckoutRepo();

export async function POST(request: NextRequest) {
  const idempotencyKey = request.headers.get('idempotency-key')?.trim();
  if (!idempotencyKey) {
    return NextResponse.json(
      { error: 'Header Idempotency-Key wajib disertakan.' },
      { status: 400 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Body JSON tidak valid.' }, { status: 400 });
  }

  const parsed = BodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Payload checkout tidak valid.' },
      { status: 400 }
    );
  }

  try {
    const pool = getDbPoolConfig();
    const order = await defaultRepo.executeCheckout({
      idempotencyKey,
      productId: parsed.data.productId,
      quantity: parsed.data.quantity,
    });
    return NextResponse.json(
      { order, poolTarget: new URL(pool.connectionString).host },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Checkout gagal.';
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
```

### Langkah 7 · Unit test offline dan integration test PostgreSQL nyata

Suite pengujian dibagi menjadi dua berkas dengan tujuan yang jelas. Pertama, `test/bff-postgres-tx.test.ts` menguji singleton pool, deduplikasi idempotency, penolakan `409 Conflict` saat payload berubah, penolakan stok kurang, dan validasi Route Handler memakai simulator offline in-memory (`InMemoryPostgresCheckoutRepo`).

```typescript
// File: test/bff-postgres-tx.test.ts
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { InMemoryPostgresCheckoutRepo } from '../src/server/db/checkout-tx';
import { getDbPoolConfig } from '../src/server/db/pool-singleton';
import { POST as checkoutPost } from '../src/app/api/checkout/route';

describe('Modul 28 — BFF PostgreSQL, Singleton Pool & Transaksi Idempoten', () => {
  it('mengembalikan instance singleton pool yang sama dan default port 55433 infra', () => {
    const first = getDbPoolConfig();
    const second = getDbPoolConfig();
    expect(first).toBe(second);
    expect(first.connectionString).toContain('55433');
  });

  it('mendeduplikasi transaksi berdasarkan idempotencyKey tanpa memotong stok dua kali', async () => {
    const repo = new InMemoryPostgresCheckoutRepo();
    const first = await repo.executeCheckout({
      idempotencyKey: 'idem-001',
      productId: 'nm-01',
      quantity: 3,
    });
    const replay = await repo.executeCheckout({
      idempotencyKey: 'idem-001',
      productId: 'nm-01',
      quantity: 3,
    });

    expect(first.deduplicated).toBe(false);
    expect(replay.deduplicated).toBe(true);
    expect(replay.orderId).toBe(first.orderId);
    expect(repo.getStock('nm-01')).toBe(7);

    await expect(
      repo.executeCheckout({
        idempotencyKey: 'idem-001',
        productId: 'nm-01',
        quantity: 1,
      })
    ).rejects.toThrow(/409 Conflict/);

    await expect(
      repo.executeCheckout({
        idempotencyKey: 'idem-002',
        productId: 'nm-01',
        quantity: 99,
      })
    ).rejects.toThrow(/Stok tidak mencukupi/);
  });

  it('endpoint POST /api/checkout mengembalikan 409 jika idempotency-key dipakai ulang dengan payload berbeda', async () => {
    const firstReq = new NextRequest('https://nusamarket.test/api/checkout', {
      method: 'POST',
      headers: { 'idempotency-key': 'conflict-check-01' },
      body: JSON.stringify({ productId: 'nm-01', quantity: 1 }),
    });
    expect((await checkoutPost(firstReq)).status).toBe(200);

    const mismatchReq = new NextRequest('https://nusamarket.test/api/checkout', {
      method: 'POST',
      headers: { 'idempotency-key': 'conflict-check-01' },
      body: JSON.stringify({ productId: 'nm-01', quantity: 2 }),
    });
    expect((await checkoutPost(mismatchReq)).status).toBe(409);
  });

  it('endpoint POST /api/checkout memvalidasi Idempotency-Key dan mengembalikan QRIS payload', async () => {
    const missingKey = new NextRequest('https://nusamarket.test/api/checkout', {
      method: 'POST',
      body: JSON.stringify({ productId: 'nm-01', quantity: 1 }),
    });
    expect((await checkoutPost(missingKey)).status).toBe(400);

    const validReq = new NextRequest('https://nusamarket.test/api/checkout', {
      method: 'POST',
      headers: { 'idempotency-key': 'qris-101' },
      body: JSON.stringify({ productId: 'nm-01', quantity: 2 }),
    });
    const res = await checkoutPost(validReq);
    const json = (await res.json()) as { order: { totalIdr: number; qrisPayload: string } };
    expect(res.status).toBe(200);
    expect(json.order.totalIdr).toBe(170000);
    expect(json.order.qrisPayload).toContain('NUSA');
  });
});
```

Kedua, `test/postgres-checkout.integration.spec.ts` menggunakan `describe.runIf(Boolean(databaseUrl))`. Ketika `DATABASE_URL` kosong, [Vitest](../../../05-lampiran/glosarium.md#vitest) melewatinya secara bersih tanpa error. Begitu `DATABASE_URL` diarahkan ke PostgreSQL aktif, suite ini menerapkan `sql/checkout-schema.sql`, mereset stok sebelum tiap kasus uji, dan memverifikasi `PgCheckoutRepo` terhadap server PostgreSQL sungguhan.

```typescript
// File: test/postgres-checkout.integration.spec.ts
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { IdempotencyConflictError } from '../src/server/db/checkout-tx';
import { PgCheckoutRepo } from '../src/server/db/pg-checkout-repo';

const databaseUrl = process.env.DATABASE_URL;

describe.runIf(Boolean(databaseUrl))(
  'Modul 28 — Integrasi PostgreSQL nyata (PgCheckoutRepo)',
  () => {
    let pool: Pool;
    let repo: PgCheckoutRepo;

    beforeAll(async () => {
      pool = new Pool({ connectionString: databaseUrl });
      repo = new PgCheckoutRepo(pool);
      const schemaSql = await readFile(
        join(process.cwd(), 'sql', 'checkout-schema.sql'),
        'utf8',
      );
      await pool.query(schemaSql);
    });

    beforeEach(async () => {
      await pool.query('TRUNCATE TABLE orders');
      await pool.query(`UPDATE products SET stock_qty = 10 WHERE id = 'nm-01'`);
      await pool.query(`UPDATE products SET stock_qty = 4 WHERE id = 'nm-02'`);
    });

    afterAll(async () => {
      await pool.end();
    });

    it('menjalankan deduplikasi idempotency, menolak payload berbeda (409), dan mencegah oversell', async () => {
      const first = await repo.executeCheckout({
        idempotencyKey: 'pg-idem-01',
        productId: 'nm-01',
        quantity: 3,
      });
      const replay = await repo.executeCheckout({
        idempotencyKey: 'pg-idem-01',
        productId: 'nm-01',
        quantity: 3,
      });
      expect(first.deduplicated).toBe(false);
      expect(replay.deduplicated).toBe(true);
      expect(replay.orderId).toBe(first.orderId);

      await expect(
        repo.executeCheckout({
          idempotencyKey: 'pg-idem-01',
          productId: 'nm-01',
          quantity: 5,
        }),
      ).rejects.toBeInstanceOf(IdempotencyConflictError);

      const stockRes = await pool.query<{ stock_qty: number }>(
        `SELECT stock_qty FROM products WHERE id = 'nm-01'`,
      );
      expect(stockRes.rows[0]?.stock_qty).toBe(7);
    });
  },
);
```

### Menjalankan dan menguji

Masuk ke folder `kode/` lalu jalankan instalasi, unit test offline, serta skrip verifikasi lengkap `uji.ps1` di PowerShell:

```powershell
Set-Location 02-nextjs/bagian-6-integrasi-dan-topik-khusus/28-nextjs-sebagai-bff-penuh-postgresql-dan-orm/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan pada eksekusi tanpa `DATABASE_URL` (`test:pg` dilewati otomatis dan seluruh 7 pemeriksaan `uji.ps1` lulus):

```text
 Test Files  1 passed | 1 skipped (2)
      Tests  4 passed | 1 skipped (5)

=== Menguji Modul 28 Next.js · BFF PostgreSQL, Pool Singleton & Transaksi QRIS ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Singleton pool PostgreSQL & transaksi checkout idempotent terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 28 Next.js).
```

Untuk mengaktifkan pengujian integrasi PostgreSQL nyata (setelah `docker compose -f infra/docker-compose.yml --profile nextjs up -d` berjalan), atur `DATABASE_URL` pada sesi PowerShell Anda lalu jalankan `pnpm run test:pg`:

```powershell
$env:DATABASE_URL = 'postgres://postgres:postgres@localhost:55433/nusamarket'
pnpm run test:pg
```

Hasil yang diharapkan ketika PostgreSQL aktif:

```text
 Test Files  1 passed (1)
      Tests  1 passed (1)
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu gunakan `SELECT ... FOR UPDATE` (atau `UPDATE ... WHERE stock_qty >= $qty`) di dalam satu transaksi SQL atomik yang diikat ke satu `PoolClient`, simpan hash SHA-256 payload untuk mendeteksi reuse `Idempotency-Key` yang tidak sah (`409 Conflict`), dan hitung anggaran total koneksi (`jumlah replica × max pool`) di bawah kapasitas `max_connections` PostgreSQL atau letakkan PgBouncer di depannya.

Beberapa praktik standar tim profesional saat mengoperasikan Next.js BFF dengan PostgreSQL:

- **Tentukan batas timeout koneksi dan statement.** Atur `connectionTimeoutMillis` (misalnya `5000 ms`), `idleTimeoutMillis` (`30000 ms`), dan `statement_timeout` di sisi PostgreSQL agar satu query yang tersendat tidak menahan seluruh koneksi pool hingga menyebabkan cascading outage di halaman SSR lain.
- **Patuhi urutan penguncian (lock ordering) yang konsisten.** Apabila sebuah transaksi mengunci beberapa baris produk sekaligus (multi-item cart checkout), urutkan daftar `productId` secara leksikografis sebelum menjalankan `SELECT ... FOR UPDATE`. Urutan yang konsisten menghilangkan risiko deadlock klasik ketika Pembeli A membeli `[nm-01, nm-02]` sementara Pembeli B membeli `[nm-02, nm-01]`.
- **Gunakan parameterized query tanpa terkecuali.** Baik `PgCheckoutRepo` (`$1`, `$2`, ...) maupun query builder Drizzle/Prisma memisahkan struktur perintah SQL dari nilai input pengguna untuk mencegah SQL injection secara menyeluruh.
- **Petakan error domain ke kode status HTTP yang akurat memakai [Problem Details (RFC 9457)](../../../05-lampiran/glosarium.md#problem-details).** Berbeda dari contoh ringkas di lab yang mengembalikan `409` untuk semua error dari blok `catch`, handler production wajib membedakan `IdempotencyConflictError` (`409 Conflict`), produk tidak ditemukan (`404 Not Found`), stok habis (`409` atau `422`), validasi input (`400 Bad Request`), dan kegagalan koneksi database (`500 Internal Server Error` tanpa membocorkan detail SQL).
- **Tambahkan batas waktu retensi dan scope kunci idempotency.** Pada aplikasi multi-pengguna, gabungkan `(user_id, idempotency_key)` sebagai kunci unik komposit agar satu pengguna tidak bisa menebak atau menabrak kunci pengguna lain, lalu jalankan pembersihan berkala (misalnya TTL 24–72 jam) untuk menjaga ukuran indeks tetap ramping.
- **Gunakan integer Rupiah dan UTC `TIMESTAMPTZ` secara disiplin.** Simpan seluruh harga sebagai integer (`price_idr`, `total_idr`) dan format hanya di UI dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`. Simpan timestamp dalam UTC dan konversi ke `Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura` sesuai profil pengguna.
- **Instrumentasi observabilitas dengan [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry).** Pasang span pada pemanggilan `executeCheckout` (catat `orderId`, `productId`, `deduplicated`, dan durasi transaksi — **tanpa** mencatat token pembayaran mentah atau PII pengguna) agar bottleneck lock contention segera terlihat di dashboard latency `p95`/`p99`.
- **Terapkan graceful shutdown di container.** Dengarkan sinyal `SIGTERM` pada deployment container untuk memanggil `pool.end()` setelah request HTTP aktif selesai, sehingga PostgreSQL tidak dibanjiri koneksi zombie setiap kali rilis baru di-deploy.

## Kesalahan umum (anti-pattern)

### 1. Memeriksa stok dan mengurangi stok di dua query terpisah tanpa transaksi

```typescript
// File: src/server/db/checkout-tx.ts (salah)
// Pseudo-code, tidak untuk dijalankan
const res = await pool.query('SELECT stock_qty FROM products WHERE id = $1', [productId]);
if (res.rows[0].stock_qty < quantity) {
  throw new Error('Stok tidak mencukupi');
}
await pool.query('UPDATE products SET stock_qty = stock_qty - $1 WHERE id = $2', [quantity, productId]);
```

Akibatnya: dua request paralel dapat sama-sama membaca `stock_qty = 1` sebelum salah satu sempat menjalankan `UPDATE`, sehingga keduanya lolos dan memicu overselling.

```typescript
// File: src/server/db/pg-checkout-repo.ts (benar)
const client = await pool.connect();
try {
  await client.query('BEGIN');
  const productRes = await client.query(
    'SELECT price_idr, stock_qty FROM products WHERE id = $1 FOR UPDATE',
    [productId],
  );
  if (!productRes.rows[0] || productRes.rows[0].stock_qty < quantity) {
    throw new Error(`Stok tidak mencukupi untuk ${productId}`);
  }
  await client.query(
    'UPDATE products SET stock_qty = stock_qty - $1 WHERE id = $2',
    [quantity, productId],
  );
  await client.query('COMMIT');
} catch (err) {
  await client.query('ROLLBACK');
  throw err;
} finally {
  client.release();
}
```

### 2. Memakai `pool.query(...)` langsung untuk menjalankan `BEGIN` dan `COMMIT`

```typescript
// File: src/server/db/pg-checkout-repo.ts (salah)
// Pseudo-code, tidak untuk dijalankan
await pool.query('BEGIN');
await pool.query('SELECT stock_qty FROM products WHERE id = $1 FOR UPDATE', [productId]);
await pool.query('UPDATE products SET stock_qty = stock_qty - $1 WHERE id = $2', [quantity, productId]);
await pool.query('COMMIT');
```

Akibatnya: setiap pemanggilan `pool.query` berpotensi memakai koneksi TCP yang berbeda dari pool. `BEGIN`, `FOR UPDATE`, `UPDATE`, dan `COMMIT` berakhir berjalan di transaksi yang terpisah-pisah, sehingga lock tidak pernah berlaku dan rollback gagal total.

```typescript
// File: src/server/db/pg-checkout-repo.ts (benar)
const client = await pool.connect();
try {
  await client.query('BEGIN');
  // seluruh query transaksi wajib lewat variabel client yang sama
  await client.query('COMMIT');
} catch (err) {
  await client.query('ROLLBACK');
  throw err;
} finally {
  client.release();
}
```

### 3. Mengabaikan fingerprint payload saat mendeduplikasi `Idempotency-Key`

```typescript
// File: src/server/db/pg-checkout-repo.ts (salah)
// Pseudo-code, tidak untuk dijalankan
const existing = await client.query('SELECT * FROM orders WHERE idempotency_key = $1', [key]);
if (existing.rows[0]) {
  return existing.rows[0]; // Berbahaya: payload baru tidak pernah dibandingkan
}
```

Akibatnya: ketika kunci idempotency yang sama dipakai ulang dengan `productId` atau `quantity` berbeda akibat bug form atau serangan replay, server secara diam-diam mengembalikan QRIS dengan nominal pesanan lama yang salah.

```typescript
// File: src/server/db/pg-checkout-repo.ts (benar)
const existing = existingRes.rows[0];
if (existing) {
  if (existing.request_fingerprint !== fingerprint) {
    throw new IdempotencyConflictError(
      `Idempotency-Key '${input.idempotencyKey}' sudah digunakan untuk payload berbeda (409 Conflict).`,
    );
  }
  await client.query('COMMIT');
  return {
    orderId: existing.id,
    productId: existing.product_id,
    quantity: existing.quantity,
    totalIdr: existing.total_idr,
    qrisPayload: existing.qris_payload,
    deduplicated: true,
  };
}
```

### 4. Membuat instance `Pool` atau `PrismaClient` baru di tingkat modul tanpa `globalThis`

```typescript
// File: src/server/db/pool-singleton.ts (salah)
// Pseudo-code, tidak untuk dijalankan
import { Pool } from 'pg';

export const dbPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
});
```

Akibatnya: pada sesi development `next dev`, setiap kali file yang mengimpor modul ini mengalami HMR, pool baru tercipta sementara pool lama tetap membuka koneksi idle hingga server PostgreSQL menolak koneksi baru.

```typescript
// File: src/server/db/pool-singleton.ts (benar)
import { Pool } from 'pg';

const globalForPg = globalThis as typeof globalThis & {
  __nusaMarketPgPool?: Pool;
};

export function getDbPool(): Pool {
  if (!globalForPg.__nusaMarketPgPool) {
    globalForPg.__nusaMarketPgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.DB_MAX_CONNECTIONS ?? '10'),
    });
  }
  return globalForPg.__nusaMarketPgPool;
}
```

> [!WARNING]
> **Jebakan:** Mengecek stok dengan `SELECT stock` lalu menguranginya di query terpisah tanpa transaksi — atau lupa memanggil `client.release()` di blok `finally` saat error terjadi — adalah dua penyebab insiden produksi paling sering di BFF PostgreSQL. Yang pertama merusak integritas stok saat trafik tinggi, sementara yang kedua menguras pool koneksi secara perlahan hingga seluruh endpoint aplikasi macet menunggu koneksi kosong.

## Di dunia nyata

Pada skenario e-commerce ritel lokal seperti **NusaMarket** (`*.nusamarket.test`), fase awal produk hampir selalu dijalankan oleh tim ramping berisi satu hingga dua skuad produk. Memakai Next.js sebagai BFF penuh dengan PostgreSQL memungkinkan tim meluncurkan katalog SSR cepat, artikel editorial, dan transaksi QRIS sandbox dalam satu siklus CI/CD tanpa biaya infrastruktur microservice prematur.

Saat kampanye akhir bulan berlangsung — misalnya penjualan terbatas 50 paket kopi specialty seharga Rp170.000 (`new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(170000)`) — lonjakan akses terjadi dalam jendela dua menit pertama. Di sisi UI, timestamp pembuatan order yang datang dari PostgreSQL dalam format UTC ISO-8601 seperti `2026-12-23T04:55:00.000Z` diformat menjadi `23 Des 2026, 11.55` untuk pembeli di Surabaya (`Asia/Jakarta`), `12.55` di Makassar (`Asia/Makassar`), dan `13.55` di Jayapura (`Asia/Jayapura`). Sementara di belakang layar, banyak pembeli menekan tombol bayar ulang saat koneksi seluler beralih dari 4G ke 3G di area perkantoran atau commuter line.

Di sinilah kombinasi transaksi `FOR UPDATE` dan `Idempotency-Key` ber-fingerprint SHA-256 membuktikan nilainya. Seluruh request retry identik mengembalikan `orderId` serta `qrisPayload` yang sama dengan `deduplicated: true` tanpa pernah memicu tagihan ganda. Jika terjadi tabrakan antara dua pembeli pada unit terakhir, hanya satu transaksi yang berhasil melakukan `COMMIT` sementara transaksi kedua mendapat penolakan stok yang bersih tanpa mengacaukan saldo gudang.

Setahun kemudian, ketika bisnis tumbuh dan tim manajemen meminta aplikasi mobile native iOS/Android serta worker rekonsiliasi settlement QRIS otomatis yang berjalan 24/7, matriks keputusan arsitektur berubah. Tim tidak perlu membuang lapisan BFF Next.js yang sudah ada; karena logika checkout sejak awal dipisahkan di balik kontrak `CheckoutRepository`, tim dapat mengekstrak `PgCheckoutRepo` dan skema PostgreSQL-nya ke layanan backend terpisah (misalnya NestJS, Go, atau ASP.NET Core), lalu mengganti adapter di Next.js menjadi HTTP client ke layanan tersebut.

## Latihan

Seluruh berkas latihan berada di folder `./kode/` dan referensi solusinya tersedia di `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Anda dapat memverifikasi setiap latihan secara mandiri dengan menjalankan `pnpm test` di dalam folder solusi terkait.

1. **`[Dasar]` Latihan 1 — Singleton Pool Guard (`solusi/latihan-1/`):**
   Implementasikan fungsi generik `getSingletonPool<T>(factory: () => T): T` di `src/singleton-pool.ts` berbasis properti pada `globalThis` sehingga pemanggilan berulang hanya mengeksekusi `factory` satu kali dan selalu mengembalikan referensi instance yang sama.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-1/` lulus seluruhnya, mengonfirmasi `expect(a).toBe(b)` dan `factory` hanya dipanggil tepat `1` kali (`expect(count).toBe(1)`).

2. **`[Menengah]` Latihan 2 — Transaksi Checkout Idempoten (`solusi/latihan-2/`):**
   Buat fungsi `executeIdempotentCheckout(store, key, compute)` di `src/idempotent-checkout.ts` yang menyimpan hasil order per `key` di dalam `Map` dan mengembalikan order tersimpan bila `key` yang sama dikirim ulang akibat retry jaringan tanpa menjalankan ulang `compute()`. Sebagai pengayaan mandiri, pikirkan pula bagaimana Anda menambahkan pemeriksaan fingerprint SHA-256 seperti `computeCheckoutFingerprint` di `kode/src/server/db/checkout-tx.ts`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-2/` lulus, memastikan `r1` identik dengan `r2` (`expect(r1).toEqual(r2)`) dan callback `compute` hanya dieksekusi tepat `1` kali (`expect(runs).toBe(1)`).

3. **`[Menengah]` Latihan 3 — Pemotongan Stok Atomik (`solusi/latihan-3/`):**
   Tulis `reserveStockAtomically(inventory, productId, qty)` di `src/atomic-stock.ts` yang memvalidasi kuantitas positif dan kecukupan stok sebelum memotong saldo di `Map`, serta melempar error tanpa mengubah saldo apabila stok tidak mencukupi.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-3/` lulus, memverifikasi stok `nm-01` turun dari `5` menjadi `3` saat diminta `2`, melempar error stok saat diminta `4`, dan saldo tetap `3`.

4. **`[Tantangan]` Latihan 4 — Matriks Keputusan BFF vs Backend Terpisah (`solusi/latihan-4/`):**
   Implementasikan `decideBffVsSeparateBackend(criteria)` di `src/bff-decision.ts` yang mengembalikan `'separate-backend'` apabila ada aplikasi mobile native (`hasNativeMobileApp`), worker jangka panjang 24/7 (`needsLongRunningWorkers`), atau lebih dari 2 tim (`teamCount > 2`), serta mengembalikan `'nextjs-bff'` selain kondisi tersebut.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-4/` lulus, mengonfirmasi kasus dengan `hasNativeMobileApp: true` menghasilkan `'separate-backend'` dan kasus `teamCount: 2` tanpa mobile/worker menghasilkan `'nextjs-bff'`.

## Ringkasan

- Gunakan singleton berbasis `globalThis` untuk menjaga connection pool PostgreSQL tetap tunggal selama HMR development dan efisien pada container jangka panjang; pasangkan dengan PgBouncer di lingkungan serverless.
- Terapkan kontrak `CheckoutRepository` agar logika domain terpisah rapi dari driver database: `PgCheckoutRepo` untuk PostgreSQL nyata (`pg` `8.23.1`) dan `InMemoryPostgresCheckoutRepo` sebagai simulator offline in-memory untuk unit test cepat.
- Wajib jalankan seluruh langkah transaksi (`BEGIN`, `SELECT ... FOR UPDATE`, `UPDATE`, `INSERT`, `COMMIT`, `ROLLBACK`) pada satu instance `PoolClient` dari `pool.connect()` dan selalu panggil `client.release()` di blok `finally`.
- Ikat setiap `Idempotency-Key` dengan fingerprint SHA-256 payload kanonis (`computeCheckoutFingerprint`): kembalikan order lama (`deduplicated: true`) bila fingerprint cocok, dan lempar `IdempotencyConflictError` (`409 Conflict`) bila payload berubah.
- Perkuat integritas di level skema PostgreSQL (`sql/checkout-schema.sql`) melalui constraint `CHECK (price_idr > 0)`, `CHECK (stock_qty >= 0)`, `UNIQUE(idempotency_key)`, dan `TIMESTAMPTZ` UTC.
- Hitung seluruh total harga sebagai integer Rupiah di server (`Intl.NumberFormat('id-ID', ...)` hanya di lapisan tampilan) dan validasi bentuk payload menggunakan Zod di Route Handler.
- Pertahankan Next.js sebagai BFF penuh selama tim masih ramping (1–2 tim) tanpa consumer mobile native maupun worker 24/7; pisahkan backend begitu salah satu pemicu arsitektural tersebut hadir.

## Referensi resmi

- [Next.js Docs: Route Handlers](https://nextjs.org/docs/app/building-your-application/routing/route-handlers)
- [PostgreSQL Docs: Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
- [PostgreSQL Docs: Explicit Locking (`SELECT ... FOR UPDATE`)](https://www.postgresql.org/docs/current/explicit-locking.html)
- [node-postgres (`pg`): Transactions](https://node-postgres.com/features/transactions)
- [node-postgres (`pg`): Pooling](https://node-postgres.com/features/pooling)
- [OWASP SQL Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)
- [Drizzle ORM Documentation: PostgreSQL & Transactions](https://orm.drizzle.team/docs/transactions)

## Checkpoint capstone

Checklist berikut menyelaraskan pencapaian Modul 28 dengan [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md) dan aturan bisnis terkait (`BR-01`, `BR-02`, `BR-03`, `BR-04`):

- [x] Integrasi database PostgreSQL (`infra/` profile `nextjs`, port `55433`) + transaksi checkout idempotent di Route Handler / Action BFF diterapkan pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).
- [x] Harga satuan dan total transaksi integer IDR dihitung ulang di server (`BR-01`, `BR-02`) dengan header `Idempotency-Key` dan fingerprint SHA-256 (`BR-03`).
- [ ] Jalankan `pnpm run test:pg` dengan `DATABASE_URL` aktif terhadap container PostgreSQL lokal dan pastikan `PgCheckoutRepo` lulus 100% sebelum rilis staging.
- [ ] Audit pemetaan error HTTP di Route Handler checkout agar membedakan `400`, `404`, `409` (`IdempotencyConflictError`), dan `500` tanpa mengekspos detail internal koneksi database (`BR-04`).

---

**Navigasi:** [← Modul 27: Cache Components, PPR & Edge vs Node Runtime](../27-cache-components-ppr-dan-edge-runtime-tradeoff/README.md) · [Modul 29: Technical SEO, OpenGraph Dinamis, Sitemap & Proxy Lanjutan →](../29-technical-seo-opengraph-dinamis-sitemap-dan-proxy-lanjutan/README.md) · [Silabus](../../../SILABUS.md)
