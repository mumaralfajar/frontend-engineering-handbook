# Modul 19 · Design Patterns & Clean Architecture di Frontend

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±4 jam
>
> **Prasyarat:** Memahami batas FSD (`entities/`, `features/`, `server/dal/`) dan Server Actions pada Modul 06 & 18.

Di modul ini kita memisahkan aturan bisnis inti dari mekanisme HTTP, React, dan Next.js 16 App Router memakai kombinasi Clean Architecture, Ports & Adapters, Strategy pattern, dan Facade [Server Actions](../../../05-lampiran/glosarium.md#server-actions). Pemisahan ini membuat alur checkout dan pembayaran NusaMarket tetap tahan perubahan, aman dari kebocoran data server, serta dapat diuji dalam hitungan milidetik menggunakan [Vitest](../../../05-lampiran/glosarium.md#vitest) tanpa menyalakan runtime framework.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan tanggung jawab lapisan domain murni (`src/domain/`), adapter server (`src/server/`), Facade Server Action (`src/app/actions/`), dan pulau UI (`src/components/`) beserta arah ketergantungannya.
2. Merancang `PaymentStrategy` dengan Strategy pattern untuk menangani variasi biaya admin dan masa berlaku metode pembayaran (QRIS, Virtual Account BCA, dan e-wallet) secara terbuka untuk ekstensi.
3. Menerapkan Repository Port (`CatalogPricePort`) dan adapter `"server-only"` sebagai [Data Access Layer (DAL)](../../../05-lampiran/glosarium.md#data-access-layer) yang menegakkan batas DTO serta aturan harga server (`BR-01`, `BR-02`, `BR-04`).
4. Membangun Facade Server Action tervalidasi [Zod](../../../05-lampiran/glosarium.md#zod) 4 yang mengembalikan [discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) bertipe ketat tanpa membocorkan raw exception ke browser.
5. Menguji use-case domain dan Facade Server Action secara independen di Vitest 5 serta memigrasi logika bisnis warisan dari `getServerSideProps` ke fungsi domain murni.

## Konsep

### Masalah yang diselesaikan

Pada awal proyek NusaMarket (`nusamarket.test`), menaruh validasi, query harga, diskon anggota, biaya admin pembayaran, dan respons JSON di satu file `page.tsx` atau Route Handler terasa cepat. Masalah muncul ketika bisnis berkembang. Setiap penambahan kanal pembayaran baru memaksa pengembang mengubah file rute Next.js yang juga mengurus redirect, header, `FormData`, dan state React, sehingga perubahan satu rumus biaya berisiko merusak parsing form atau cache katalog.

Dampak berikutnya terasa pada pengujian dan keamanan. Ketika kalkulasi harga menempel pada `cookies()`, `headers()`, atau driver database, Anda tidak bisa menguji skenario edge-case—seperti kuantitas nol atau pembulatan diskon integer Rupiah—tanpa mocking berat runtime Next.js. Lebih berbahaya lagi, batas kepercayaan browser dan server menjadi kabur sehingga pengembang tergoda menghitung subtotal atau `adminFeeIdr` di [Client Component](../../../05-lampiran/glosarium.md#client-component). Pemisahan tegas antara **kebijakan bisnis** (aturan NusaMarket) dan **mekanisme pengiriman** (App Router) menjaga codebase tetap tahan perubahan dalam jangka panjang.

Modul 18 menata batas folder dengan Feature-Sliced Design (FSD). Modul 19 masuk ke isi lapisan tersebut: bagaimana merancang kontrak TypeScript, pola desain (Strategy, Repository Port, Facade, Adapter), serta aturan [Inversion of Control (IoC)](../../../05-lampiran/glosarium.md#ioc) agar setiap modul mudah diuji dan diperluas.

### Peta lapisan Clean Architecture di Next.js 16 App Router

Inti dari Clean Architecture bukan terletak pada banyaknya folder atau jumlah interface yang dibuat, melainkan pada satu prinsip utama: **Aturan Ketergantungan (Dependency Rule)**. Kode di lapisan dalam yang merepresentasikan aturan bisnis inti tidak boleh mengetahui siapa yang memanggilnya dan dari mana data berasal. Lapisan luarlah yang harus menyesuaikan diri dengan kontrak lapisan dalam.

Di ekosistem Next.js 16 App Router, kita tidak perlu menyalin struktur enterprise backend secara membabi buta. Kita cukup memetakan empat lapisan ramping yang selaras dengan batas eksekusi React Server Components (RSC):

```mermaid
flowchart LR
    UI["PaymentSelector (Client Component)"] -->|"FormData"| Facade["payment-facade.ts (Server Action)"]
    Page["page.tsx (Server Component)"] --> UI
    Facade -->|"Zod 4 + Port"| UseCase["executeCheckoutUseCase (Pure Domain)"]
    UseCase --> Strategy["PaymentStrategy (QRIS / VA_BCA)"]
    Repo["catalog-repository.ts (server-only)"] -.->|"Implementasi CatalogPricePort"| UseCase
```

Perhatikan panah garis putus-putus dari `catalog-repository.ts` ke `executeCheckoutUseCase`. Inilah perwujudan visual dari Inversion of Control. Alih-alih `checkout-usecase.ts` meng-import `serverCatalogRepository` secara langsung, `checkout-usecase.ts` mendefinisikan kebutuhan datanya sendiri lewat interface `CatalogPricePort`. Adapter di `src/server/` yang bergantung pada `src/domain/`, bukan sebaliknya.

| Lapisan | Lokasi di proyek | Tanggung jawab utama | Boleh meng-import | Dilarang meng-import |
|---|---|---|---|---|
| Domain murni | `src/domain/` | Aturan bisnis, tipe nilai, Strategy, use-case, dan definisi Port | Modul TypeScript murni di `src/domain/` | `next/*`, `react`, `server-only`, `zod` (bila ingin domain steril), SDK database, `src/server/`, `src/app/` |
| Adapter server | `src/server/` | Implementasi Port (DAL), query database, integrasi HTTP gateway, mapping DTO | `server-only`, kontrak dari `src/domain/`, driver database/HTTP | `src/components/`, `src/app/`, hook React |
| Facade / Entry point | `src/app/actions/` dan `src/app/**/page.tsx` | Validasi input luar (Zod 4), otorisasi sesi, merakit adapter ke use-case, mengembalikan hasil aman | `src/domain/`, `src/server/`, `next/*`, `zod` | Logika bisnis bercabang panjang, query database mentah |
| UI presentation | `src/components/` | Render antarmuka, state interaksi sementara, pemanggilan Server Action, format tampilan | `react`, tipe domain publik (`import type`), helper UI | `src/server/`, secret, kalkulasi harga otoritatif |

Tabel batas ini memudahkan review PR: rumus biaya dan diskon masuk ke `src/domain/`, akses environment atau cookie masuk ke `src/server/`, sedangkan state dropdown dan label aksesibilitas tinggal di `src/components/`. Pada skala FSD Modul 18, `src/domain/` selaras dengan bagian murni `entities/` dan `features/*/model/`, sementara `src/server/` selaras dengan `src/server/dal/`.

### Inversion of Control, Ports & Adapters, dan `server-only` DAL

Banyak developer frontend baru bertanya: "Mengapa kita perlu membuat interface `CatalogPricePort` kalau di production hanya ada satu database katalog?" Pertanyaan ini sangat sehat. Jika sebuah abstraksi tidak memberi keuntungan nyata, ia hanya menambah baris kode yang harus dibaca. Namun, untuk operasi bisnis inti seperti pembacaan harga otoritatif atau pembuatan tagihan di `pay.nusamarket.test`, Port menyelesaikan tiga masalah sekaligus.

Pertama, **kecepatan pengujian**. Tanpa `CatalogPricePort`, menguji `executeCheckoutUseCase` memaksa Anda menyalakan database lokal atau mocking modul berat. Dengan Port, Anda menyuntikkan objek fake lima baris via parameter fungsi—bentuk paling ringkas dari [dependency injection](../../../05-lampiran/glosarium.md#dependency-injection) di TypeScript tanpa dekorator maupun container refleksi.

Kedua, **perlindungan data sensitif (`BR-04`) melalui [Anti-Corruption Layer (ACL)](../../../05-lampiran/glosarium.md#acl)**. Record katalog database menyimpan `supplierCostIdr` dan margin vendor, tetapi `src/server/catalog-repository.ts` hanya memproyeksikan `priceIdr` lewat `findUnitPriceIdr(productId: string): Promise<number | null>`. Harga modal pemasok berhenti di server dan tidak bisa bocor ke payload [Server Component](../../../05-lampiran/glosarium.md#server-component).

Ketiga, **penegakan batas bundler via `'server-only'`**. Menaruh `import 'server-only'` di baris pertama setiap adapter membuat `next build` langsung gagal bila ada file `'use client'` yang tidak sengaja meng-import modul server tersebut.

```typescript
// Contoh ilustratif: kontrak Port di domain vs adapter server terpisah
export interface InventoryReservePort {
  reserveStock(input: { readonly sku: string; readonly qty: number }): Promise<boolean>;
}

// Fake untuk Vitest berjalan dalam < 1 ms tanpa jaringan maupun database
export function createInMemoryInventoryPort(initial: Record<string, number>): InventoryReservePort {
  const stock = new Map(Object.entries(initial));
  return {
    async reserveStock({ sku, qty }) {
      const available = stock.get(sku) ?? 0;
      if (available < qty) return false;
      stock.set(sku, available - qty);
      return true;
    },
  };
}
```

Perhatikan juga gaya penulisan di atas: kita tidak memakai `class` apabila objek biasa atau fungsi sudah cukup. Di ekosistem TypeScript modern dan React 19, komposisi fungsi dan object literal yang memenuhi interface struktural jauh lebih ringkas, aman terhadap masalah binding `this`, dan mudah di-tree-shake oleh bundler dibandingkan hierarki pewarisan kelas yang dalam.

### Strategy Pattern untuk aturan bisnis yang bervariasi

Bayangkan skenario pembayaran NusaMarket. Awalnya hanya ada dua kanal pembayaran: QRIS (biaya admin Rp 0, masa berlaku kode 15 menit) dan Virtual Account BCA (biaya admin Rp 2.500, masa berlaku 180 menit). Enam bulan kemudian, tim produk menambahkan e-wallet dengan biaya admin Rp 1.500 dan masa berlaku 30 menit, lalu kartu kredit dengan biaya persentase plus batas minimum integer Rupiah, dan kemudian promo bebas biaya admin untuk transaksi di atas Rp 500.000.

Jika seluruh aturan itu ditulis dengan blok `if / else if` atau `switch` yang tersebar di halaman checkout, invoice email, komponen ringkasan biaya, dan Server Action, setiap perubahan biaya memaksa kita menyisir seluruh repositori. Risiko terburuknya adalah ketidaksinkronan: halaman checkout menampilkan biaya admin Rp 1.500, sementara fungsi pembuatan tagihan mencatat Rp 2.500.

[Strategy pattern](../../../05-lampiran/glosarium.md#strategy-pattern) mengatasi masalah ini dengan membungkus algoritma yang saling dapat dipertukarkan di balik satu kontrak seragam (`PaymentStrategy`), sementara kode pemanggil (`executeCheckoutUseCase`) hanya berinteraksi dengan kontrak tersebut. Menambahkan kanal pembayaran baru tidak mengharuskan kita mengubah logika utama perkalian subtotal, validasi kuantitas, maupun pembentukan hasil checkout. Prinsip ini dikenal sebagai **Open/Closed Principle**: terbuka untuk ekstensi strategi baru, tertutup terhadap modifikasi alur inti.

Mari kita bandingkan dua pendekatan untuk menangani ekspansi kanal pembayaran saat jumlah aturan bertambah kompleks:

```typescript
// Contoh ilustratif: Strategy map dengan TypeScript satisfies untuk exhaustiveness
type PaymentChannel = 'QRIS' | 'VA_BCA' | 'EWALLET';

interface StrategyQuote {
  readonly adminFeeIdr: number;
  readonly expiryMinutes: number;
}

const STRATEGIES = {
  QRIS: () => ({ adminFeeIdr: 0, expiryMinutes: 15 }),
  VA_BCA: (subtotalIdr: number) => ({
    adminFeeIdr: subtotalIdr >= 500_000 ? 0 : 2_500,
    expiryMinutes: 180,
  }),
  EWALLET: () => ({ adminFeeIdr: 1_500, expiryMinutes: 30 }),
} satisfies Record<PaymentChannel, (subtotalIdr: number) => StrategyQuote>;

export function quoteByChannel(channel: PaymentChannel, subtotalIdr: number): StrategyQuote {
  return STRATEGIES[channel](subtotalIdr);
}
```

Perhatikan betapa kuatnya jaminan `satisfies Record<PaymentChannel, ...>` di TypeScript 7. Begitu seorang pengembang menambahkan `'VA_MANDIRI'` ke union `PaymentChannel`, compiler langsung menandai `STRATEGIES` sebagai error sampai strategi untuk kanal baru tersebut benar-benar didefinisikan. Kita mendapatkan keamanan exhaustiveness pada waktu kompilasi tanpa menulis boilerplate `switch` dengan cabang `default: throw new Error(...)` yang baru terdeteksi saat runtime di production.

Pakai `PaymentStrategy` ketika variasi antar-kanal mencakup perilaku dinamis (misalnya bebas biaya admin di atas nominal tertentu atau masa berlaku berbeda); jika hanya berbeda satu angka statis, tabel `Record<Channel, number>` sudah memadai. Seluruh perhitungan wajib menghasilkan **integer Rupiah** (`BR-02`); tarif persentase harus dibulatkan eksplisit via `Math.round` atau `Math.floor`, lalu diformat di UI lewat `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.

### Facade Pattern di Server Actions dan Discriminated Result

Ketika browser mengirimkan form checkout atau menekan tombol "Bayar Sekarang", ada banyak langkah koordinasi yang harus terjadi secara berurutan di server: membaca data dari `FormData`, memvalidasi bentuk serta rentang nilai dengan Zod 4, memeriksa sesi pengguna (pada production nyata), menerjemahkan error validasi menjadi pesan yang ramah pengguna, menyuntikkan adapter `serverCatalogRepository` ke `executeCheckoutUseCase`, dan memastikan nilai balikan aman di-serialize melintasi jaringan RSC.

Jika seluruh koordinasi itu harus dipanggil satu per satu oleh setiap komponen form, setiap Client Component akan penuh dengan kode boilerplate dan berpotensi melewatkan satu langkah keamanan (misalnya lupa memanggil `safeParse`). [Facade pattern](../../../05-lampiran/glosarium.md#facade-pattern) menyelesaikan ini dengan menyediakan **satu pintu masuk sederhana**—dalam hal ini `createPaymentFacadeAction(formData: FormData)`—yang menyembunyikan kompleksitas validasi, dependency wiring, dan penanganan kegagalan di balik satu kontrak fungsi.

```mermaid
sequenceDiagram
    participant Browser as "Browser (Client Island)"
    participant Facade as "createPaymentFacadeAction"
    participant Schema as "PaymentFacadeSchema (Zod 4)"
    participant UseCase as "executeCheckoutUseCase"
    participant Repo as "serverCatalogRepository"
    Browser->>Facade: Kirim FormData (productId, quantity, method)
    Facade->>Schema: safeParse(rawInput)
    alt Input tidak valid
        Schema-->>Facade: success: false
        Facade-->>Browser: { ok: false, message: "Input pembayaran tidak valid." }
    else Input valid
        Schema-->>Facade: success: true (data bertipe)
        Facade->>UseCase: Panggil dengan (serverCatalogRepository, parsed.data)
        UseCase->>Repo: findUnitPriceIdr(productId)
        Repo-->>UseCase: priceIdr atau null
        UseCase-->>Facade: CheckoutOutcome atau null
        Facade-->>Browser: { ok: true, outcome } atau { ok: false, message }
    end
```

Alasan penting lainnya mengapa Facade di Next.js App Router sebaiknya mengembalikan **discriminated union** (`{ ok: true; outcome } | { ok: false; message }`) alih-alih melempar exception adalah perilaku bawaan production Next.js. Di mode production, Next.js menyamarkan detail pesan `Error` yang dilempar dari Server Action menjadi pesan generik dengan `digest` hash demi mencegah kebocoran stack trace atau skema database ke klien. Akibatnya, kegagalan yang sebenarnya wajar dan diharapkan—seperti stok habis, kode promo kadaluwarsa, atau produk tidak ditemukan—akan muncul sebagai crash yang buruk di `error.tsx` alih-alih pesan validasi inline di bawah form.

Gunakan aturan praktis berikut untuk membedakan keduanya:
- **Gunakan Discriminated Result (`ok: false`)** untuk kegagalan domain dan validasi yang dapat diprediksi pengguna: input invalid, kuantitas melewati batas, produk tidak ditemukan, atau saldo tidak mencukupi.
- **Biarkan exception naik ke error boundary (`error.tsx` / `global-error.tsx`)** hanya untuk kegagalan infrastruktur tak terduga: database terputus total, timeout layanan eksternal fatal, atau bug pemrograman.

Pada produksi nyata transaksi checkout NusaMarket (`BR-03`), Facade Server Action juga menjadi tempat tepat untuk meneruskan [idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) per percobaan checkout. Dengan begitu, ketika pengguna di jaringan seluler lambat menekan tombol bayar dua kali berturut-turut, Facade meneruskan kunci idempotensi yang sama ke lapisan server sehingga hanya satu tagihan QRIS sandbox yang terbentuk.

### Adapter UI dan komposisi komponen tanpa mencampur aturan domain

Clean Architecture tidak berhenti di lapisan server. Di sisi antarmuka, komponen React juga mudah membengkak ketika mereka sekaligus menangani pengambilan format tampilan, manipulasi opsi pembayaran, penggabungan label aksesibilitas, dan komunikasi form.

Ada dua pola yang bekerja paling rapi di lapisan UI React 19 + Next.js 16:
- **Adapter presentasi tipis:** Mengubah objek `CheckoutOutcome` (berisi integer mentah seperti `subtotalIdr: 170000`, `adminFeeIdr: 2500`, `expiryMinutes: 180`) menjadi string siap tampil menggunakan `Intl.NumberFormat('id-ID', ...)`. Dengan memisahkan format presentasi dari use-case, unit test domain cukup membandingkan integer eksak tanpa terganggu karakter spasi non-breaking (`\u00a0`) dari locale `id-ID`.
- **Pulau Client minimal ([Server Component](../../../05-lampiran/glosarium.md#server-component) shell + Client leaf):** `page.tsx` di-render sepenuhnya di server tanpa JavaScript bundle tambahan. Hanya bagian interaktif seperti `PaymentSelector` yang diberi direktif `'use client'`. Dan bila komponen pemilih pembayaran tumbuh kompleks (misalnya menampilkan badge promo, deskripsi syarat, dan ikon QRIS), pola [compound component](../../../05-lampiran/glosarium.md#compound-component) dapat digunakan agar pemanggil tetap bebas menyusun markup tanpa menambah puluhan prop boolean.

```typescript
// Contoh ilustratif: UI presentation adapter memformat integer IDR di tepi tampilan
const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRupiah(amountIdr: number): string {
  return idrFormatter.format(amountIdr);
}

export function buildPaymentSummaryView(outcome: {
  readonly subtotalIdr: number;
  readonly adminFeeIdr: number;
  readonly totalIdr: number;
  readonly expiryMinutes: number;
}) {
  return {
    subtotalLabel: formatRupiah(outcome.subtotalIdr),
    adminFeeLabel: outcome.adminFeeIdr === 0 ? 'Gratis' : formatRupiah(outcome.adminFeeIdr),
    totalLabel: formatRupiah(outcome.totalIdr),
    expiryLabel: `Berlaku ${outcome.expiryMinutes} menit`,
  };
}
```

Perhatikan juga `import type { PaymentMethod } from '../domain/payment-strategy'` pada `src/components/payment-selector.tsx`. Menggunakan `import type` menjamin TypeScript 7 menghapus impor tersebut sepenuhnya saat proses kompilasi. Bundler klien tidak akan menarik implementasi fungsi `getPaymentStrategy` ke dalam JavaScript browser, meskipun keduanya berada di berkas yang sama.

### Kapan Clean Architecture tepat — dan kapan terasa berlebihan

Setiap pola desain memiliki biaya. Biaya utama Clean Architecture adalah **indireksi**: alih-alih membaca satu fungsi 60 baris, pengembang baru harus melompat dari `page.tsx` ke `payment-facade.ts`, lalu ke `checkout-usecase.ts`, lalu ke `payment-strategy.ts`, dan akhirnya ke `catalog-repository.ts`. Pada fitur CRUD sederhana atau halaman profil statis editorial NusaMarket yang hanya mengambil judul artikel lalu me-render Markdown, lapisan abstraksi penuh justru memperlambat pengerjaan tanpa memberi nilai sepadan.

Gunakan heuristik berikut sebelum memperkenalkan Port, Strategy, dan Use-Case baru:

| Karakteristik fitur | Pendekatan yang disarankan | Alasan |
|---|---|---|
| Halaman artikel editorial statis, FAQ, landing promo | Server Component + panggilan DAL langsung (`server-only`) | Tidak ada cabang aturan bisnis kompleks atau multi-kanal transaksi |
| Form kontak/newsletter dengan satu mutasi sederhana | Server Action + Zod 4 + panggilan DAL langsung | Validasi input sudah cukup tanpa membuat Port buatan |
| Alur checkout, diskon bertingkat, biaya pembayaran, kupon, ongkos kirim | Domain use-case murni + Strategy + Port + Facade Server Action | Aturan sering berubah, risiko finansial tinggi, wajib lulus unit test cepat |
| Integrasi payment gateway / ERP pihak ketiga yang formatnya sering bergeser | Port di domain + ACL mapper di `src/server/` | Perubahan skema eksternal tidak boleh merusak logika inti |

Pendekatan pragmatis seperti ini membantu tim senior menghindari dua ekstrem berbahaya: spaghetti code tanpa batas di `src/app/` dan over-engineering berupa tiga lapis interface kosong untuk setiap tombol sederhana. Catat keputusan arsitektur tersebut secara ringkas dalam [ADR](../../../05-lampiran/glosarium.md#adr) di repositori agar seluruh tim memahami mengapa fitur checkout memakai Clean Architecture penuh sementara halaman editorial tetap ramping.

### Legacy Bridge Note

Saat bekerja di perusahaan atau memelihara repositori e-commerce lama yang dibangun dengan Next.js **Pages Router (`pages/`)**, Anda hampir pasti akan menjumpai `getServerSideProps` sepanjang ratusan baris serta folder `components/` yang tidak mengenal batas Server/Client. Dalam codebase monolit lama seperti ini, satu file `pages/checkout.tsx` sering mencampur query database, rumus diskon anggota, panggilan HTTP ke gateway pembayaran, pembacaan cookie sesi, dan JSX dalam satu tempat. Selain itu, banyak tim lama menumpuk `pages/api/checkout.ts` dengan blok `if (req.method === 'POST')` dan `switch` kanal pembayaran yang tidak memiliki tipe hasil seragam.

```typescript
// Ilustrasi legacy Pages Router (sebelum refactor — bukan kode di ./kode)
export async function getServerSideProps(context: { query: { sku?: string; member?: string } }) {
  // Query DB, kalkulasi diskon float, dan mapping props tercampur dalam satu fungsi
  const rawPrice = await fetchProductPriceFromLegacyDb(context.query.sku ?? '');
  const isMember = context.query.member === '1';
  const finalPrice = isMember ? rawPrice * 0.9 : rawPrice;
  return { props: { finalPrice } };
}
```

Jangan pernah melakukan big-bang rewrite atas ratusan halaman `pages/` sekaligus karena risiko regresinya terlalu besar. Gunakan strategi migrasi bertahap Strangler Fig dengan tiga langkah aman:

1. **Ekstrak kalkulasi bisnis murni terlebih dahulu.** Pindahkan rumus seperti diskon anggota (`isMember`) keluar dari `getServerSideProps` ke fungsi murni di `src/domain/` dengan aritmetika integer eksplisit (`Math.floor(priceIdr * 0.9)`). Biarkan `getServerSideProps` lama memanggil fungsi baru itu sementara waktu, dan tambahkan unit test Vitest untuk mengunci perilakunya.
2. **Bungkus akses data di `src/server/` bertanda `'server-only'` atau adapter kompatibel.** Pisahkan query database dan kolom sensitif (seperti `supplierCostIdr`) dari fungsi routing. Pada periode koeksistensi `pages/` dan `app/`, pastikan fungsi domain tetap 100% bebas impor `next/headers` atau `next/navigation` sehingga dapat dipanggil dari kedua router.
3. **Bangun adapter tipis di `app/` dan alihkan rute satu per satu.** Setelah use-case dan repository teruji, ganti `pages/api/*.ts` dengan Facade Server Action (`'use server'`) atau Route Handler BFF di `src/app/`, dan ganti `components/` campuran dengan batas Server Component + Client Island yang jelas. Pendekatan bertahap ini juga mempermudah tim memisahkan domain jika suatu hari repositori monolit lama dipecah atau dikonsolidasi ke dalam monorepo dengan batas paket yang tegas.

## Praktik

Pada bagian ini kita menelusuri implementasi nyata di folder [`./kode/`](kode/README.md) dari konfigurasi proyek hingga unit test dan verifikasi otomatis. Setiap potongan kode berkas di bawah merupakan salinan verbatim dari file yang ada di repositori modul ini.

### Langkah 1 · Memahami struktur proyek, konfigurasi TypeScript 7, dan Vitest 5

Sebelum menulis kode domain maupun adapter, periksa bagaimana paket dan perkakas proyek dikonfigurasi. Proyek menggunakan Next.js `16.5.1`, React `19.3.1`, TypeScript `7.0.2`, Zod `4.6.7`, `server-only` `0.0.1`, dan Vitest `5.1.2`.

```json
// File: package.json
{
  "name": "nusamarket-m19-clean-architecture-patterns",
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
    "react-dom": "19.3.1",
    "server-only": "0.0.1",
    "zod": "4.6.7"
  },
  "devDependencies": {
    "@types/node": "22.15.3",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "typescript": "7.0.2",
    "vitest": "5.1.2"
  }
}
```

Konfigurasi TypeScript mengaktifkan mode `"strict": true` dan target `"ES2023"` agar seluruh kontrak Port, Strategy, serta discriminated union diverifikasi secara ketat saat `tsc --noEmit`.

```json
// File: tsconfig.json
{
  "compilerOptions": {
    "target": "ES2023",
    "lib": [
      "DOM",
      "DOM.Iterable",
      "ES2023"
    ],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ]
  },
  "include": [
    "next-env.d.ts",
    "src/**/*.ts",
    "src/**/*.tsx",
    "test/**/*.ts",
    "test/**/*.tsx",
    ".next/types/**/*.ts",
    ".next/dev/types/**/*.ts"
  ],
  "exclude": [
    "node_modules"
  ]
}
```

Konfigurasi Next.js tetap minimalis dengan `reactStrictMode: true`:

```typescript
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

Satu hal penting dalam pengujian Next.js di Vitest adalah paket `server-only`. Paket asli `server-only` akan melempar error ketika di-import di luar kondisi bundler server Next.js. Oleh karena itu, `vitest.config.ts` memetakan alias `'server-only'` ke stub kosong `test/server-only-mock.ts` sehingga adapter server dan Facade Server Action bisa diuji langsung di environment `node` Vitest tanpa runtime Next.js.

```typescript
// File: vitest.config.ts
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      'server-only': fileURLToPath(new URL('./test/server-only-mock.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

```typescript
// File: test/server-only-mock.ts
export {};
```

### Langkah 2 · Membangun Strategy Pattern pembayaran di lapisan domain

File pertama di lapisan domain adalah [`src/domain/payment-strategy.ts`](kode/src/domain/payment-strategy.ts). Perhatikan bahwa berkas ini sama sekali tidak meng-import React, Next.js, Zod, maupun modul Node.js. Semua nilai uang (`adminFeeIdr`) menggunakan integer Rupiah (`0` untuk QRIS, `2500` untuk Virtual Account BCA).

```typescript
// File: src/domain/payment-strategy.ts
export type PaymentMethod = 'QRIS' | 'VA_BCA';

export interface PaymentQuote {
  readonly method: PaymentMethod;
  readonly adminFeeIdr: number;
  readonly expiryMinutes: number;
}

export interface PaymentStrategy {
  quote(subtotalIdr: number): PaymentQuote;
}

const QrisStrategy: PaymentStrategy = {
  quote: () => ({
    method: 'QRIS',
    adminFeeIdr: 0,
    expiryMinutes: 15,
  }),
};

const VirtualAccountStrategy: PaymentStrategy = {
  quote: () => ({
    method: 'VA_BCA',
    adminFeeIdr: 2500,
    expiryMinutes: 180,
  }),
};

export function getPaymentStrategy(method: PaymentMethod): PaymentStrategy {
  return method === 'QRIS' ? QrisStrategy : VirtualAccountStrategy;
}
```

Semua properti pada `PaymentQuote` diberi penanda `readonly` untuk mencegah mutasi tidak sengaja setelah quote dihitung. Parameter `subtotalIdr: number` sudah disiapkan di signature `quote()` meskipun strategi statis saat ini belum menggunakannya, sehingga bila nanti ada aturan bebas biaya admin di atas nominal tertentu, seluruh pemanggil tidak perlu diubah.

### Langkah 3 · Menulis use-case checkout bebas framework dengan `CatalogPricePort`

Selanjutnya, [`src/domain/checkout-usecase.ts`](kode/src/domain/checkout-usecase.ts) mendefinisikan interface Port `CatalogPricePort`, bentuk keluaran `CheckoutOutcome`, dan fungsi orkestrasi `executeCheckoutUseCase`.

```typescript
// File: src/domain/checkout-usecase.ts
import { getPaymentStrategy, type PaymentMethod } from './payment-strategy';

export interface CatalogPricePort {
  findUnitPriceIdr(productId: string): Promise<number | null>;
}

export interface CheckoutOutcome {
  readonly productId: string;
  readonly quantity: number;
  readonly method: PaymentMethod;
  readonly subtotalIdr: number;
  readonly adminFeeIdr: number;
  readonly totalIdr: number;
  readonly expiryMinutes: number;
}

export async function executeCheckoutUseCase(
  port: CatalogPricePort,
  input: { readonly productId: string; readonly quantity: number; readonly method: PaymentMethod },
): Promise<CheckoutOutcome | null> {
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    return null;
  }

  const unitPriceIdr = await port.findUnitPriceIdr(input.productId);
  if (unitPriceIdr === null || !Number.isInteger(unitPriceIdr)) {
    return null;
  }

  const subtotalIdr = unitPriceIdr * input.quantity;
  const quote = getPaymentStrategy(input.method).quote(subtotalIdr);

  return {
    productId: input.productId,
    quantity: input.quantity,
    method: quote.method,
    subtotalIdr,
    adminFeeIdr: quote.adminFeeIdr,
    totalIdr: subtotalIdr + quote.adminFeeIdr,
    expiryMinutes: quote.expiryMinutes,
  };
}
```

Cermati dua validasi defensif di dalam use-case ini. Pertama, `executeCheckoutUseCase` menolak `quantity` non-integer atau kurang dari/sama dengan nol sebelum melakukan pemanggilan I/O `port.findUnitPriceIdr(...)`—hemat satu round-trip database ketika input tidak masuk akal. Kedua, use-case juga memverifikasi `Number.isInteger(unitPriceIdr)` guna menegakkan kontrak `BR-02` terhadap implementasi adapter yang mungkin suatu saat mengandung bug floating-point.

### Langkah 4 · Mengimplementasikan Repository Adapter `server-only`

Di lapisan luar server, [`src/server/catalog-repository.ts`](kode/src/server/catalog-repository.ts) mengimplementasikan `CatalogPricePort`.

```typescript
// File: src/server/catalog-repository.ts
import 'server-only';
import type { CatalogPricePort } from '../domain/checkout-usecase';

const SERVER_CATALOG: Record<string, { priceIdr: number; supplierCostIdr: number }> = {
  'NM-101': { priceIdr: 85000, supplierCostIdr: 52000 },
  'NM-102': { priceIdr: 420000, supplierCostIdr: 295000 },
};

export const serverCatalogRepository: CatalogPricePort = {
  async findUnitPriceIdr(productId: string): Promise<number | null> {
    return SERVER_CATALOG[productId]?.priceIdr ?? null;
  },
};
```

Perhatikan bagaimana data internal `SERVER_CATALOG` menyimpan `supplierCostIdr` (`52000` dan `295000`), tetapi method `findUnitPriceIdr` hanya memproyeksikan `priceIdr` (`85000` dan `420000`). Meskipun repositori ini memakai objek in-memory untuk demo lokal, pola yang sama persis diterapkan saat mengganti `SERVER_CATALOG` dengan query PostgreSQL/SQLite: kolom modal pemasok berhenti di DAL dan tidak pernah diteruskan keluar ke domain maupun payload RSC (`BR-04`).

### Langkah 5 · Membungkus orkestrasi di Facade Server Action

File [`src/app/actions/payment-facade.ts`](kode/src/app/actions/payment-facade.ts) adalah composition root lokal yang menghubungkan input browser, skema Zod 4, adapter `serverCatalogRepository`, dan use-case domain.

```typescript
// File: src/app/actions/payment-facade.ts
'use server';

import { z } from 'zod';
import { executeCheckoutUseCase, type CheckoutOutcome } from '../../domain/checkout-usecase';
import { serverCatalogRepository } from '../../server/catalog-repository';

const PaymentFacadeSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(20),
  method: z.enum(['QRIS', 'VA_BCA']),
});

export type FacadeResult =
  | { readonly ok: true; readonly outcome: CheckoutOutcome }
  | { readonly ok: false; readonly message: string };

export async function createPaymentFacadeAction(formData: FormData): Promise<FacadeResult> {
  const parsed = PaymentFacadeSchema.safeParse({
    productId: formData.get('productId'),
    quantity: formData.get('quantity'),
    method: formData.get('method'),
  });

  if (!parsed.success) {
    return { ok: false, message: 'Input pembayaran tidak valid.' };
  }

  const outcome = await executeCheckoutUseCase(serverCatalogRepository, parsed.data);
  if (!outcome) {
    return { ok: false, message: 'Produk tidak ditemukan.' };
  }

  return { ok: true, outcome };
}
```

Beberapa keputusan desain yang patut diperhatikan pada Facade ini:
- Direktif `'use server'` berada di lapisan tepi `src/app/actions/`, bukan di `src/domain/`.
- `z.coerce.number().int().min(1).max(20)` mengubah string dari `FormData` menjadi integer tervalidasi sekaligus menolak nilai absurd seperti `999999` atau `-3`.
- Tidak ada satu pun field `unitPriceIdr`, `subtotalIdr`, atau `adminFeeIdr` yang dibaca dari `formData` (`BR-01`).
- Kembalian selalu bertipe `FacadeResult` sehingga UI dapat melakukan narrowing otomatis melalui pengecekan `if (res.ok)`.

### Langkah 6 · Menjaga UI Client dan Server Component tetap tipis

Di sisi UI, [`src/components/payment-selector.tsx`](kode/src/components/payment-selector.tsx) adalah satu-satunya Client Component. Ia hanya meng-import **tipe** `PaymentMethod` dari domain (`import type`), mengelola state pilihan pengguna, dan menampilkan label opsi.

```tsx
// File: src/components/payment-selector.tsx
'use client';

import { useState } from 'react';
import type { PaymentMethod } from '../domain/payment-strategy';

export function PaymentSelector() {
  const [method, setMethod] = useState<PaymentMethod>('QRIS');

  return (
    <section>
      <label htmlFor="method-select">Metode Pembayaran</label>
      <select
        id="method-select"
        value={method}
        onChange={(e) => setMethod(e.target.value as PaymentMethod)}
      >
        <option value="QRIS">QRIS (Gratis Admin)</option>
        <option value="VA_BCA">Virtual Account BCA (+Rp 2.500)</option>
      </select>
    </section>
  );
}
```

Sementara itu, [`src/app/page.tsx`](kode/src/app/page.tsx) dan [`src/app/layout.tsx`](kode/src/app/layout.tsx) tetap berupa Server Component ramping tanpa logika bisnis maupun query database langsung.

```tsx
// File: src/app/page.tsx
import { PaymentSelector } from '../components/payment-selector';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Clean Architecture & Strategy Pattern (M19)</h1>
      <PaymentSelector />
    </main>
  );
}
```

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Modul 19 Next.js — Clean Architecture & Strategy Pattern',
  description: 'Use-case domain murni, Repository Port, dan Facade Server Action',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

### Langkah 7 · Menulis unit & integration test di Vitest tanpa runtime Next.js

Berkas [`test/clean-architecture.test.tsx`](kode/test/clean-architecture.test.tsx) membuktikan dua manfaat besar arsitektur ini secara berdampingan:
1. Test pertama menguji `executeCheckoutUseCase` dengan `fakePort` sederhana tanpa menyentuh `server-only`, `FormData`, maupun Zod.
2. Test kedua menguji jalur integrasi penuh melalui `createPaymentFacadeAction` memakai `FormData` dan `serverCatalogRepository` nyata (produk `'NM-101'` seharga Rp 85.000 × 2 + biaya VA BCA Rp 2.500 = Rp 172.500).

```tsx
// File: test/clean-architecture.test.tsx
import { describe, expect, it } from 'vitest';
import { createPaymentFacadeAction } from '../src/app/actions/payment-facade';
import { executeCheckoutUseCase, type CatalogPricePort } from '../src/domain/checkout-usecase';

describe('Modul 19 Next.js — Clean Architecture, Strategy & Server Action Facade', () => {
  it('menguji domain use-case murni dan Strategy QRIS vs VA tanpa Next.js runtime', async () => {
    const fakePort: CatalogPricePort = {
      async findUnitPriceIdr(id) {
        return id === 'DEMO-1' ? 50000 : null;
      },
    };

    const qris = await executeCheckoutUseCase(fakePort, {
      productId: 'DEMO-1',
      quantity: 2,
      method: 'QRIS',
    });
    expect(qris?.totalIdr).toBe(100000);
    expect(qris?.adminFeeIdr).toBe(0);

    const va = await executeCheckoutUseCase(fakePort, {
      productId: 'DEMO-1',
      quantity: 2,
      method: 'VA_BCA',
    });
    expect(va?.totalIdr).toBe(102500);
    expect(va?.adminFeeIdr).toBe(2500);
  });

  it('memvalidasi input dan menghitung harga server via createPaymentFacadeAction', async () => {
    const fd = new FormData();
    fd.set('productId', 'NM-101');
    fd.set('quantity', '2');
    fd.set('method', 'VA_BCA');

    const res = await createPaymentFacadeAction(fd);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.outcome.subtotalIdr).toBe(170000);
      expect(res.outcome.totalIdr).toBe(172500);
    }
  });
});
```

### Menjalankan dan menguji

Buka PowerShell di folder `kode/` modul ini, lalu jalankan pemasangan dependensi, unit test, dan skrip verifikasi lengkap `uji.ps1` (yang memeriksa Node.js >= 26, pnpm >= 10, `next build`, `tsc --noEmit`, `vitest run` di `kode/` dan `solusi/latihan-1..4`, header `File:`, encoding UTF-8 bebas BOM/NUL, `pnpm-lock.yaml`, serta keberadaan pola Clean Architecture).

```powershell
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan saat menjalankan `pnpm test`:

```text
> nusamarket-m19-clean-architecture-patterns@1.0.0 test
> vitest run

 RUN  v5.1.2

 ✓ test/clean-architecture.test.tsx (2 tests) 49ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
   Duration  695ms
```

Hasil yang diharapkan saat menjalankan `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 19 Next.js · Design Patterns & Clean Architecture ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Clean Architecture, Strategy Pattern & Facade terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 19 Next.js).
```

## Konvensi & best practice production

Pada tim skala menengah hingga besar, pola arsitektur hanya bertahan jika didukung kesepakatan operasional dan penegakan otomatis. Berikut praktik yang umum dijalankan di aplikasi Next.js App Router production:

1. **Pisahkan kontrak publik dari detail penyimpanan (`BR-04`).** Setiap adapter di `src/server/` bertindak sebagai mapper ACL yang mengubah baris database atau respons API vendor menjadi tipe minimal yang dibutuhkan Port. Jangan pernah meneruskan objek ORM utuh (`select *`) keluar dari adapter server.
2. **Validasi ganda pada batas sistem.** Facade Server Action selalu memvalidasi bentuk data browser dengan Zod 4 (`safeParse`), sementara use-case domain menjaga invarian bisnis (seperti kuantitas positif dan integer Rupiah). Bila API gateway `pay.nusamarket.test` mengembalikan payload JSON eksternal, parse pula respons tersebut di adapter server sebelum masuk ke domain.
3. **Gunakan `import type` untuk semua impor domain di komponen Client.** Hal ini memastikan bundler Next.js tidak pernah menarik logika kalkulasi server, konstanta rahasia, atau utilitas berat ke bundle browser.
4. **Hindari barrel file `index.ts` yang mencampur boundary.** Jika Anda mengelompokkan file ke dalam paket atau folder FSD, jangan mengekspor ulang `src/server/catalog-repository.ts` (`'server-only'`) bersamaan dengan `src/components/payment-selector.tsx` (`'use client'`). Pisahkan entry point server dan client secara eksplisit.
5. **Integrasikan pemeriksaan arah ketergantungan ke CI.** Gunakan ESLint boundary rule atau skrip statis (seperti `scripts/check-boundaries.mjs` pada Modul 18) agar Pull Request yang meng-import `next/headers` dari `src/domain/` langsung gagal di pipeline CI sebelum ditinjau rekan tim.
6. **Pertahankan uang sebagai integer di domain dan format di tepi UI (`BR-02`).** Simpan, hitung, dan kirim semua nilai nominal sebagai integer Rupiah (`adminFeeIdr`, `subtotalIdr`, `totalIdr`). Pemformatan string via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` hanya boleh dilakukan pada adapter presentasi atau komponen React.
7. **Kunci keputusan desain dengan ADR ringkas.** Dokumentasikan alasan pemilihan Strategy pattern, struktur `FacadeResult`, aturan idempotency key (`BR-03`), serta daftar kasus sederhana yang boleh melewati lapisan use-case.
8. **Ukur cakupan pengujian pada lapisan yang tepat.** Arahkan mayoritas unit test cepat ke `src/domain/` dengan fake Port, integration test ke Facade Server Action menggunakan alias `'server-only'` di Vitest, dan batasi test E2E Playwright hanya pada alur kritis end-to-end (misalnya memilih metode bayar dan menerima kode QRIS sandbox).

> [!IMPORTANT]
> **Di production:** Dokumentasikan keputusan pemisahan Domain Port vs Adapter App Router dalam sebuah [ADR](../../../05-lampiran/glosarium.md#adr) singkat dan tegakkan aturan arah import lewat CI agar seluruh tim mengetahui ke mana aturan bisnis baru harus diletakkan tanpa mengotori folder `src/app/`. Pastikan pula setiap mutasi pembayaran melewati pemeriksaan sesi server dan `idempotencyKey` sebelum adapter gateway dipanggil.

Checklist tinjauan PR: pastikan `src/domain/` bebas impor framework/SDK, setiap file `src/server/` memakai `import 'server-only'`, Facade memakai `safeParse` tanpa membaca harga klien, error domain berupa discriminated union (`ok: false`), dan test domain lulus di Vitest tanpa runtime Next.js.

## Kesalahan umum (anti-pattern)

### 1. Membiarkan Client Component menghitung atau mengirim harga dan biaya admin

Salah satu kesalahan paling berbahaya di aplikasi e-commerce adalah menganggap data yang sudah dipilih atau dihitung oleh komponen UI sebagai kebenaran akhir saat checkout.

```typescript
// File: src/app/actions/checkout-bad.ts (salah)
// Pseudo-code, tidak untuk dijalankan
'use server';

export async function createOrderBad(formData: FormData) {
  const subtotalIdr = Number(formData.get('subtotalIdr'));
  const adminFeeIdr = Number(formData.get('adminFeeIdr')); // Bahaya: berasal dari browser!
  return { totalIdr: subtotalIdr + adminFeeIdr };
}
```

Akibatnya: penyerang cukup membuka DevTools, memodifikasi payload form `adminFeeIdr=0` dan `subtotalIdr=1`, lalu membayar barang seharga Rp 420.000 dengan biaya Rp 1. Kesalahan ini melanggar `BR-01` secara langsung dan membuka celah kerugian finansial nyata.

```typescript
// File: src/app/actions/payment-facade.ts (benar)
'use server';

import { z } from 'zod';
import { executeCheckoutUseCase } from '../../domain/checkout-usecase';
import { serverCatalogRepository } from '../../server/catalog-repository';

const Schema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(20),
  method: z.enum(['QRIS', 'VA_BCA']),
});

export async function createOrderGood(formData: FormData) {
  const parsed = Schema.safeParse({
    productId: formData.get('productId'),
    quantity: formData.get('quantity'),
    method: formData.get('method'),
  });
  if (!parsed.success) return { ok: false as const, message: 'Input pembayaran tidak valid.' };

  const outcome = await executeCheckoutUseCase(serverCatalogRepository, parsed.data);
  return outcome
    ? { ok: true as const, outcome }
    : { ok: false as const, message: 'Produk tidak ditemukan.' };
}
```

> [!WARNING]
> **Jebakan:** Jangan membiarkan komponen Client menentukan `adminFeeIdr` atau `unitPriceIdr` lalu mengirimkannya ke Server Action. Strategy dan Repository Port harus dieksekusi di sisi server melalui Facade Server Action (`BR-01`), dan browser hanya boleh mengirim niat pengguna (`productId`, `quantity`, `method`).

### 2. Meng-import langsung SDK database atau `next/headers` di dalam domain use-case

Ketika pengembang terburu-buru, sangat mudah untuk langsung menulis impor database atau helper Next.js di dalam `checkout-usecase.ts` demi menghemat satu interface Port.

```typescript
// File: src/domain/checkout-coupled.ts (salah)
// Pseudo-code, tidak untuk dijalankan
import { cookies } from 'next/headers';
import { serverCatalogRepository } from '../server/catalog-repository';

export async function executeCheckoutCoupled(productId: string, qty: number) {
  const cookieStore = await cookies();
  const tier = cookieStore.get('member_tier')?.value;
  const price = await serverCatalogRepository.findUnitPriceIdr(productId);
  if (price === null) return null;
  return tier === 'GOLD' ? Math.floor(price * qty * 0.9) : price * qty;
}
```

Akibatnya: use-case tidak bisa lagi dijalankan di Vitest tanpa mock kompleks untuk `next/headers` dan `serverCatalogRepository`. Perubahan mekanisme sesi (misalnya berpindah dari cookie ke header BFF internal) ikut memaksa perubahan pada rumus diskon.

```typescript
// File: src/domain/checkout-clean.ts (benar)
import type { CatalogPricePort } from './checkout-usecase';

export async function executeCheckoutClean(
  port: CatalogPricePort,
  input: { readonly productId: string; readonly qty: number; readonly memberTier: 'REGULAR' | 'GOLD' },
) {
  const unitPriceIdr = await port.findUnitPriceIdr(input.productId);
  if (unitPriceIdr === null || !Number.isInteger(input.qty) || input.qty <= 0) return null;
  const subtotal = unitPriceIdr * input.qty;
  return input.memberTier === 'GOLD' ? Math.floor(subtotal * 0.9) : subtotal;
}
```

### 3. Melempar raw exception lintas batas Server Action untuk error bisnis biasa

Sebagian tim terbiasa menulis pola backend klasik dengan `throw new Error('Produk tidak ditemukan')` di dalam use-case lalu membiarkannya naik ke Server Action.

```typescript
// File: src/app/actions/throw-action.ts (salah)
// Pseudo-code, tidak untuk dijalankan
'use server';

export async function submitCheckoutBad(productId: string) {
  if (!productId) {
    throw new Error('Produk wajib dipilih');
  }
  // Di mode production Next.js, pesan ini disamarkan menjadi error digest generik
  throw new Error('SKU_NOT_FOUND: tabel catalog_prices tidak memiliki baris');
}
```

Akibatnya: di mode development pesan terlihat rapi, tetapi saat aplikasi berjalan di production (`next build && next start`), Next.js menyembunyikan pesan asli demi keamanan. Pengguna akhirnya melihat halaman crash generik alih-alih pesan inline ramah pengguna di bawah tombol bayar, dan detail internal berisiko tercatat keliru sebagai alert insiden infrastruktur.

```typescript
// File: src/app/actions/result-action.ts (benar)
'use server';

export type ActionOutcome<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: string };

export async function submitCheckoutGood(productId: string): Promise<ActionOutcome<{ sku: string }>> {
  if (!productId.trim()) {
    return { ok: false, error: 'Produk wajib dipilih.' };
  }
  return { ok: true, data: { sku: productId } };
}
```

### 4. God `switch-case` pembayaran yang menggandakan aturan di banyak tempat

Pada proyek yang berkembang cepat, satu kanal pembayaran baru sering ditambahkan dengan menyalin blok `switch (method)` ke halaman checkout, komponen badge UI, dan route pembuatan invoice.

```typescript
// File: src/app/checkout/bad-fee.ts (salah)
// Pseudo-code, tidak untuk dijalankan
export function getFeeForPage(method: string) {
  switch (method) {
    case 'QRIS': return 0;
    case 'VA_BCA': return 2500;
    default: return 0; // Berbahaya: kanal baru diam-diam dianggap gratis!
  }
}
```

Akibatnya: saat `EWALLET` (biaya Rp 1.500) ditambahkan ke form checkout tetapi pengembang lupa memperbarui satu dari tiga fungsi `switch`, cabang `default` diam-diam mengembalikan `0`. Bug seperti ini tidak terdeteksi compiler dan baru ketahuan saat rekonsiliasi keuangan akhir bulan.

```typescript
// File: src/domain/payment-strategy-exhaustive.ts (benar)
type SupportedMethod = 'QRIS' | 'VA_BCA' | 'EWALLET';

const FEE_MAP: Record<SupportedMethod, number> = {
  QRIS: 0,
  VA_BCA: 2500,
  EWALLET: 1500,
};

export function getFeeSafe(method: SupportedMethod): number {
  return FEE_MAP[method];
}
```

## Di dunia nyata

Saat terjadi kampanye belanja akhir bulan di NusaMarket (`*.nusamarket.test`), tim produk kerap menambah kanal e-wallet (biaya Rp 1.500, masa berlaku 30 menit) dan promo bebas biaya VA BCA di atas Rp 500.000, bersamaan dengan perubahan nama field gateway `pay.nusamarket.test` dari `fee_amount` ke `provider_fee_idr`.

Dengan Clean Architecture, dua squad bergerak paralel tanpa saling mengganggu:
- **Squad checkout** cukup memperbarui `src/domain/payment-strategy.ts` dan menguji edge-case nominal via Vitest dalam hitungan milidetik.
- **Squad integrasi** cukup mengubah mapper ACL di `src/server/` tanpa menyentuh `CatalogPricePort` maupun `executeCheckoutUseCase`.
- **Squad UI** menjaga `PaymentSelector` dan ringkasan biaya tetap tipis, memformat integer via `Intl.NumberFormat('id-ID', ...)`, dan menampilkan error `FacadeResult`.

Selama migrasi bertahap dari monolit Pages Router lama, halaman `pages/` dan `app/` dapat memanggil use-case domain yang sama sehingga perhitungan harga tetap identik.

## Latihan

Seluruh latihan berada di folder `./solusi/latihan-1/` sampai `./solusi/latihan-4/`. Setiap folder berdiri sendiri dengan `package.json`, `tsconfig.json`, dan test Vitest 5 yang terverifikasi oleh `kode\uji.ps1`.

1. **[Dasar] Latihan 1 — Strategy Pattern Metode Pembayaran ([`solusi/latihan-1`](solusi/latihan-1/README.md))**
   Implementasikan fungsi `computePaymentFeeIdr` di `src/fee-strategy.ts` yang memetakan channel `QRIS`, `VA`, dan `EWALLET` ke biaya admin integer Rupiah (`0`, `2500`, `1500`) tanpa memakai `switch` dengan `default` longgar. Tambahkan atau jalankan pengujian di `test/fee-strategy.test.ts`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1` lulus dengan hasil `QRIS` = `0`, `VA` = `2500`, dan `EWALLET` = `1500`, serta menambah channel baru ke union `Channel` akan memicu error kompilasi bila tabel strategi belum diperbarui.

2. **[Menengah] Latihan 2 — Repository Port & Use-Case Bebas Framework ([`solusi/latihan-2`](solusi/latihan-2/README.md))**
   Definisikan interface `PriceLookupPort` dan fungsi `calculateOrderTotal(port, sku, qty)` di `src/order-usecase.ts` yang mengembalikan `null` bila SKU tidak ditemukan atau `qty <= 0`, tanpa meng-import `next/*`, `react`, maupun `server-only`. Verifikasi dengan port fake di `test/order-usecase.test.ts`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2` lulus dengan kasus SKU `'KOPI'` (`qty: 3` -> `255000`) dan SKU tidak ada (`'NONE'` -> `null`), serta berkas `src/order-usecase.ts` bebas impor runtime framework.

3. **[Menengah] Latihan 3 — Facade Server Action Bertipe Discriminated Result ([`solusi/latihan-3`](solusi/latihan-3/README.md))**
   Bangun tipe `ActionOutcome<T>` (`{ readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: string }`) dan helper `wrapFacadeAction` di `src/facade-result.ts` untuk menangkap error synchronous menjadi hasil terstruktur yang konsisten. Uji jalur sukses dan gagal di `test/facade-result.test.ts`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3` lulus untuk kedua cabang (`ok: true` dengan `data: 85000` dan `ok: false` dengan `error: 'Stok habis'`) serta tidak ada exception yang lolos keluar dari `wrapFacadeAction`.

4. **[Tantangan] Latihan 4 — Refactor `getServerSideProps` Legacy ([`solusi/latihan-4`](solusi/latihan-4/README.md))**
   Ekstrak logika diskon anggota 10% yang semula menempel di payload `getServerSideProps` lama menjadi fungsi domain murni `applyMemberDiscountIdr(priceIdr, isMember)` di `src/legacy-gssp-discount.ts` dengan pembulatan integer eksplisit (`Math.floor`). Verifikasi skenario member dan non-member di `test/legacy-gssp-discount.test.ts`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4` lulus dengan `applyMemberDiscountIdr(100000, true)` mengembalikan `90000`, `applyMemberDiscountIdr(100000, false)` mengembalikan `100000`, dan hasilnya selalu berupa integer Rupiah tanpa pecahan float.

Setelah semua latihan selesai, jalankan verifikasi menyeluruh dari folder modul:

```powershell
pwsh -NoProfile -File .\kode\uji.ps1
```

## Ringkasan

- Clean Architecture di Next.js 16 App Router bertumpu pada arah ketergantungan satu arah: adapter server (`src/server/`), Facade (`src/app/actions/`), dan UI (`src/components/`) bergantung pada `src/domain/`, bukan sebaliknya.
- `CatalogPricePort` menerapkan Inversion of Control secara ringan menggunakan interface struktural TypeScript sehingga `executeCheckoutUseCase` dapat diuji langsung di Vitest tanpa runtime Next.js maupun database.
- Strategy pattern (`PaymentStrategy`) mengisolasi variasi biaya admin dan masa berlaku tiap metode pembayaran agar menambah kanal baru tidak memodifikasi alur checkout inti.
- Menandai adapter data dengan `import 'server-only'` dan memproyeksikan hanya `priceIdr` melindungi kolom internal seperti `supplierCostIdr` dari kebocoran ke browser (`BR-04`).
- Facade Server Action (`createPaymentFacadeAction`) memvalidasi `FormData` dengan Zod 4, mengabaikan nominal harga dari klien (`BR-01`), dan mengembalikan discriminated union (`FacadeResult`) agar kegagalan bisnis tampil rapi tanpa memicu error page generik di production.
- Seluruh kalkulasi uang diproses sebagai integer Rupiah (`BR-02`), sedangkan pemformatan tampilan via `Intl.NumberFormat('id-ID', ...)` ditempatkan di tepi presentasi UI.
- Migrasi dari Pages Router legacy (`getServerSideProps`, `pages/api/*.ts`) dilakukan bertahap dengan mengekstrak logika bisnis murni ke `src/domain/` terlebih dahulu sebelum mengalihkan rute ke App Router.

## Referensi resmi

- [Next.js Docs — Data Access Layer & Server-Only](https://nextjs.org/docs/app/guides/data-security)
- [Next.js Docs — Server Actions and Mutations](https://nextjs.org/docs/app/building-your-application/data-fetching/server-actions-and-mutations)
- [React Docs — Server Components](https://react.dev/reference/rsc/server-components)
- [TypeScript Docs — `satisfies` Operator](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html#the-satisfies-operator)
- [Vitest Docs — Configuration & Module Aliasing](https://vitest.dev/config/)
- [Zod Docs — Basic Usage & `safeParse`](https://zod.dev/basics)
- [MDN Web Docs — `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)

## Checkpoint capstone

- [x] Pola Clean Architecture (domain use-case murni terpisah dari adapter App Router + Strategy pembayaran + Repository Port `server-only`) diterapkan pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).
- [ ] Seluruh aturan baru pembayaran/diskon pada capstone sudah melalui Facade Server Action tervalidasi Zod 4, mengembalikan discriminated result, dan menjaga otoritas harga integer Rupiah di server (`BR-01`, `BR-02`, `BR-04`).

---

← [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [20 · Monorepo, shared design system & tooling](../20-monorepo-shared-design-system-dan-tooling/README.md) →
