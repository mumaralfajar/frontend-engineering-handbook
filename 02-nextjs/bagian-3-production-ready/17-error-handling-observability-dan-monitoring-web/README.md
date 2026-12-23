# Modul 17 · Error Handling, Observability & Monitoring Web

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±4 jam
>
> **Prasyarat:** Memahami App Router routing/layout, `proxy.ts`, dan keamanan UU PDP pada Modul 05–16.

Modul ini membahas perancangan sistem pemulihan error bertingkat di Next.js 16.5 App Router sekaligus pipeline observability dual-side (server, proxy, dan browser) yang patuh terhadap regulasi privasi Indonesia. Anda akan membangun mekanisme [Error Boundary](../../../05-lampiran/glosarium.md#error-boundary) per segmen, hook server `src/instrumentation.ts`, korelasi trace W3C berbasis [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry), serta redaksi PII sesuai [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) sehingga tim dapat mendiagnosis insiden checkout di production tanpa membocorkan data pelanggan maupun detail internal server.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membangun hirarki pemulihan error App Router memakai `error.tsx`, `global-error.tsx`, dan `not-found.tsx` yang mengisolasi kegagalan per segmen rute dan menyediakan alur pemulihan via `reset()`.
2. Mengonfigurasi `src/instrumentation.ts` dengan fungsi `register()` dan `onRequestError()` untuk menangkap kegagalan runtime pada [Server Component](../../../05-lampiran/glosarium.md#server-component), [Route Handler](../../../05-lampiran/glosarium.md#route-handler), Server Actions, dan `proxy.ts`.
3. Menerapkan generator dan parser header W3C `traceparent` untuk mengorelasikan log dan trace dari browser, lapisan [BFF](../../../05-lampiran/glosarium.md#bff) Next.js, hingga layanan pembayaran downstream.
4. Merancang lapisan redaksi PII terstruktur sebelum payload telemetri dikirim ke collector atau platform monitoring guna menjaga kepatuhan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).
5. Menguji perilaku Error Boundary dan pipeline telemetri dengan Vitest 5 serta memetakan migrasi dari `pages/_error.tsx` pada arsitektur Pages Router lama ke konvensi App Router.

## Konsep

### Masalah yang diselesaikan

Bayangkan puncak kampanye belanja akhir bulan di NusaMarket (`www.nusamarket.test`): ribuan pengunjung membuka katalog SEO-critical, membaca artikel review, lalu menekan tombol bayar pada checkout QRIS sandbox (`api.nusamarket.test`). Saat satu layanan upstream promo timeout dua detik, tanpa isolasi error yang tepat kegagalan satu segmen dapat merobohkan seluruh shell aplikasi—header, keranjang, dan navigasi lenyap menjadi layar putih. Konversi jatuh dan trafik organik ikut terancam bila status HTTP yang dikirim keliru.

Tantangan kedua adalah diagnosis pasca-insiden. Pada arsitektur [RSC](../../../05-lampiran/glosarium.md#rsc), error dapat muncul di `proxy.ts`, saat Server Component me-render HTML streaming, saat Route Handler atau Server Action gagal memanggil gateway QRIS, maupun saat [Client Component](../../../05-lampiran/glosarium.md#client-component) gagal di-hydrate di browser. Tanpa korelasi request ID dan trace ID, log yang tersebar memaksa engineer menebak akar masalah.

Tantangan ketiga adalah risiko kebocoran data. Membuang `request.headers`, body form, atau exception mentah ke platform seperti Sentry berisiko mengirimkan `cookie` sesi, `authorization`, `email`, atau `nik` pelanggan—melanggar prinsip minimisasi data UU No. 27 Tahun 2022 ([UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)). Modul ini menyatukan ketiganya: isolasi kegagalan per segmen, korelasi `error.digest` serta W3C `traceparent`, dan redaksi PII sebelum telemetri keluar dari aplikasi.

### Hirarki pemulihan error di App Router

Next.js 16 App Router membedakan **error yang diharapkan** (produk tidak ditemukan sehingga perlu status 404, atau validasi form ditolak) dari **exception tak terduga** (API timeout, DNS gagal, atau bug null saat render). Error yang diharapkan dimodelkan lewat return value atau fungsi `notFound()`, sedangkan exception tak terduga ditangkap oleh hirarki Error Boundary berikut:

| Berkas | Ruang Lingkup Tangkap | Catatan Arsitektur |
| --- | --- | --- |
| `not-found.tsx` | Pemanggilan `notFound()` atau URL tak cocok | HTTP `404` bersih (sebelum streaming selesai); Server Component murni |
| `error.tsx` | Exception di `page.tsx`, `loading.tsx`, dan child segmen | Wajib `'use client'`; menerima `error` (`digest`) dan `reset()` |
| `global-error.tsx` | Exception yang lolos hingga `RootLayout` | Wajib `'use client'`; wajib me-render `<html>` dan `<body>` sendiri |

Perhatikan urutan nesting internal App Router: di setiap folder segmen, `layout.tsx` membungkus `error.tsx`, dan `error.tsx` membungkus `page.tsx` serta turunannya. Akibatnya, `app/checkout/error.tsx` **tidak** dapat menangkap error dari `app/checkout/layout.tsx`. Untuk kegagalan layout, letakkan `error.tsx` di folder induknya; khusus `app/layout.tsx`, gunakan `app/global-error.tsx`.

```mermaid
flowchart TD
    Req["Request HTTP ke App Router"] --> Proxy["proxy.ts (Header Keamanan dan Redirect)"]
    Proxy --> Global["global-error.tsx (Fallback RootLayout)"]
    Global --> Layout["RootLayout (app/layout.tsx)"]
    Layout --> NotFound["not-found.tsx (Pemanggilan notFound)"]
    Layout --> SegErr["error.tsx (Error Boundary Segmen + reset)"]
    SegErr --> Page["page.tsx / Server Component"]
    Page -->|"Exception runtime server"| Hook["instrumentation.ts (onRequestError)"]
    Hook --> OTel["Collector OpenTelemetry (traceparent + PII redacted)"]
    Page -->|"digest terenkode"| SegErr
```

Mengapa `error.tsx` wajib diberi `'use client'`? React Error Boundary bergantung pada lifecycle class component di browser dan interaksi tombol `onClick={() => reset()}`. Saat diklik, Next.js me-render ulang segmen yang gagal tanpa hard reload sehingga state header atau keranjang tetap utuh; bila sumber masalah berasal dari Server Component, kombinasikan `reset()` dengan `router.refresh()` di dalam `startTransition`.

Pada production build, Next.js tidak mengirim pesan exception asli maupun stack trace server ke browser. Browser menerima objek `Error` generik berisi properti `digest`—kode referensi ringkas yang cocok dengan log server. Mekanisme ini mencegah kebocoran topologi infrastruktur sekaligus memberi pelanggan kode unik untuk tim support.

### Mekanisme internal `instrumentation.ts` dan `onRequestError`

Pada Next.js 16, `src/instrumentation.ts` menjadi titik masuk resmi observability server—menggantikan pola lama yang menyisipkan SDK monitoring secara acak di helper database. Berkas ini mengekspor dua hook:

1. **`register()`**: Dipanggil sekali saat instance server menyala untuk menginisialisasi SDK OpenTelemetry (`service.name: 'nusamarket-web'`) atau Sentry. Cek `process.env.NEXT_RUNTIME` sebelum dynamic `import()` modul khusus Node.js agar kompilasi Edge runtime tidak gagal.
2. **`onRequestError(err, request, context)`**: Dipanggil otomatis saat terjadi exception tak tertangani di Server Component, Route Handler, Server Action, maupun `proxy.ts`. Argumen `context` membawa `routerKind`, `routePath`, `routeType` (`render`, `route`, `action`, atau `proxy`), dan `revalidateReason`.

Atribut `routeType` dan `revalidateReason` memudahkan triase: tim dapat langsung memisahkan lonjakan error checkout aktif dari kegagalan background revalidation artikel editorial. Karena berjalan di jalur kritis kegagalan, `onRequestError` tidak boleh me-throw exception baru atau melakukan panggilan jaringan sinkron tanpa timeout agar tidak memperparah *error storm*. Gunakan buffer asinkron dengan *drop policy* bila collector sedang lambat.

### Korelasi distributed tracing dengan W3C `traceparent` dan OpenTelemetry

Observability bertumpu pada tiga pilar: **logs** (catatan kejadian diskrit), **metrics** (agregat deret waktu seperti error rate dan latensi p95), serta **traces** (jejak satu request lintas layanan). Di NusaMarket, log tunggal Next.js jarang cukup untuk menjelaskan keterlambatan checkout QRIS; distributed tracing berbasis [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry) menyatukan visibilitas itu lewat header HTTP standar **W3C `traceparent`**:

```text
00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
│  │                                │                │
│  │                                │                └─ trace-flags (2 hex, 01 = sampled)
│  │                                └─ parent-id / span-id (16 hex, 8 byte)
│  └─ trace-id (32 hex, 16 byte)
└─ version (2 hex, saat ini '00')
```

Setiap bagian memiliki peran teknis yang spesifik. Nilai `version` bernilai `00` untuk versi spesifikasi saat ini. `trace-id` sepanjang 32 karakter heksadesimal (128-bit) adalah identitas global yang tetap sama di seluruh hop perjalanan satu request—mulai dari edge proxy, server Next.js, layanan cart, hingga service checkout QRIS. Sebaliknya, `parent-id` (atau `span-id` sepanjang 16 karakter heksadesimal, 64-bit) berubah di setiap hop untuk merepresentasikan unit kerja spesifik dan membentuk pohon hubungan induk-anak (*parent-child span*). Terakhir, `trace-flags` bit-field dua karakter heksadesimal menandakan keputusan sampling: nilai `01` memberi tahu layanan downstream bahwa trace ini terpilih untuk direkam (*sampled*), sedangkan `00` menandakan trace dilewati guna menghemat biaya penyimpanan.

```mermaid
sequenceDiagram
    participant Browser as Browser Pengguna
    participant Proxy as Next.js proxy.ts
    participant RSC as Server Component / Action
    participant QRIS as Backend Checkout QRIS
    participant OTel as Collector OTel

    Browser->>Proxy: POST /checkout (tanpa atau dengan traceparent)
    Proxy->>RSC: Teruskan header traceparent (00-traceId-spanA-01)
    RSC->>QRIS: fetch api.nusamarket.test (00-traceId-spanB-01)
    QRIS-->>RSC: 504 Gateway Timeout
    RSC-->>OTel: onRequestError (digest + traceId + PII redacted)
    RSC-->>Browser: error.tsx dengan Kode referensi digest
```

Satu keputusan arsitektur penting pada distributed tracing adalah strategi **sampling**. Menyimpan 100 persen trace pada trafik e-commerce tinggi akan memicu biaya collector dan penyimpanan yang sangat mahal sekaligus meningkatkan beban CPU serialisasi. Oleh karena itu, tim production umumnya memakai kombinasi *head-based sampling* (misalnya merekam 5–10 persen trafik normal halaman katalog) dan *tail-based sampling* di OpenTelemetry Collector (selalu mempertahankan 100 persen trace yang menghasilkan HTTP status `5xx`, memiliki `error.digest`, atau melampaui batas latensi tertentu). Pendekatan hibrida ini menjaga tagihan observabilitas tetap terkendali tanpa kehilangan jejak insiden langka pada checkout pelanggan.

Untuk keamanan, parser header `traceparent` dari luar tidak boleh dipercaya begitu saja. Jika request publik datang dengan format `traceparent` rusak, panjang berlebih, karakter non-heksadesimal, atau seluruh bit bernilai nol (`0000...`), sistem harus mengabaikannya dan menghasilkan `traceId` baru secara aman menggunakan generator kriptografis (`crypto.getRandomValues`)—bukan memasukkan string mentah dari klien langsung ke log atau database.

### Redaksi PII terstruktur sesuai UU PDP sebelum telemetri keluar

Kepatuhan terhadap UU No. 27 Tahun 2022 ([UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)) mencakup seluruh pipeline observability, sebab platform pihak ketiga seperti Sentry atau log collector sering memiliki akses baca lintas tim dan masa retensi panjang. Request checkout NusaMarket kerap membawa `email`, `nik`, nomor telepon, `cookie` sesi, `authorization`, dan `token`. Membuang objek tersebut mentah-mentah mengubah bug teknis biasa menjadi insiden kebocoran data pribadi.

Terapkan **defense in depth** di dua titik:

1. **Di sumber (in-process)**: Jalankan `redactTelemetryPayload` di `onRequestError` dan hook `beforeSend` sebelum data dikirim, mengganti nilai sensitif dengan `'[REDACTED_UU_PDP]'`.
2. **Di collector**: Pasang processor penghapusan atribut pada OpenTelemetry Collector sebagai jaring pengaman kedua.

Secara arsitektur, **allowlist** (hanya meneruskan field aman seperti `routePath`, `method`, `digest`, `traceparent`) lebih aman daripada **denylist** yang bisa terlewat saat developer menambah field baru seperti `ktpNumber`. Waspadai pula kebocoran PII di dalam URL query string (`/verifikasi?email=sari@nusamarket.test`) maupun pesan error bebas; selalu normalisasi rute ke template segmen (`/produk/[slug]`).

### Monitoring Core Web Vitals dan error budget di sisi client

Error fungsional yang menghasilkan layar merah hanyalah separuh cerita. Di platform consumer e-commerce dan editorial seperti NusaMarket, degradasi performa ekstrem juga terasa seperti kegagalan bagi pengguna: tombol keranjang yang terasa macet saat flash sale, atau gambar hero artikel review yang terlambat muncul sehingga pengunjung kembali ke hasil pencarian Google. Oleh karena itu, monitoring web modern menyatukan sinyal error runtime dengan metrik [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) dari pengguna nyata (*Real User Monitoring* / RUM):

- **[TTFB](../../../05-lampiran/glosarium.md#ttfb) (Time to First Byte)**: Menunjukkan kesehatan lapisan CDN, `proxy.ts`, [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer), dan server Next.js. Lonjakan TTFB sering menjadi sinyal awal saturasi backend sebelum error 504 mulai membanjiri `onRequestError`.
- **[LCP](../../../05-lampiran/glosarium.md#lcp) (Largest Contentful Paint)**: Target persentil ke-75 di bawah atau sama dengan `2500 ms`, sangat menentukan daya saing SEO halaman katalog produk dan artikel editorial.
- **[INP](../../../05-lampiran/glosarium.md#inp) (Interaction to Next Paint)**: Target `<= 200 ms`, mengukur responsivitas browser ketika pengguna mengetik di kotak pencarian, membuka filter, atau menekan tombol tambah ke keranjang.
- **[CLS](../../../05-lampiran/glosarium.md#cls) (Cumulative Layout Shift)**: Target `<= 0.1`, mendeteksi pergeseran tata letak akibat fallback loading, banner error, atau gambar tanpa reservasi dimensi.

Di Next.js App Router, hook `useReportWebVitals` pada Client Component khusus dapat mengirim sampel metrik tersebut memakai `navigator.sendBeacon()` agar tidak menunda navigasi atau memperlambat unload halaman. Sebagaimana error tracking, data RUM harus disampling dan disanitasi agar tidak mengirim path berisi token sensitif maupun ID pengguna mentah.

Agar tim tidak tenggelam dalam lautan alert palsu (*alert fatigue*), gabungkan error tracking dan metrik ke dalam kerangka **SLO (Service Level Objective)** dan **error budget**. Contohnya, untuk alur kritis `/checkout`, NusaMarket dapat menetapkan target keberhasilan request server 99,9 persen dalam jendela 30 hari—yang berarti terdapat error budget 0,1 persen untuk kegagalan tak terduga. Alert bangun malam (*paging*) hanya berbunyi ketika *burn rate* error budget menembus ambang cepat, bukan setiap kali satu browser dengan ekstensi pemblokir iklan menghasilkan exception JavaScript tunggal.

### Legacy Bridge Note

Banyak tim enterprise yang sedang melakukan migrasi bertahap dari Next.js Pages Router (`pages/`) ke App Router (`app/`) masih membawa pola penanganan error dan observability warisan. Memahami padanan keduanya mencegah regresi operasional selama masa transisi koeksistensi dua router tersebut:

| Pola Legacy (Pages Router / Infrastruktur Lama) | Padanan Modern (Next.js 16 App Router) | Implikasi Observability & Keamanan |
| --- | --- | --- |
| `pages/_error.tsx` tunggal berbasis `res.statusCode` | Dipisah menjadi `not-found.tsx` (404), `error.tsx` (segmen), dan `global-error.tsx` (root) | Kegagalan lokal terisolasi; status 404 SEO bersih; pengguna bisa mencoba ulang via `reset()` |
| HOC autentikasi berbasis `getInitialProps` yang membungkus error | Verifikasi sesi di DAL server (`"server-only"`) + `proxy.ts` optimistik | Menghindari `getInitialProps` yang mematikan optimasi statis; error sesi terdeteksi jelas di `onRequestError` |
| `middleware.ts` untuk injeksi correlation ID & header | `src/proxy.ts` (konvensi resmi Next.js 16) + `instrumentation.ts` | Batas arsitektur lebih tegas: intercept jaringan di proxy, observability runtime di instrumentation |
| CSP statis `unsafe-inline` di konfigurasi Nginx untuk script analitik | CSP ketat berbasis nonce di `proxy.ts` + endpoint telemetry same-origin/allowlisted | Mencegah XSS tanpa menghambat pengiriman RUM dan report error |

Saat masa migrasi berjalan paralel, pastikan `onRequestError` memeriksa nilai `context.routerKind` (`'App Router'` vs `'Pages Router'`). Dengan membedakan tag router pada log collector, tim dapat melihat secara objektif apakah lonjakan error berasal dari rute legacy `pages/` yang belum dimigrasi atau dari rute baru di `app/`. Selain itu, hindari menyalin mentah logika `getInitialProps` dari `pages/_error.tsx` ke dalam Server Component baru karena App Router menangani aliran data dan serialisasi status HTTP secara fundamental berbeda.

## Praktik

Pada bagian ini kita menelusuri implementasi nyata yang sudah tersedia dan dapat dijalankan di folder `./kode/` modul ini. Setiap cuplikan berkas di bawah ini disalin verbatim dari repository sehingga Anda dapat langsung membandingkannya dengan berkas kerja Anda.

### Langkah 1 · Memahami struktur project dan konfigurasi dasar

Project demo Modul 17 memakai baseline Next.js 16.5.1, React 19.3.1, TypeScript 7.0.2 strict mode, dan Vitest 5.1.2 dengan lingkungan `jsdom` untuk pengujian unit serta komponen Client. Mari kita periksa terlebih dahulu `package.json`, `next.config.ts`, dan `vitest.config.ts` di dalam `./kode/`.

```json
{
  "name": "nusamarket-m17-error-observability-otel",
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
    "@testing-library/user-event": "14.6.15",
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

Konfigurasi Next.js dan Vitest dibuat minimal dan eksplisit. `reactStrictMode: true` membantu mendeteksi efek samping ganda saat pengembangan agar tidak menghasilkan laporan error atau span telemetri duplikat secara diam-diam.

```typescript
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

```typescript
// File: vitest.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

Selanjutnya, periksa `layout.tsx` dan `page.tsx` yang membentuk kerangka aplikasi NusaMarket untuk demo Modul 17. Keduanya adalah Server Component secara default sehingga tidak menambahkan beban JavaScript klien yang tidak diperlukan.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Modul 17 Next.js — Error Handling & Observability',
  description: 'App Router error.tsx, global-error.tsx, instrumentation.ts, dan OpenTelemetry',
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
  return (
    <main>
      <h1>NusaMarket · Observability & Pemulihan Error (M17)</h1>
      <p>Terhubung dengan instrumentation.ts OpenTelemetry dan UU PDP PII redaction.</p>
    </main>
  );
}
```

### Langkah 2 · Membangun utilitas W3C `traceparent` dan redaksi PII UU PDP

Inti utilitas observability berada pada `src/lib/telemetry.ts`. Berkas ini memiliki tiga fungsi murni tanpa dependensi eksternal: `createTraceparent` untuk memformat header W3C `traceparent`, `parseTraceparent` untuk mengekstrak dan memvalidasi header masuk, serta `redactTelemetryPayload` untuk menyamarkan key sensitif yang diatur dalam `Set` `PII_KEYS`.

```typescript
// File: src/lib/telemetry.ts
const PII_KEYS = new Set(['email', 'nik', 'cookie', 'authorization', 'token']);

export function createTraceparent(traceIdHex: string, spanIdHex: string): string {
  const trace = traceIdHex.toLowerCase().padStart(32, '0').slice(0, 32);
  const span = spanIdHex.toLowerCase().padStart(16, '0').slice(0, 16);
  return `00-${trace}-${span}-01`;
}

export function parseTraceparent(header: string | null): {
  readonly traceId: string;
  readonly spanId: string;
} | null {
  if (!header) return null;
  const match = /^00-([0-9a-f]{32})-([0-9a-f]{16})-[0-9a-f]{2}$/i.exec(header.trim());
  if (!match || !match[1] || !match[2]) return null;
  return { traceId: match[1].toLowerCase(), spanId: match[2].toLowerCase() };
}

export function redactTelemetryPayload<T extends Record<string, unknown>>(
  payload: T,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    out[k] = PII_KEYS.has(k.toLowerCase()) ? '[REDACTED_UU_PDP]' : v;
  }
  return out;
}
```

Perhatikan bagaimana `parseTraceparent` menggunakan regex terjangkar ketat (`^...$`), memeriksa batas null/undefined, serta menormalisasi hasil ke huruf kecil agar konsisten saat dibandingkan lintas layanan. Sementara itu, pada kode production nyata, `redactTelemetryPayload` perlu diperluas agar berjalan rekursif untuk nested object, memeriksa array, serta menolak `traceId` atau `spanId` yang seluruh digitnya nol sesuai aturan spesifikasi W3C Trace Context.

### Langkah 3 · Mengonfigurasi `src/instrumentation.ts` dengan `register()` dan `onRequestError()`

Sekarang kita memasang titik masuk observability server pada `src/instrumentation.ts`. Pada demo ini, `telemetrySink` berfungsi sebagai penampung in-memory deterministik agar pengujian Vitest dapat memverifikasi isi record tanpa harus menyalakan server OpenTelemetry Collector eksternal.

```typescript
// File: src/instrumentation.ts
import type { Instrumentation } from 'next';
import { createTraceparent, redactTelemetryPayload } from './lib/telemetry';

export const telemetrySink: Record<string, unknown>[] = [];

export function register() {
  telemetrySink.push({
    event: 'otel.register',
    service: 'nusamarket-web',
  });
}

export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err
      ? String((err as { digest?: unknown }).digest ?? '')
      : '';

  const record = redactTelemetryPayload({
    event: 'next.request.error',
    path: request.path,
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    digest,
    traceparent: createTraceparent('11112222333344445555666677778888', 'aaaabbbbccccdddd'),
    cookie: request.headers['cookie'] ?? '',
  });
  telemetrySink.push(record);
};
```

Amati tiga hal penting di berkas ini. Pertama, tipe `Instrumentation.onRequestError` diimpor dari `'next'` sehingga parameter `err`, `request`, dan `context` memperoleh pemeriksaan tipe strict dari TypeScript 7. Kedua, properti `digest` diekstrak secara defensif karena JavaScript memperbolehkan kode me-throw nilai non-`Error` (seperti string atau objek literal). Ketiga, seluruh record—termasuk `cookie` dari `request.headers`—dilewatkan terlebih dahulu ke `redactTelemetryPayload` sebelum masuk ke `telemetrySink`. Pada aplikasi production, nilai `traceparent` dibaca dari header request masuk atau dibangkitkan secara acak per request via `crypto.getRandomValues`, lalu record diekspor ke endpoint OTLP (`https://collector.nusamarket.test`) secara asinkron.

### Langkah 4 · Menyusun hirarki `error.tsx`, `global-error.tsx`, dan `not-found.tsx`

Tahap berikutnya adalah membangun ketiga berkas pemulihan error App Router di `src/app/`. Dimulai dari `src/app/error.tsx` yang bertindak sebagai Error Boundary segmen:

```tsx
// File: src/app/error.tsx
'use client';

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section role="alert" data-testid="route-error-boundary">
      <h2>Terjadi kendala saat memuat halaman NusaMarket</h2>
      {error.digest && <p data-testid="error-digest">Kode referensi: {error.digest}</p>}
      <button type="button" onClick={() => reset()}>
        Coba Lagi
      </button>
    </section>
  );
}
```

Perhatikan penggunaan `role="alert"` agar screen reader langsung mengumumkan kondisi gagal kepada pengguna teknologi bantu, serta tombol dengan `type="button"` agar tidak secara tak sengaja memicu submit form bila komponen terpasang di dalam konteks halaman checkout.

Berikutnya adalah `src/app/global-error.tsx` yang menjadi fallback terakhir ketika `RootLayout` sendiri mengalami exception runtime:

```tsx
// File: src/app/global-error.tsx
'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body>
        <main role="alert">
          <h1>Gangguan Sistem NusaMarket</h1>
          {error.digest && <p>Kode referensi: {error.digest}</p>}
          <button type="button" onClick={() => reset()}>
            Muat Ulang Aplikasi
          </button>
        </main>
      </body>
    </html>
  );
}
```

Karena `global-error.tsx` menggantikan `RootLayout`, ia wajib mengembalikan `<html>` beserta atribut `lang="id"` dan tag `<body>`. Terakhir, `src/app/not-found.tsx` menyediakan halaman HTTP 404 bersih tanpa direktif `'use client'`:

```tsx
// File: src/app/not-found.tsx
import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <main>
      <h1>404 — Halaman Tidak Ditemukan</h1>
      <Link href="/">Kembali ke Beranda</Link>
    </main>
  );
}
```

### Langkah 5 · Menulis test Vitest untuk Error Boundary dan telemetri

Untuk memastikan batas error, korelasi `digest`, redaksi PII, dan parser `traceparent` tidak mengalami regresi saat refactor, berkas `test/observability-errors.test.tsx` memverifikasi dua alur inti sekaligus menggunakan Vitest 5 dan Testing Library.

```tsx
// File: test/observability-errors.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RouteError from '../src/app/error';
import { onRequestError, register, telemetrySink } from '../src/instrumentation';
import { createTraceparent, parseTraceparent } from '../src/lib/telemetry';

beforeEach(() => {
  telemetrySink.length = 0;
});

afterEach(() => {
  cleanup();
});

describe('Modul 17 Next.js — Error Boundaries, instrumentation.ts & OTel', () => {
  it('menampilkan digest pada error.tsx dan memanggil reset() saat diklik', async () => {
    const user = userEvent.setup();
    const reset = vi.fn();
    const err = Object.assign(new Error('DB timeout'), { digest: 'DIGEST-NM-17' });

    render(<RouteError error={err} reset={reset} />);
    expect(screen.getByTestId('error-digest').textContent).toContain('DIGEST-NM-17');

    await user.click(screen.getByRole('button', { name: /coba lagi/i }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('mencatat register() dan onRequestError() dengan PII ter-redaksi serta traceparent W3C', () => {
    register();
    expect(telemetrySink[0]).toEqual({ event: 'otel.register', service: 'nusamarket-web' });

    const err = Object.assign(new Error('Upstream 500'), { digest: 'DIG-99' });
    onRequestError(
      err,
      { path: '/checkout', method: 'POST', headers: { cookie: 'secret=abc' } },
      { routerKind: 'App Router', routePath: '/checkout', routeType: 'route', revalidateReason: undefined },
    );

    const last = telemetrySink[1] as Record<string, unknown>;
    expect(last['cookie']).toBe('[REDACTED_UU_PDP]');
    expect(last['digest']).toBe('DIG-99');

    const tp = createTraceparent('11112222333344445555666677778888', 'aaaabbbbccccdddd');
    expect(parseTraceparent(tp)?.traceId).toBe('11112222333344445555666677778888');
  });
});
```

### Menjalankan dan menguji

Masuk ke folder `./kode/` terlebih dahulu untuk memasang dependensi dan menjalankan unit test, lalu jalankan skrip verifikasi menyeluruh `uji.ps1` yang turut menguji build Next.js, typecheck TypeScript 7, seluruh solusi latihan, validasi header berkas, serta pemeriksaan encoding.

```powershell
Set-Location .\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `uji.ps1` (seluruh 7 pemeriksaan lulus):

```text
=== Menguji Modul 17 Next.js · Error Handling & Observability ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] instrumentation.ts, error.tsx & global-error.tsx terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 17 Next.js).
```

## Konvensi & best practice production

Menjalankan aplikasi e-commerce seperti NusaMarket di production menuntut disiplin observability yang konsisten agar log bernilai tinggi saat insiden terjadi, tetap hemat biaya, dan tidak menciptakan risiko keamanan baru.

> [!IMPORTANT]
> **Di production:** Korelasikan properti `error.digest` yang tampil di `error.tsx` dengan `digest` dan `traceId` pada log `onRequestError` di server. Pelanggan cukup menyebutkan kode referensi singkat tersebut saat menghubungi support NusaMarket tanpa pernah melihat stack trace, nama tabel, atau alamat internal server di browser.

Terapkan konvensi operasional berikut pada codebase Next.js tim Anda:

- **Gunakan structured JSON logging dengan skema stabil.** Hindari merangkai string log bebas seperti `console.log('Error checkout ' + path)`. Gunakan field konsisten (`timestamp`, `level`, `service`, `env`, `routerKind`, `routePath`, `routeType`, `traceId`, `spanId`, `digest`, `durationMs`) agar alat pencarian log seperti Loki atau Elasticsearch dapat membuat filter dan agregasi secara presisi.
- **Format nominal uang secara deterministik di UI maupun pesan audit.** Simpan seluruh nominal transaksi QRIS sebagai integer Rupiah (tanpa floating point) lalu format hanya di lapisan presentasi menggunakan `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amountIdr)`. Di dalam log telemetri, catat `amountIdr` sebagai integer agar kalkulasi dampak insiden (misalnya total nilai keranjang terdampak gangguan gateway) tidak mengalami galat pembulatan.
- **Upload source maps secara privat pada pipeline CI.** Agar stack trace error di sisi browser tetap dapat dibaca manusia meskipun JavaScript production di-minify, unggah source maps langsung ke platform error tracking (misalnya Sentry) menggunakan token build, lalu **hapus** berkas `.map` dari artifact publik yang di-deploy ke CDN agar kode sumber tidak dapat diunduh sembarangan.
- **Normalisasi rute untuk mencegah ledakan kardinalitas metrik.** Jangan pernah memakai URL mentah seperti `/produk/sepatu-lari-42?utm=promo&email=sari@nusamarket.test` sebagai label metrik Prometheus atau OpenTelemetry. Gunakan pola segmen `context.routePath` (misalnya `/produk/[slug]`) agar jumlah seri waktu tidak membengkak dan melumpuhkan backend monitoring.
- **Terapkan graceful degradation pada pipeline telemetri.** Kegagalan menghubungi collector (`collector.nusamarket.test`) tidak boleh pernah menggagalkan alur checkout pelanggan. Gunakan exporter non-blocking dengan buffer terbatas, timeout singkat, dan fallback lokal terbatas saat collector mengalami gangguan.
- **Lindungi retensi dan akses log sesuai UU PDP.** Tetapkan kebijakan rotasi otomatis (misalnya retensi log debug 7–14 hari dan log audit ter-redaksi sesuai regulasi internal), batasi akses dashboard observability berdasarkan prinsip *least privilege*, dan lakukan audit berkala dengan test otomatis yang menembakkan payload dummy berisi `email` dan `nik` untuk memastikan tidak ada regresi pada redaktor PII.
- **Sediakan correlation ID dari sisi client ke server.** Pada aksi pengguna penting seperti submit checkout, sertakan header `traceparent` atau `x-request-id` jika permintaan melewati endpoint browser yang terkontrol CORS/same-origin, serta jaga agar tidak menaruh ID sensitif di dalam URL.

## Kesalahan umum (anti-pattern)

Berikut empat kesalahan arsitektur yang paling sering terjadi saat tim mengimplementasikan error handling dan observability di Next.js App Router.

### 1. Mengira `error.tsx` dapat menangkap error dari `layout.tsx` di folder yang sama

```tsx
// File: src/app/checkout/error.tsx (salah — tidak akan menangkap error checkout/layout.tsx)
// Pseudo-code, tidak untuk dijalankan
export default function CheckoutError({ error }: { error: Error }) {
  return <p>Gagal di checkout: {error.message}</p>;
}
```

Akibatnya: Pertama, tanpa direktif `'use client'`, build Next.js langsung gagal karena Error Boundary wajib berupa Client Component. Kedua, meskipun sudah diberi `'use client'`, exception yang di-throw oleh `src/app/checkout/layout.tsx` berada *di luar* `error.tsx` segmen yang sama sehingga tetap menembus naik ke parent atau merobohkan seluruh shell aplikasi.

```tsx
// File: src/app/checkout/error.tsx (benar — dengan 'use client', digest, dan reset)
'use client';

export default function CheckoutError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section role="alert">
      <h2>Checkout sementara tidak dapat dimuat</h2>
      {error.digest && <p>Kode referensi: {error.digest}</p>}
      <button type="button" onClick={() => reset()}>
        Coba Lagi
      </button>
    </section>
  );
}
```

Untuk menangkap kegagalan di `src/app/checkout/layout.tsx`, tempatkan `error.tsx` di folder induknya (`src/app/error.tsx`), dan sediakan `src/app/global-error.tsx` khusus untuk `RootLayout`.

### 2. Mengirim header dan payload request mentah ke collector tanpa redaksi PII

```typescript
// File: src/instrumentation.ts (salah — membocorkan cookie, token, dan email)
// Pseudo-code, tidak untuk dijalankan
export const onRequestError = (err: unknown, request: { path: string; headers: Record<string, string> }) => {
  sendToExternalCollector({
    error: String(err),
    path: request.path,
    headers: request.headers, // Berisi cookie sesi dan authorization token!
  });
};
```

Akibatnya: Nilai rahasia seperti `cookie` sesi pelanggan, bearer token `authorization`, atau `email`/`nik` yang muncul pada pesan error langsung terekam permanen di server collector pihak ketiga dan melanggar kepatuhan UU PDP.

```typescript
// File: src/instrumentation.ts (benar — lewat redaksi deterministik sebelum dikirim)
import type { Instrumentation } from 'next';
import { redactTelemetryPayload } from './lib/telemetry';

export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err
      ? String((err as { digest?: unknown }).digest ?? '')
      : '';

  const safeRecord = redactTelemetryPayload({
    event: 'next.request.error',
    routePath: context.routePath,
    routerKind: context.routerKind,
    method: request.method,
    digest,
    cookie: request.headers['cookie'] ?? '',
  });
  sendToExternalCollector(safeRecord);
};
```

> [!WARNING]
> **Jebakan:** Jangan pernah mengirim stack trace mentah atau data PII (`email`, `nik`, `token`, `cookie`, `authorization`) langsung ke Sentry atau OpenTelemetry Collector tanpa melewati fungsi redaksi seperti `redactTelemetryPayload`. Jika satu pesan error dari backend memuat query string atau nilai input pengguna, redaksi di collector saja tidak cukup—lakukan sanitasi sedekat mungkin di sumber sebelum payload meninggalkan proses aplikasi.

### 3. Menampilkan `error.message` atau stack trace internal langsung di UI pengguna

```tsx
// File: src/app/error.tsx (salah — mengekspos detail internal server saat development/custom error)
// Pseudo-code, tidak untuk dijalankan
'use client';

export default function RouteError({ error }: { error: Error }) {
  return (
    <pre>
      {error.message}
      {error.stack}
    </pre>
  );
}
```

Akibatnya: Selain menghadirkan pengalaman UI yang membingungkan bagi pembeli ritel, menampilkan detail teknis berisiko membuka nama endpoint internal, versi library, atau struktur query saat terjadi kesalahan konfigurasi lingkungan.

```tsx
// File: src/app/error.tsx (benar — pesan ramah pengguna + kode referensi digest)
'use client';

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section role="alert">
      <h2>Terjadi kendala saat memuat halaman NusaMarket</h2>
      {error.digest && <p>Kode referensi: {error.digest}</p>}
      <button type="button" onClick={() => reset()}>
        Coba Lagi
      </button>
    </section>
  );
}
```

### 4. Menelan `notFound()` atau `redirect()` di dalam blok `try/catch` Server Component

```typescript
// File: src/app/produk/[slug]/page.tsx (salah — mematahkan kontrol alur Next.js)
// Pseudo-code, tidak untuk dijalankan
import { notFound } from 'next/navigation';

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const product = await fetchProduct(slug);
    if (!product) notFound(); // Secara internal me-throw error kontrol khusus Next.js!
    return <h1>{product.name}</h1>;
  } catch {
    return <p>Gagal memuat produk</p>; // 404 berubah menjadi 200 OK palsu!
  }
}
```

Akibatnya: Baik `notFound()` maupun `redirect()` di Next.js bekerja dengan cara me-throw sinyal kontrol khusus. Blok `catch` yang rakus menelan sinyal tersebut sehingga halaman produk yang sebenarnya sudah tidak ada malah dikembalikan sebagai HTTP `200 OK` berisi pesan error generik—merusak indeks SEO (*soft 404*) sekaligus menyamarkan alur navigasi.

```typescript
// File: src/app/produk/[slug]/page.tsx (benar — panggil notFound() di luar try/catch)
import { notFound } from 'next/navigation';

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let product = null;

  try {
    product = await fetchProduct(slug);
  } catch (err) {
    throw err; // Biarkan error.tsx dan onRequestError menanganinya secara terpusat
  }

  if (!product) {
    notFound();
  }

  return <h1>{product.name}</h1>;
}
```

## Di dunia nyata

Pada platform consumer e-commerce dan editorial berskala besar seperti skenario NusaMarket (`www.nusamarket.test`), tim engineering menghadapi pola operasional yang sangat berbeda dibanding dashboard internal. Trafik tidak merata: mayoritas waktu berjalan stabil, lalu tiba-tiba melonjak drastis ketika artikel review produk viral di pencarian atau ketika flash sale dibuka pada jam tertentu. Dalam situasi tersebut, perbedaan antara tim yang siap dan tim yang kewalahan sering ditentukan oleh seberapa cepat mereka mampu mengisolasi sumber masalah dari gejala.

Sebagai gambaran umum praktik industri, tim web platform biasanya membangun alur triase berbasis tiga langkah saat alert *checkout error rate* berbunyi. Pertama, engineer on-call memeriksa dashboard SLO untuk melihat `routePath` dan `routeType` yang mengalami lonjakan dari metadata `onRequestError`—apakah masalah terkonsentrasi pada `route` `/api/checkout/qris` atau pada `render` `/checkout`. Kedua, engineer mengambil satu `traceId` dari span gagal dengan tail-based sampling, lalu menelusuri waterfall trace dari edge `proxy.ts`, server Next.js, hingga service downstream untuk memastikan apakah hambatan berasal dari timeout gateway pembayaran atau lonjakan latensi query katalog. Ketiga, selama layanan pembayaran sedang pulih, `error.tsx` pada segmen checkout menahan dampak agar pengguna tetap dapat mengakses beranda, melihat artikel, dan menyimpan keranjang tanpa harus mengalami kerusakan aplikasi total.

Pada sisi layanan pelanggan (*customer support*), korelasi `error.digest` menjadi jembatan komunikasi yang sangat efektif. Ketika seorang pembeli mengirimkan tangkapan layar bertuliskan kode referensi `DIG-99` akibat pembayaran sebesar `Rp249.000` gagal terkonfirmasi, agen support cukup menempelkan kode tersebut ke alat pencarian log internal ter-otorisasi. Engineer kemudian dapat mencocokkan log `next.request.error` dengan trace backend dalam hitungan menit tanpa perlu meminta pengguna mengirim informasi pribadi tambahan atau screenshot developer console browser yang rawan memuat cookie sesi.

Terakhir, untuk halaman editorial dan katalog yang sangat bergantung pada SEO organik, monitoring status code SSR (`404` vs `500` vs `200` soft-404) berjalan berdampingan dengan pemantauan Core Web Vitals. Regresi kecil pada ukuran komponen Client atau blokir font di halaman ulasan produk dapat terdeteksi lewat kenaikan persentil ke-75 LCP atau INP sebelum berdampak nyata pada peringkat pencarian. Semua telemetri ini diringkas secara transparan dalam tinjauan operasional berkala sehingga perbaikan stabilitas mendapat prioritas sejajar dengan peluncuran fitur bisnis baru.

## Latihan

Empat latihan berjenjang di bawah ini melatih keterampilan inti modul ini secara mandiri. Referensi solusi beserta unit test masing-masing tersedia di subfolder `./solusi/latihan-1` hingga `./solusi/latihan-4`.

1. **[Dasar] Parser & Generator W3C `traceparent` (`solusi/latihan-1`):** Implementasikan `formatTraceparent(traceId, spanId)` dan `extractTraceId(header)` pada `src/w3c-trace.ts` untuk membentuk dan memvalidasi header `traceparent` format W3C (`00-<32hex>-<16hex>-01`) sebagai fondasi propagasi [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry).
   - *Kriteria selesai:* `formatTraceparent('a'.repeat(32), 'b'.repeat(16))` menghasilkan string valid berawalan `00-` dan berakhiran `-01`, `extractTraceId` mengembalikan 32 karakter heksadesimal huruf kecil untuk input valid serta `null` untuk header tak valid, dan seluruh perintah `pnpm run typecheck && pnpm test` di `solusi/latihan-1` lulus.

2. **[Dasar] Redaktor PII Telemetri UU PDP (`solusi/latihan-2`):** Implementasikan `redactTelemetryRecord(record)` pada `src/pii-redactor.ts` yang menyamarkan key sensitif (`email`, `nik`, `authorization`, dan `cookie`, tanpa membedakan huruf besar-kecil) menjadi `'[REDACTED]'` sambil tetap mempertahankan metadata operasional aman seperti `route`.
   - *Kriteria selesai:* Objek input berisi `route: '/checkout'`, `email: 'budi@nusamarket.test'`, dan `nik: '3273010101950001'` menghasilkan nilai `[REDACTED]` untuk kedua field sensitif tanpa mengubah nilai `route`, tidak memodifikasi objek input asli secara mutasi, dan `pnpm run typecheck && pnpm test` di `solusi/latihan-2` lulus.

3. **[Menengah] Error Boundary `error.tsx` & `reset()` (`solusi/latihan-3`):** Bangun komponen UI `SegmentErrorView` pada `src/segment-error-view.tsx` yang menerima prop `digest` dan `onReset`, menampilkan kode error di dalam elemen `role="alert"`, serta memicu callback `onReset` saat pengguna menekan tombol `Muat Ulang Segmen`.
   - *Kriteria selesai:* Test Testing Library memverifikasi elemen `role="alert"` menampilkan string `digest` (misalnya `DIG-404`), klik tombol memanggil `onReset` tepat satu kali, dan `pnpm run typecheck && pnpm test` di `solusi/latihan-3` lulus.

4. **[Tantangan] Adapter Migrasi `pages/_error.tsx` ke App Router (`solusi/latihan-4`):** Rancang helper migrasi `mapLegacyErrorStatusToAppRouterFile(statusCode, isRootLayoutFailure)` pada `src/legacy-error-mapper.ts` yang memetakan status HTTP legacy `404` ke `'not-found.tsx'`, kegagalan segmen `5xx` ke `'error.tsx'`, dan kegagalan `RootLayout` ke `'global-error.tsx'`.
   - *Kriteria selesai:* Pemanggilan dengan `404` mengembalikan `'not-found.tsx'`, `500` tanpa flag root mengembalikan `'error.tsx'`, `500` dengan `isRootLayoutFailure = true` mengembalikan `'global-error.tsx'`, dan `pnpm run typecheck && pnpm test` di `solusi/latihan-4` lulus.

## Ringkasan

- App Router membagi pemulihan error menjadi tiga lapis berurutan: `not-found.tsx` untuk sumber daya 404 yang diharapkan, `error.tsx` (wajib `'use client'`) untuk isolasi kegagalan per segmen dengan tombol `reset()`, dan `global-error.tsx` (me-render `<html>` dan `<body>` sendiri) untuk kegagalan di `RootLayout`.
- `error.tsx` tidak menangkap exception yang berasal dari `layout.tsx` di dalam folder segmen yang sama; letakkan Error Boundary di segmen induk atau gunakan `global-error.tsx` untuk menangkap kegagalan root.
- `src/instrumentation.ts` adalah titik masuk resmi observability server Next.js 16 dengan `register()` yang berjalan sekali saat startup instance dan `onRequestError(err, request, context)` yang menangkap error tak terduga di Server Components, Route Handlers, Server Actions, dan `proxy.ts`.
- Properti `error.digest` menyembunyikan detail sensitif server di browser sambil tetap menyediakan kode referensi akurat untuk mencocokkan laporan pengguna dengan log `onRequestError`.
- Korelasi distributed tracing lintas browser, Next.js, dan layanan backend dilakukan melalui header standar W3C `traceparent` (`00-<traceId>-<spanId>-01`) dan tail-based sampling agar investigasi insiden cepat tanpa membengkakkan biaya collector.
- Kepatuhan UU PDP mewajibkan redaksi PII (`email`, `nik`, `cookie`, `authorization`, `token`) sedekat mungkin di sumber sebelum payload dikirim ke collector eksternal, idealnya menggunakan kombinasi allowlist dan normalisasi path rute.
- Pengujian otomatis berbasis Vitest dan `uji.ps1` memastikan Error Boundary, `reset()`, `onRequestError`, parser `traceparent`, serta redaksi PII tetap berfungsi setelah perubahan kode maupun migrasi dari `pages/_error.tsx`.

## Referensi resmi

- [Next.js Docs — Error Handling (App Router)](https://nextjs.org/docs/app/getting-started/error-handling)
- [Next.js Docs — Instrumentation Guide](https://nextjs.org/docs/app/guides/instrumentation)
- [Next.js Docs — `instrumentation.ts` File Convention](https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation)
- [Next.js Docs — `error.js` File Convention](https://nextjs.org/docs/app/api-reference/file-conventions/error)
- [React Docs — Catching rendering errors with an Error Boundary](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [W3C Recommendation — Trace Context (`traceparent`)](https://www.w3.org/TR/trace-context/)
- [OpenTelemetry Official Documentation](https://opentelemetry.io/docs/)
- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
- [UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (JDIH BPK)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)
- [web.dev — Core Web Vitals](https://web.dev/articles/vitals)
- [Vitest Documentation](https://vitest.dev/guide/)

## Checkpoint capstone

Terapkan modul ini ke [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md):

- [x] `error.tsx`, `global-error.tsx`, `not-found.tsx`, serta `src/instrumentation.ts` (`register()` + `onRequestError()`) dengan redaksi PII dan OpenTelemetry `traceparent` aktif pada [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md).
- [ ] Seluruh header dan log error alur checkout QRIS sandbox (`api.nusamarket.test`) terverifikasi tidak menyimpan nilai `email`, `nik`, `cookie`, atau `authorization` mentah pada log collector.
- [ ] Runbook insiden internal mencantumkan prosedur pencarian log berdasarkan `error.digest` dan `traceId` dari laporan pengguna.

---

← [16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../../bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) →
