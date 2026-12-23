# Modul 26 · Integrasi AI/LLM di Frontend (Streaming, RAG UI & MCP)

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±5 jam
> **Prasyarat:** Memahami Route Handler SSE, validasi Zod, dan isolasi modul server.

Modul ini memandu kita merancang arsitektur integrasi AI/LLM di Next.js App Router yang aman, terukur, dan deterministik untuk pengalaman asisten belanja pada NusaMarket. Kita membahas bagaimana menggabungkan [streaming](../../../05-lampiran/glosarium.md#streaming-ssr) respons melalui [SSE](../../../05-lampiran/glosarium.md#sse), pengambilan fakta produk berbasis [RAG](../../../05-lampiran/glosarium.md#rag) lewat Server Tools berpola MCP, pertahanan berlapis terhadap prompt injection, serta Generative UI tervalidasi [Zod](../../../05-lampiran/glosarium.md#zod) yang terlindungi dari serangan [XSS](../../../05-lampiran/glosarium.md#xss).

> [!NOTE]
> **Simulasi offline deterministik:** Proyek `kode/` modul ini tidak memasang SDK penyedia LLM eksternal. Streaming SSE, pencarian katalog RAG (`searchCatalogTool`), dan output model disimulasikan secara lokal secara deterministik tanpa API key maupun koneksi ke layanan eksternal, sehingga seluruh build dan pengujian berjalan andal di lingkungan lokal atau CI tertutup.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Merancang** arsitektur [BFF](../../../05-lampiran/glosarium.md#bff) AI streaming di [Route Handler](../../../05-lampiran/glosarium.md#route-handler) Next.js berbasis [ReadableStream](../../../05-lampiran/glosarium.md#readable-stream) dan Server-Sent Events (`text/event-stream`) lengkap dengan pemeriksaan sesi, sliding-window rate limiting, serta pencegahan kebocoran `LLM_API_KEY` ke bundle client.
2. **Menghubungkan** Server Tool berpola MCP (Model Context Protocol) untuk pencarian katalog [RAG](../../../05-lampiran/glosarium.md#rag) terverifikasi agar model tidak pernah mengarang harga, asal produk, maupun ketersediaan stok NusaMarket.
3. **Menerapkan** model pertahanan berlapis terhadap prompt injection dengan membedakan peran penyaringan teks heuristik dari batas keamanan utama di luar model (otorisasi server-side, validasi Zod ketat, rate limit, dan review manusia sebelum aksi sensitif).
4. **Membatasi** keluaran Generative UI yang boleh di-render antarmuka memakai skema `z.discriminatedUnion` whitelist (`text`, `product_card`, `comparison_table`) disertai pemeriksaan tipe menyeluruh di TypeScript 7.
5. **Menyaring** konten Markdown keluaran model dengan sanitasi anti-[XSS](../../../05-lampiran/glosarium.md#xss) serta menjelaskan kapan sanitizer regex cukup sebagai latihan dasar versus kapan DOMPurify, renderer AST, dan [CSP](../../../05-lampiran/glosarium.md#csp) wajib dipakai di production.
6. **Menguji** seluruh lapisan keamanan—rate limiter, tool katalog RAG, whitelist Generative UI, sanitasi Markdown, dan kontrak HTTP Route Handler streaming—menggunakan Vitest 5 secara deterministik.

---

## Konsep

### Masalah yang diselesaikan

Menambahkan asisten belanja AI ke e-commerce seperti NusaMarket menghadirkan lima tantangan arsitektural yang berbeda dari fitur pencarian biasa.

1. **Latensi persepsi:** Generasi LLM membutuhkan 2–15 detik. Respons JSON tunggal membuat layar membeku dan TTFB tinggi, sedangkan streaming bertahap menampilkan keluaran awal dalam ratusan milidetik.
2. **Halusinasi fakta komersial:** Model bahasa bersifat probabilistik, bukan sumber kebenaran transaksi. Tanpa grounding, model mudah mengarang harga atau stok. Aturan `BR-01` dan `BR-02` NusaMarket mewajibkan harga server dalam integer Rupiah sehingga fakta produk wajib datang dari tool deterministik.
3. **Batas kepercayaan kredensial:** Browser tidak dapat dipercaya. Variabel `NEXT_PUBLIC_*` dapat disalin siapa pun lewat DevTools, sedangkan input pengguna maupun teks ulasan katalog bisa memuat prompt injection.
4. **Injeksi UI dan XSS:** Membiarkan model mengirim HTML mentah atau nama komponen bebas membuka eksekusi skrip di sesi login dan keranjang aktif.
5. **Biaya token dan penyalahgunaan:** Berbeda dari halaman katalog yang murah di-cache CDN, setiap request LLM memakan biaya per token. Tanpa rate limit dan batas input, trafik berulang dapat menguras anggaran dengan cepat.

### Arsitektur BFF streaming AI: `ReadableStream`, SSE, dan kontrak `POST /api/ai/chat`

Kita memakai `POST` dengan respons `text/event-stream`, bukan `EventSource` bawaan browser, karena `EventSource` hanya mendukung `GET`, tidak membawa body JSON, dan membatasi header autentikasi. Menaruh prompt di query string URL juga berisiko membocorkan data ke log proxy dan melanggar prinsip [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

Dari [Client Component](../../../05-lampiran/glosarium.md#client-component), aplikasi mengirim `fetch` `POST` ke Route Handler BFF yang mengembalikan `ReadableStream` dengan `Content-Type: text/event-stream; charset=utf-8` dan `Cache-Control: no-store`. Setiap event dikirim dalam format `data: <json>\n\n`. Pemisah `\n\n` wajib di-buffer di sisi client sebelum `JSON.parse()` karena potongan TCP dapat membelah satu JSON menjadi dua chunk.

Alih-alih streaming serpihan huruf bebas, arsitektur Generative UI di modul ini mengalirkan blok terstruktur (`text`, `product_card`) agar setiap objek bisa divalidasi Zod secara utuh sebelum di-render. Untuk menjaga [backpressure](../../../05-lampiran/glosarium.md#backpressure) dan mencegah pemborosan biaya saat pengguna menutup tab, hubungkan [AbortController](../../../05-lampiran/glosarium.md#abort-controller) di client dan teruskan `request.signal` ke upstream LLM/MCP. Header `Cache-Control: no-store` mencegah CDN atau reverse proxy menyimpan dan membocorkan jawaban antar-pengguna.

```mermaid
flowchart LR
    U["Browser Chat UI (Client Component)"] -->|"POST /api/ai/chat + sesi"| RH["Route Handler BFF (Next.js App Router)"]
    RH --> AUTH{"Cek Sesi & Rate Limit"}
    AUTH -->|"Gagal (401 / 429)"| ERR["JSON Error Response"]
    AUTH -->|"Lolos"| VAL["Validasi Input (Zod)"]
    VAL --> TOOL["Server Tool / MCP: searchCatalogTool"]
    TOOL --> DATA["Katalog Terverifikasi (RAG / DB)"]
    DATA --> GUARD["Zod Whitelist & Sanitasi Markdown"]
    GUARD -->|"SSE ReadableStream (no-store)"| U
```

### Grounding RAG dan Server Tools berpola MCP

Inti **RAG** (Retrieval-Augmented Generation) sederhana: server mengambil fakta relevan dari sumber kebenaran internal *sebelum* model menyusun jawaban. Implementasi lanjutan dapat menggabungkan full-text search PostgreSQL dan pencarian vektor semantik, tetapi prinsipnya tetap sama—retrieval terverifikasi mendahului generasi teks.

**Model Context Protocol (MCP)** menstandarkan kontrak antara host AI dan kapabilitas eksternal (tools, resources, prompts). Simulasi lokal `kode/` menjalankan pola kontrak yang identik secara in-process:

- **Cakupan read-only sempit:** `searchCatalogTool` hanya membaca indeks katalog; ia tidak punya izin mengubah stok atau mengeksekusi QRIS.
- **Input dan output minimal:** `query` di-trim dan dibatasi `limit`, sedangkan DTO `CatalogSearchResult` hanya memuat `id`, `name`, `priceIdr`, dan `origin`—tanpa harga modal supplier maupun data pribadi (`BR-04`, UU PDP).
- **Uang integer Rupiah:** `priceIdr` selalu integer (`85000`), lalu diformat di UI memakai `Intl.NumberFormat('id-ID', ...)`.

| Pendekatan | Kelebihan | Trade-off | Cocok untuk |
| --- | --- | --- | --- |
| Server Tool lokal (`src/server/`) | Latensi rendah, deployment tunggal | Terikat runtime Next.js | MVP NusaMarket dan BFF tunggal |
| Server MCP terpisah (Streamable HTTP) | Pakai ulang lintas klien, isolasi ketat | Tambahan hop jaringan & auth | Ekosistem multi-aplikasi |
| Model tanpa tool/RAG | Setup cepat | Rawan halusinasi (`BR-01`/`BR-02`) | Tidak layak untuk e-commerce |

### Model pertahanan prompt injection dan defense-in-depth

LLM tidak memisahkan instruksi sistem dan data secara ketat. Pertanyaan pengguna (**direct prompt injection**) maupun ulasan produk di konteks RAG (**indirect prompt injection**) masuk sebagai urutan token yang sama.

> [!NOTE]
> **Prinsip utama keamanan AI:** Penyaringan teks, daftar kata terlarang, atau deteksi pola regex terhadap prompt injection **hanya merupakan heuristik lapisan tambahan (defense-in-depth)**—bukan perlindungan utama. Parafrase, variasi bahasa, atau karakter Unicode tersembunyi mudah menembus filter teks.

Perlindungan nyata wajib berada di luar model sesuai [OWASP LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html):

1. **Otorisasi sesi & tool server-side:** Identitas pengguna selalu diambil dari sesi server terverifikasi, bukan dari argumen yang diusulkan model.
2. **Least privilege:** Pisahkan tool baca dari mutasi; asisten publik hanya memegang akses read-only.
3. **Validasi Zod ketat:** Blok keluaran dan parameter tool harus lolos skema ketat (batas panjang, integer positif, URL aman).
4. **Rate limit & kuota:** Tekan brute-force eksploitasi dan risiko biaya tak terkendali.
5. **Review manusia sebelum aksi sensitif:** Model hanya mengusulkan perubahan (checkout QRIS, ubah alamat, refund); eksekusi akhir wajib dipicu klik eksplisit pengguna ke endpoint tepercaya.

```mermaid
sequenceDiagram
    participant U as Pengguna (Browser)
    participant BFF as Route Handler BFF
    participant T as Server Tool (Read-Only)
    participant SA as Server Action Checkout

    U->>BFF: POST /api/ai/chat (prompt pengguna)
    BFF->>BFF: Cek sesi, rate limit, validasi Zod input
    BFF->>T: searchCatalogTool(query, limit)
    T-->>BFF: CatalogSearchResult[] (harga integer IDR)
    BFF->>BFF: Zod whitelist blok UI & sanitasi Markdown
    BFF-->>U: SSE block (text + product_card)
    Note over U,SA: Aksi sensitif wajib review manusia di luar model
    U->>SA: Klik konfirmasi tambah ke keranjang / checkout
    SA->>SA: Verifikasi sesi, hitung ulang harga server (BR-01)
    SA-->>U: Status transaksi terverifikasi
```

### Generative UI berbasis whitelist Zod dan sanitasi Markdown anti-XSS

Generative UI aman bekerja lewat **Data-Driven UI Registry**, bukan mengeksekusi JSX atau HTML buatan model. Dengan [discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) Zod (`text`, `product_card`, `comparison_table`), payload liar seperti `raw_html_iframe` atau harga negatif langsung ditolak sebelum menyentuh React. Padukan dengan `switch (block.type)` dan [exhaustiveness checking](../../../05-lampiran/glosarium.md#exhaustiveness-checking) agar setiap tipe blok memiliki renderer eksplisit.

Secara default React me-escape teks biasa di JSX. Risiko XSS muncul saat Markdown di-render menjadi HTML mentah. Fungsi `sanitizeAiMarkdown` di `kode/` menghapus `<script>`, atribut `on*=`, serta skema `javascript:`, `vbscript:`, dan `data:` sebagai pembelajaran dasar. Namun di production, regex tidak kebal terhadap bypass entitas HTML atau tag alternatif seperti `<svg onload=...>`; gunakan renderer AST tanpa raw HTML atau [DOMPurify](../../../05-lampiran/glosarium.md#dompurify) ditambah header [CSP](../../../05-lampiran/glosarium.md#csp) (serta [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types) bila didukung).

### Sliding-window rate limiting, kontrol biaya token, dan observabilitas

Fixed-window counter rentan terhadap *boundary burst* (misalnya 20 hit di akhir menit lalu 20 hit di awal menit berikutnya). **Sliding-window log** pada `checkRateLimit` menyaring timestamp lama dengan `now - ts < windowMs` sebelum memeriksa `limit`, sehingga laju permintaan terkendali presisi.

| Algoritma | Akurasi burst | Memori | Kesesuaian production |
| --- | --- | --- | --- |
| Fixed window | Rendah (celah 2x) | Sangat kecil | Kurang ideal untuk LLM |
| Sliding-window log (`kode/`) | Tinggi | Menengah | Kuota moderat (10–30 req/menit) |
| Sliding counter / Token bucket | Tinggi & halus | Kecil | Ideal di Redis skala besar |

Catatan penting: `Map` in-memory hanya berlaku di satu proses Node.js, hilang saat restart, dan berisiko membengkak tanpa eviction. Di lingkungan multi-instance atau serverless, pindahkan state ke Redis atau PostgreSQL ber-TTL. Catat metadata token non-PII dengan timestamp UTC ISO-8601 (diformat ke `Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura` saat ditampilkan) serta kaitkan trace [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry) untuk memantau TTFB dan kegagalan tool.

### Legacy Bridge Note

Migrasi dari **Pages Router** ke **App Router** sering membawa lima anti-pattern lama yang mengganggu fitur AI:

1. **`pages/api/*.ts` & `getServerSideProps` lama:** `res.write()` manual atau fetch AI di `getServerSideProps` memblokir TTFB halaman. Gunakan `ReadableStream` pada `src/app/api/ai/chat/route.ts`.
2. **`NEXT_PUBLIC_OPENAI_API_KEY` di client:** Mengekspos kunci LLM di browser. Simpan murni di server dan jaga dengan `assertServerLlmKeyNotPublic`.
3. **Inspeksi body di `middleware.ts`:** Di Next.js 16, `middleware.ts` bergeser ke `proxy.ts` ([Proxy Next.js](../../../05-lampiran/glosarium.md#proxy-nextjs)). Mengonsumsi body prompt di lapisan ini merusak streaming dan membatasi API Node.js; pindahkan validasi Zod ke Route Handler.
4. **`next-seo`/`next/head` manual:** Beralih ke Metadata API App Router dan pasang `noindex` pada rute percakapan privat sambil mempertahankan SEO katalog publik.
5. **Koneksi DB tanpa singleton pool:** Membuat `new Pool()` per panggilan `searchCatalogTool` di HMR/serverless menghabiskan koneksi PostgreSQL. Pakai singleton pool di [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) `src/server/`.

| Aspek | Legacy (Pages Router) | Modern (Next.js 16.5 App Router) |
| --- | --- | --- |
| Streaming | `pages/api/*.ts` + `res.write()` | `app/api/ai/chat/route.ts` + `ReadableStream` |
| API key | `NEXT_PUBLIC_*` di client | Env server murni + guard |
| Validasi & tool | `middleware.ts` / `getServerSideProps` | Route Handler Node.js + Zod |
| SEO halaman | `next/head` / `next-seo` | Metadata API bawaan |
| Koneksi DB | `new Pool()` per request | Singleton pool read-only |

---

## Praktik

Seluruh implementasi lab berada di subfolder [`kode/`](kode/README.md). Mari kita telusuri setiap berkas secara berurutan agar Anda memahami bagaimana keamanan, validasi skema, dan streaming SSE saling mengunci.

### Langkah 1 · Mengonfigurasi dependensi, `next.config.ts`, dan `vitest.config.ts`

Berkas `kode/package.json` mem-pin versi baseline track ini: `next@16.5.1`, `react@19.3.1`, `react-dom@19.3.1`, `zod@4.6.7`, `typescript@7.0.2`, dan `vitest@5.1.2` (beserta `jsdom@31.3.0`, `@vitejs/plugin-react@6.3.1`, dan Testing Library untuk kesiapan uji komponen). Tidak ada SDK penyedia LLM pihak ketiga karena modul ini berjalan secara offline deterministik.

Perhatikan konfigurasi Next.js dan Vitest yang ringan serta mendukung path alias `@/` mengarah ke `src/`:

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

```ts
// File: vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
```

Pengaturan alias `@` di `vitest.config.ts` harus selaras dengan `paths` di `tsconfig.json` (`"@/*": ["./src/*"]`) agar impor seperti `@/lib/generative-ui` di Route Handler tetap berjalan mulus ketika file route diimpor langsung oleh test Vitest.

### Langkah 2 · Membangun Server Tool katalog RAG, rate limiter, dan guard env server

Seluruh logika server yang menyentuh sumber data katalog, pengendalian trafik, dan pemeriksaan keamanan environment variable dikumpulkan di `src/server/ai-tools.ts`. Memisahkannya ke folder `src/server/` memudahkan tim meninjau batas modul server dan mencegah impor tidak sengaja ke Client Component (di proyek production, tambahkan `import 'server-only'` di baris atas untuk perlindungan waktu kompilasi).

```ts
// File: src/server/ai-tools.ts

export interface CatalogSearchResult {
  id: string;
  name: string;
  priceIdr: number;
  origin: string;
}

const CATALOG_INDEX: CatalogSearchResult[] = [
  { id: 'nm-01', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000, origin: 'Aceh' },
  { id: 'nm-02', name: 'Tenun Ikat Sikka', priceIdr: 420000, origin: 'NTT' },
  { id: 'nm-03', name: 'Madu Hutan Sumbawa 500ml', priceIdr: 135000, origin: 'NTB' },
];

export function searchCatalogTool(query: string, limit = 3): CatalogSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return CATALOG_INDEX.slice(0, limit);
  return CATALOG_INDEX.filter(
    (item) =>
      item.name.toLowerCase().includes(q) || item.origin.toLowerCase().includes(q)
  ).slice(0, limit);
}

export function checkRateLimit(
  buckets: Map<string, number[]>,
  key: string,
  limit = 10,
  windowMs = 60_000,
  now = Date.now()
): { allowed: boolean; remaining: number } {
  const hits = (buckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return { allowed: false, remaining: 0 };
  }
  hits.push(now);
  buckets.set(key, hits);
  return { allowed: true, remaining: limit - hits.length };
}

export function assertServerLlmKeyNotPublic(
  env: Record<string, string | undefined> = process.env
): void {
  const leaked = Object.keys(env).filter((k) =>
    /^NEXT_PUBLIC_.*(LLM|OPENAI|ANTHROPIC|GEMINI)_.*KEY/i.test(k)
  );
  if (leaked.length > 0) {
    throw new Error(`API key LLM tidak boleh memakai NEXT_PUBLIC_*: ${leaked.join(', ')}`);
  }
}
```

Tiga detail desain layak diperhatikan di file ini:

- `searchCatalogTool` mencocokkan kata kunci terhadap nama produk dan wilayah asal (`origin`), mengembalikan maksimal `limit` item dengan `priceIdr` integer Rupiah yang berasal langsung dari `CATALOG_INDEX` (pengganti PostgreSQL full-text/vector index pada simulasi offline).
- `checkRateLimit` menerima parameter `buckets`, `limit`, `windowMs`, dan `now = Date.now()`. Menyuntikkan `now` sebagai parameter membuat pengujian sliding-window berjalan deterministik tanpa bergantung pada `setTimeout` atau tidur nyata.
- `assertServerLlmKeyNotPublic` memindai nama kunci environment variable menggunakan regex untuk memastikan tidak ada API key penyedia LLM yang tidak sengaja diberi prefiks `NEXT_PUBLIC_`. Pada aplikasi nyata, fungsi ini cocok dipanggil saat bootstrap server atau langkah validasi konfigurasi CI.

### Langkah 3 · Mendefinisikan whitelist Generative UI Zod dan sanitizer Markdown

File `src/lib/generative-ui.ts` berfungsi sebagai kontrak bersama antara server (yang memvalidasi blok sebelum mengirimnya ke stream SSE) dan client (yang memvalidasi ulang sebelum me-render). Memvalidasi di kedua sisi menciptakan defense-in-depth terhadap data rusak maupun perubahan kontrak.

```ts
// File: src/lib/generative-ui.ts
import { z } from 'zod';

export const GenerativeBlockSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('text'),
    markdown: z.string().min(1).max(2000),
  }),
  z.object({
    type: z.literal('product_card'),
    id: z.string().min(1),
    name: z.string().min(1),
    priceIdr: z.number().int().positive(),
  }),
  z.object({
    type: z.literal('comparison_table'),
    title: z.string().min(1),
    rows: z.array(
      z.object({
        name: z.string().min(1),
        priceIdr: z.number().int().positive(),
      })
    ),
  }),
]);

export type GenerativeBlock = z.infer<typeof GenerativeBlockSchema>;

export function parseGenerativeUiBlock(input: unknown): GenerativeBlock {
  return GenerativeBlockSchema.parse(input);
}

export function sanitizeAiMarkdown(raw: string): string {
  return raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:javascript|vbscript|data):/gi, '');
}
```

Karena `GenerativeBlock` diturunkan langsung dari `z.infer<typeof GenerativeBlockSchema>`, satu perubahan skema otomatis memperbarui kontrak runtime sekaligus tipe TypeScript 7. Perhatikan pula validasi `priceIdr: z.number().int().positive()` yang menjaga agar harga selalu berupa integer Rupiah positif—tidak pernah nol, negatif, string, maupun angka desimal. Fungsi `sanitizeAiMarkdown` menutup vektor dasar (`<script>`, inline event `on*=`, serta skema `javascript:`, `vbscript:`, dan `data:`). Seperti yang sudah dibahas di bagian Konsep, perlakukan sanitizer regex ini sebagai lapisan pembelajaran awal; pada aplikasi production yang me-render Markdown menjadi HTML, gunakan parser AST atau DOMPurify beserta header CSP ketat.

### Langkah 4 · Merangkai Route Handler SSE streaming aman

Inilah titik masuk utama fitur asisten belanja NusaMarket di `src/app/api/ai/chat/route.ts`. Route Handler ini mengeksekusi serangkaian pemeriksaan berurutan dari yang paling murah ke yang paling mahal (*fail-fast*):

1. Cek keberadaan sesi (`401` bila kosong).
2. Cek kuota rate limiter sliding-window (`429` bila melampaui 20 permintaan per 60 detik per sesi).
3. Parse body JSON secara aman dalam blok `try/catch` (`400` bila JSON rusak).
4. Validasi bentuk body dengan `ChatRequestSchema.safeParse` (`400` bila `prompt` bukan string atau melebihi 500 karakter).
5. Jalankan Server Tool `searchCatalogTool(prompt, 2)` untuk mengambil fakta katalog terverifikasi.
6. Susun dan validasi blok `text` (disanitasi) serta blok `product_card` melalui `parseGenerativeUiBlock`.
7. Alirkan event SSE melalui `ReadableStream` dengan `Content-Type: text/event-stream; charset=utf-8` dan `Cache-Control: no-store`.

```ts
// File: src/app/api/ai/chat/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { parseGenerativeUiBlock, sanitizeAiMarkdown } from '@/lib/generative-ui';
import { checkRateLimit, searchCatalogTool } from '@/server/ai-tools';

const ChatRequestSchema = z.object({
  prompt: z.string().max(500).optional(),
});

const chatBuckets = new Map<string, number[]>();

export async function POST(request: NextRequest) {
  const sessionId = request.headers.get('x-session-id')?.trim();
  if (!sessionId) {
    return NextResponse.json({ error: 'Sesi wajib terautentikasi.' }, { status: 401 });
  }

  const rate = checkRateLimit(chatBuckets, sessionId, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Batas permintaan AI tercapai.' }, { status: 429 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Body JSON tidak valid.' }, { status: 400 });
  }

  const parsedBody = ChatRequestSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return NextResponse.json({ error: 'Parameter prompt tidak valid.' }, { status: 400 });
  }
  const prompt = parsedBody.data.prompt?.trim() || 'kopi';
  const items = searchCatalogTool(prompt, 2);

  const safeTextBlock = parseGenerativeUiBlock({
    type: 'text',
    markdown: sanitizeAiMarkdown(`Ditemukan ${items.length} rekomendasi produk untuk "${prompt}".`),
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ event: 'block', block: safeTextBlock })}\n\n`)
      );
      for (const item of items) {
        const card = parseGenerativeUiBlock({
          type: 'product_card',
          id: item.id,
          name: item.name,
          priceIdr: item.priceIdr,
        });
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ event: 'block', block: card })}\n\n`)
        );
      }
      controller.close();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
```

> [!NOTE]
> Pada simulasi lab offline ini, header `x-session-id` dipakai agar pengujian unit tidak membutuhkan cookie signing atau identity provider eksternal. Pada lingkungan production, Anda wajib menggantinya dengan verifikasi sesi kriptografis berbasis [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie) atau token OAuth/OIDC yang ditandatangani server. Header buatan client seperti `x-session-id` tidak boleh dipercaya sebagai identitas autentikasi nyata.

### Langkah 5 · Halaman host dan pola konsumsi SSE aman di client

Proyek `kode/` menyediakan halaman shell minimal beserta layout berbahasa Indonesia yang menampilkan endpoint streaming:

```tsx
// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 26 AI Streaming & MCP',
  description: 'Route Handler AI streaming aman, Server Tool MCP, dan Generative UI Zod',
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
      <h1>NusaMarket Asisten Belanja AI</h1>
      <p>Endpoint streaming SSE: POST /api/ai/chat</p>
    </main>
  );
}
```

Untuk memahami bagaimana browser mengonsumsi event dari `POST /api/ai/chat`, berikut *contoh ilustrasi consumer SSE di sisi client* (tidak berada di dalam folder `kode/`): ia menjaga buffer chunk agar JSON yang terpotong paket jaringan tetap utuh, meneruskan `AbortSignal`, memvalidasi ulang blok menggunakan `parseGenerativeUiBlock`, serta memformat harga Rupiah dan stempel waktu lokal Indonesia:

```ts
// Contoh ilustrasi consumer SSE di sisi client (bukan berkas di kode/)
import { parseGenerativeUiBlock, type GenerativeBlock } from '@/lib/generative-ui';

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatChatTimestamp(isoUtc: string, timeZone: 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura' = 'Asia/Jakarta'): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(isoUtc));
}

export async function streamShoppingAssistant(
  prompt: string,
  signal: AbortSignal,
  onBlock: (block: GenerativeBlock) => void
): Promise<void> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
    signal,
  });
  if (!res.ok || !res.body) {
    throw new Error(`Permintaan gagal dengan status ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const frames = buffer.split('\n\n');
    buffer = frames.pop() ?? '';

    for (const frame of frames) {
      const dataLine = frame
        .split('\n')
        .find((line) => line.startsWith('data: '));
      if (!dataLine) continue;

      const payload: unknown = JSON.parse(dataLine.slice(6));
      if (typeof payload === 'object' && payload !== null && 'block' in payload) {
        const block = parseGenerativeUiBlock((payload as { block: unknown }).block);
        onBlock(block);
      }
    }
  }
}

export function formatPriceLabel(priceIdr: number): string {
  return rupiah.format(priceIdr);
}
```

Perhatikan bagaimana `{ stream: true }` pada `decoder.decode(value, { stream: true })` mencegah karakter UTF-8 multibyte (misalnya simbol mata uang atau huruf beraksen) rusak ketika terpotong tepat di batas chunk jaringan.

### Langkah 6 · Menulis dan menelaah pengujian unit Route Handler & keamanan

Pengujian otomatis di `test/ai-streaming-mcp.test.ts` memanggil fungsi murni sekaligus menguji Route Handler `POST` secara langsung menggunakan `NextRequest` dengan URL domain fiktif `https://nusamarket.test/api/ai/chat`.

```ts
// File: test/ai-streaming-mcp.test.ts
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import {
  parseGenerativeUiBlock,
  sanitizeAiMarkdown,
} from '../src/lib/generative-ui';
import {
  assertServerLlmKeyNotPublic,
  checkRateLimit,
  searchCatalogTool,
} from '../src/server/ai-tools';
import { POST as chatPost } from '../src/app/api/ai/chat/route';

describe('Modul 26 — AI Streaming, RAG Tool & Generative UI Aman', () => {
  it('menerapkan rate limiter sliding-window dan mencegah kebocoran API key LLM', () => {
    const buckets = new Map<string, number[]>();
    expect(checkRateLimit(buckets, 'sess-1', 2, 10_000, 1000).allowed).toBe(true);
    expect(checkRateLimit(buckets, 'sess-1', 2, 10_000, 2000).allowed).toBe(true);
    expect(checkRateLimit(buckets, 'sess-1', 2, 10_000, 3000).allowed).toBe(false);

    expect(() =>
      assertServerLlmKeyNotPublic({ NEXT_PUBLIC_OPENAI_API_KEY: 'sk-test' })
    ).toThrow(/NEXT_PUBLIC_/);
  });

  it('memvalidasi whitelist Generative UI Zod dan menyaring vektor XSS Markdown', () => {
    expect(
      parseGenerativeUiBlock({
        type: 'product_card',
        id: 'nm-01',
        name: 'Kopi Gayo',
        priceIdr: 85000,
      }).type
    ).toBe('product_card');

    expect(() =>
      parseGenerativeUiBlock({ type: 'raw_html_iframe', html: '<iframe>' })
    ).toThrow();

    const cleaned = sanitizeAiMarkdown(
      'Cek [promo](javascript:alert(1)) <script>evil()</script> <img onerror="x()" src="a">'
    );
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('javascript:');
    expect(cleaned).not.toContain('onerror=');
  });

  it('endpoint POST /api/ai/chat menolak tanpa sesi dan mengalirkan SSE product_card', async () => {
    const unauthReq = new NextRequest('https://nusamarket.test/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ prompt: 'kopi' }),
    });
    const unauthRes = await chatPost(unauthReq);
    expect(unauthRes.status).toBe(401);

    const authReq = new NextRequest('https://nusamarket.test/api/ai/chat', {
      method: 'POST',
      headers: { 'x-session-id': 'sess-valid' },
      body: JSON.stringify({ prompt: 'kopi' }),
    });
    const authRes = await chatPost(authReq);
    expect(authRes.status).toBe(200);
    expect(authRes.headers.get('Content-Type')).toContain('text/event-stream');

    const text = await authRes.text();
    expect(text).toContain('Kopi Arabika Gayo 250g');
    expect(searchCatalogTool('kopi')).toHaveLength(1);
  });
});
```

Keuntungan menguji `POST` secara langsung seperti ini adalah umpan balik super cepat (puluhan milidetik) tanpa harus menyalakan server Next.js. Untuk pengujian end-to-end (E2E) di capstone, Anda melengkapinya dengan Playwright guna memastikan UI streaming me-render kartu produk secara progresif saat stream dibuka dan tombol stop membatalkan request melalui `AbortController`.

### Menjalankan dan menguji

Jalankan perintah berikut di PowerShell dari root repositori untuk memasang dependensi (bila `node_modules` belum ada), menjalankan unit test `kode/`, lalu menjalankan skrip verifikasi menyeluruh `uji.ps1`:

```powershell
cd 02-nextjs/bagian-6-integrasi-dan-topik-khusus/26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan:

```text
> nusamarket-m26-ai-streaming-mcp@1.0.0 test
> vitest run

 RUN  v5.1.2

 ✓ test/ai-streaming-mcp.test.ts (3 tests) 11ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

Keluaran `pwsh -NoProfile -File .\uji.ps1` yang diharapkan:

```text
=== Menguji Modul 26 Next.js · Integrasi AI/LLM Streaming, RAG & MCP ===
LULUS  [1/7] Node.js v26.x dan pnpm 10.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] AI streaming SSE, MCP Server Tool & Generative UI aman terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 26 Next.js).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Wajibkan timeout pada setiap pemanggilan tool eksternal/MCP dan penyedia LLM, teruskan `request.signal` agar pembatalan browser menghentikan generasi berbayar, catat pemakaian token per pengguna (serta estimasi biaya dalam integer Rupiah) untuk deteksi penyalahgunaan, dan terapkan header `Cache-Control: no-store` pada seluruh respons streaming AI.

Selain aturan inti tersebut, checklist berikut merangkum standar operasional saat membawa asisten AI dari lab ke sistem production NusaMarket:

- **Gunakan verifikasi sesi kriptografis di BFF:** Ganti header simulasi `x-session-id` dengan sesi server berbasis [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie) `Secure` dan `SameSite=Lax` (atau token OAuth/OIDC). Terapkan pemeriksaan kepemilikan resource (*authorization*) di dalam setiap tool, bukan mengandalkan argumen dari LLM.
- **Pindahkan rate limiter ke penyimpanan terdistribusi:** Ganti `Map` in-memory dengan Redis atau layanan rate-limiting terdistribusi ber-TTL otomatis agar kuota berlaku konsisten lintas seluruh pod/instance serverless dan bebas kebocoran memori.
- **Nonaktifkan buffering reverse proxy untuk SSE:** Selain `Cache-Control: no-store`, sertakan `X-Accel-Buffering: no` jika aplikasi berada di belakang Nginx supaya setiap frame `data: ...\n\n` langsung diteruskan ke browser tanpa ditahan hingga buffer penuh.
- **Sanitasi berlapis untuk Markdown dan HTML:** Jangan mengandalkan regex saja ketika me-render Markdown menjadi HTML di browser. Gunakan renderer AST yang mengonversi Markdown menjadi komponen React aman (memblokir raw HTML) atau sanitasi lewat [DOMPurify](../../../05-lampiran/glosarium.md#dompurify), lalu perkuat dengan header [CSP](../../../05-lampiran/glosarium.md#csp) yang melarang inline script.
- **Terapkan pembatasan biaya dan *kill switch*:** Tetapkan batas panjang prompt (`max(500)`), batas `max_tokens` output, batas maksimum putaran pemanggilan tool (misalnya maksimal 3 langkah per giliran agar tidak terjadi loop tak berujung), serta feature flag untuk mematikan asisten AI seketika bila penyedia eksternal gangguan atau lonjakan biaya terdeteksi.
- **Hormati privasi dan regulasi UU PDP:** Jangan menyertakan NIK, nomor telepon, alamat rumah lengkap, maupun kredensial pembayaran ke prompt LLM pihak ketiga tanpa kebutuhan eksplisit dan persetujuan pengguna. Simpan timestamp audit dalam format UTC ISO-8601 dan format ke `Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura` di lapisan presentasi.
- **Kewajiban konfirmasi manusia untuk aksi sensitif:** Pisahkan tool informasi (read-only) dari mutasi transaksional. Penambahan item ke keranjang, perubahan alamat, atau pembuatan invoice QRIS wajib dieksekusi melalui klik konfirmasi pengguna yang memanggil endpoint tepercaya dengan validasi ulang harga integer Rupiah dari database (`BR-01`, `BR-02`).

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Me-render output Markdown dari LLM menggunakan `dangerouslySetInnerHTML` tanpa sanitasi AST/HTML terlebih dahulu memungkinkan prompt injection (langsung maupun tidak langsung dari ulasan produk) mengeksekusi script berbahaya di sesi pengguna.

### 1. Mengekspos API key LLM ke bundle browser lewat `NEXT_PUBLIC_*`

**Kode salah:**

```ts
// Contoh kode salah: API key terkirim ke seluruh browser pengunjung
'use client';

export async function askAssistant(prompt: string) {
  const res = await fetch('https://api.llm-provider.test/v1/chat', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.NEXT_PUBLIC_OPENAI_API_KEY}`,
    },
    body: JSON.stringify({ prompt }),
  });
  return res.json();
}
```

**Akibatnya:** Next.js menanamkan seluruh variabel berprefiks `NEXT_PUBLIC_*` ke dalam file JavaScript statis yang bisa diunduh siapa pun. Penyerang cukup menyalin kunci tersebut untuk menjalankan permintaan tak terbatas atas biaya organisasi, melewati rate limit aplikasi, dan mengakses model tanpa jejak sesi pengguna.

**Kode benar:**

```ts
// Contoh kode benar: kunci hanya dibaca di Route Handler server & dijaga assert
import { assertServerLlmKeyNotPublic } from '@/server/ai-tools';

export function getServerLlmConfig() {
  assertServerLlmKeyNotPublic(process.env);
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    throw new Error('LLM_API_KEY belum dikonfigurasi di environment server.');
  }
  return { apiKey };
}
```

### 2. Me-render output model langsung dengan `dangerouslySetInnerHTML`

**Kode salah:**

```tsx
// Contoh kode salah: membuka celah XSS dari prompt injection tidak langsung
export function AssistantMessage({ rawHtml }: { rawHtml: string }) {
  return <div dangerouslySetInnerHTML={{ __html: rawHtml }} />;
}
```

**Akibatnya:** Bila konteks RAG menyertakan ulasan produk yang berisi `<img src="x" onerror="...">` atau tautan `javascript:`, dan model menyalinnya ke dalam jawaban, browser langsung mengeksekusi kode penyerang dengan hak akses origin `nusamarket.test`.

**Kode benar:**

```tsx
// Contoh kode benar: validasi skema Zod & render teks aman via React atau sanitizer ketat
import { parseGenerativeUiBlock, sanitizeAiMarkdown } from '@/lib/generative-ui';

export function AssistantBlockView({ rawBlock }: { rawBlock: unknown }) {
  const block = parseGenerativeUiBlock(rawBlock);
  if (block.type === 'text') {
    return <p>{sanitizeAiMarkdown(block.markdown)}</p>;
  }
  if (block.type === 'product_card') {
    return <article data-product-id={block.id}>{block.name}</article>;
  }
  return (
    <section>
      <h3>{block.title}</h3>
      <ul>
        {block.rows.map((row) => (
          <li key={row.name}>{row.name}</li>
        ))}
      </ul>
    </section>
  );
}
```

### 3. Mengandalkan filter kata kunci sebagai pertahanan utama prompt injection

**Kode salah:**

```ts
// Contoh kode salah: menganggap blocklist teks cukup untuk mengamankan tool sensitif
const BLOCKED = ['ignore previous', 'abaikan instruksi', 'admin'];

export async function runAiAction(prompt: string, userIdFromLlm: string) {
  if (BLOCKED.some((word) => prompt.toLowerCase().includes(word))) {
    throw new Error('Prompt injection terdeteksi!');
  }
  // Berbahaya: tetap mempercayai userId yang diusulkan model
  return deleteUserOrder(userIdFromLlm);
}
```

**Akibatnya:** Penyerang dengan mudah mengecoh daftar kata tersebut memakai sinonim, spasi ekstra, bahasa campuran, atau instruksi tersembunyi di dalam data katalog. Begitu filter tembus, fungsi `deleteUserOrder` mengeksekusi penghapusan pesanan milik pengguna lain karena tidak ada otorisasi sesi server maupun konfirmasi manusia.

**Kode benar:**

```ts
// Contoh kode benar: pertahanan nyata di luar model (sesi server + read-only tool)
export async function proposeOrderCancellation(
  verifiedSessionUserId: string,
  orderId: string
) {
  const order = await findOrderOwnedBy(verifiedSessionUserId, orderId);
  if (!order) {
    throw new Error('Pesanan tidak ditemukan atau bukan milik sesi aktif.');
  }
  // Tidak langsung menghapus; kembalikan proposal untuk dikonfirmasi manusia di UI
  return {
    requiresHumanConfirmation: true,
    orderId: order.id,
    totalIdr: order.totalIdr,
  };
}
```

### 4. Membiarkan stream SSE tanpa `Cache-Control: no-store` atau tanpa batas ukuran input

**Kode salah:**

```ts
// Contoh kode salah: tanpa batas prompt, tanpa cek sesi, dan header cache default
export async function POST(request: Request) {
  const { prompt } = await request.json();
  const stream = createLlmStream(prompt); // Tidak dibatasi panjang & tanpa signal
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}
```

**Akibatnya:** Tanpa validasi panjang prompt, satu request berisi 500 KB teks dapat menghabiskan jendela konteks model dan memicu lonjakan biaya masif. Tanpa `Cache-Control: no-store`, proxy perantara tertentu dapat menahan potongan respons sehingga pengalaman streaming mati atau membocorkan jawaban.

**Kode benar:**

Gunakan validasi `ChatRequestSchema` (`z.string().max(500)`), pemeriksaan sesi dan rate limiter *sebelum* memanggil stream/tool, serta tetapkan `Cache-Control: no-store` pada header `Response` persis seperti implementasi di `src/app/api/ai/chat/route.ts`.

---

## Di dunia nyata

Pada skenario e-commerce editorial seperti **NusaMarket** (`*.nusamarket.test`), fitur asisten belanja AI tidak diluncurkan sekaligus menggantikan pencarian katalog tradisional. Tim biasanya menerapkannya secara bertahap berdampingan dengan halaman katalog SEO-critical dan artikel ulasan kopi, tenun, serta madu lokal.

Ketika pembeli di Surabaya (`Asia/Jakarta`), Makassar (`Asia/Makassar`), atau Jayapura (`Asia/Jayapura`) membuka halaman produk Kopi Arabika Gayo 250g dan bertanya, *"Bandingkan kopi Gayo dengan madu hutan untuk kado di bawah Rp150.000"*, alur di balik layar berjalan sebagai berikut:

1. Browser mengirim `POST /api/ai/chat` dengan sesi `HttpOnly` cookie terverifikasi.
2. Route Handler BFF memastikan kuota pengguna masih tersedia di rate limiter terdistribusi (misalnya 20 permintaan per menit) dan membatasi panjang prompt.
3. Server menjalankan tool read-only katalog untuk mengambil produk terverifikasi beserta artikel review editorial yang relevan—seluruh harga dalam integer Rupiah (`85000`, `135000`) dan tanpa membuka data modal supplier (`BR-04`).
4. Model menyusun ringkasan singkat plus usulan blok `comparison_table` atau `product_card`. Setiap blok melewati `GenerativeBlockSchema.parse()` sebelum dialirkan lewat SSE sehingga format UI selalu konsisten.
5. Di browser, harga diformat memakai `Intl.NumberFormat('id-ID', ...)` menjadi `Rp 85.000` dan `Rp 135.000`, sedangkan waktu pengiriman pesan (disimpan server sebagai UTC ISO-8601) ditampilkan sesuai zona waktu pembeli (`WIB`, `WITA`, atau `WIT`).
6. Jika pembeli ingin langsung membeli, tombol **"Tambah ke keranjang"** pada `product_card` bukan dijalankan oleh AI secara otomatis, melainkan memicu klik eksplisit pengguna menuju Server Action keranjang yang kembali memverifikasi harga dan stok di server sebelum melangkah ke checkout QRIS sandbox (`BR-01`, `BR-02`).

Pada operasional harian saat lonjakan kampanye tanggal kembar (seperti promo 12.12), tim engineering memantau lima metrik kunci:

- **TTFB stream (p50/p95):** memastikan blok pertama muncul di bawah ~800 ms agar antarmuka terasa cepat.
- **Tingkat penolakan Zod whitelist:** lonjakan penolakan `GenerativeBlockSchema` menjadi sinyal dini adanya regresi prompt atau percobaan injeksi output.
- **Rasio error `429` dan biaya token per sesi (integer IDR):** membantu mendeteksi scraping otomatis atau bug *retry loop* di client.
- **Tingkat pembatalan `AbortController`:** lonjakan pembatalan di awal respons sering menandakan latensi upstream memburuk.
- **Evaluasi offline (golden dataset):** sebelum mengubah prompt sistem atau model, tim menjalankan ratusan pertanyaan uji yang mencakup pertanyaan katalog valid, pertanyaan di luar domain, dan simulasi prompt injection langsung maupun tidak langsung.

---

## Latihan

Seluruh latihan dapat Anda kerjakan dengan mengacu pada kontrak di `kode/` dan membandingkannya dengan kunci jawaban terpisah di subfolder `solusi/`. Setiap subfolder latihan bersifat mandiri dan memiliki `package.json` serta pengujian Vitest sendiri.

1. **[Dasar] Latihan 1 — Sliding-Window Rate Limiter (`solusi/latihan-1/`):**
   Implementasikan fungsi `checkRateLimit(bucket, key, limit, windowMs, now = Date.now()): boolean` di `src/rate-limiter.ts` yang membuang timestamp kadaluwarsa (`now - t < windowMs`), mengembalikan `false` saat jumlah hit mencapai `limit`, dan mengembalikan `true` sembari mencatat timestamp baru ketika kuota masih tersedia.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-1/` lulus 100%, membuktikan hit ke-1 dan ke-2 diizinkan, hit ke-3 dalam jendela yang sama ditolak, dan hit setelah jendela waktu lewat kembali diizinkan.

2. **[Dasar] Latihan 2 — Kontrak Server Tool MCP Katalog (`solusi/latihan-2/`):**
   Buat fungsi `searchCatalogTool(query, maxResults = 2): ToolProduct[]` di `src/catalog-tool.ts` yang mencocokkan kata kunci secara case-insensitive terhadap daftar produk terverifikasi NusaMarket (`Kopi Gayo`, `Tenun Sikka`, `Kopi Toraja`) dan membatasi jumlah hasil maksimum sesuai `maxResults` tanpa pernah mengarang harga.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-2/` lulus 100%, membuktikan `searchCatalogTool('kopi', 1)` mengembalikan tepat 1 produk bernama `Kopi Gayo`.

3. **[Menengah] Latihan 3 — Whitelist Generative UI dengan Zod (`solusi/latihan-3/`):**
   Susun skema `z.discriminatedUnion('type', [...])` dan fungsi `parseGenerativeUiBlock(input: unknown)` di `src/ui-whitelist.ts` yang hanya meloloskan blok `text` (`markdown: string` minimal 1 karakter) dan `product_card` (`id: string`, `priceIdr: integer positif`).
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-3/` lulus 100%, membuktikan objek `product_card` valid lolos dengan `type: 'product_card'` dan objek `{ type: 'script_tag', code: 'alert(1)' }` melempar error validasi Zod.

4. **[Tantangan] Latihan 4 — Pembersih Markdown Anti-XSS (`solusi/latihan-4/`):**
   Bangun fungsi `sanitizeAiMarkdown(raw: string): string` di `src/markdown-sanitizer.ts` yang menghapus tag `<script>...</script>`, atribut inline event (`on*=`), serta skema URI berbahaya (`javascript:`, `vbscript:`, `data:`) dari string Markdown mentah keluaran model. Setelah tes lulus, tuliskan catatan singkat (di luar pengujian otomatis) mengenai minimal dua kasus bypass regex yang menjelaskan alasan DOMPurify atau renderer AST tetap wajib dipakai di production.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-4/` lulus 100%, membuktikan string hasil sanitasi tidak lagi mengandung `<script>`, `javascript:`, maupun `onerror=`.

---

## Ringkasan

- Streaming AI di Next.js App Router paling tepat dibangun memakai `POST` ke Route Handler BFF berbasis `ReadableStream` SSE (`text/event-stream`) dengan `Cache-Control: no-store` dan propagasi `AbortController`, sehingga TTFB tetap cepat tanpa membocorkan prompt ke URL query string.
- Seluruh API key penyedia LLM wajib berada murni di server (tidak pernah memakai prefiks `NEXT_PUBLIC_*`) dan dijaga sejak konfigurasi dengan pemeriksaan seperti `assertServerLlmKeyNotPublic`.
- Grounding RAG dan Server Tool berpola MCP menjaga integritas bisnis NusaMarket (`BR-01`, `BR-02`, `BR-04`) karena harga integer Rupiah dan ketersediaan produk selalu diambil dari sumber data terverifikasi, bukan halusinasi model.
- Penyaringan teks atau regex terhadap prompt injection hanya berfungsi sebagai heuristik lapisan tambahan (defense-in-depth); pertahanan nyata wajib berada di luar model melalui otorisasi sesi & tool server-side, akses read-only, validasi Zod ketat, rate limit, dan review manusia sebelum aksi sensitif.
- Generative UI harus mengikuti pola *Data-Driven UI Registry* memakai `z.discriminatedUnion` whitelist (`text`, `product_card`, `comparison_table`), bukan me-render HTML atau nama komponen mentah dari LLM.
- Sanitizer regex anti-XSS bermanfaat sebagai latihan dasar, tetapi di production wajib ditingkatkan ke renderer Markdown berbasis AST atau DOMPurify ditambah header CSP ketat.
- Rate limiter `Map` in-memory di simulasi lokal harus digantikan dengan penyimpanan terdistribusi (seperti Redis) dan autentikasi `x-session-id` harus diganti verifikasi `HttpOnly` cookie kriptografis sebelum aplikasi di-deploy ke production.

---

## Referensi resmi

- [Next.js Docs: Route Handlers & Streaming](https://nextjs.org/docs/app/building-your-application/routing/route-handlers#streaming)
- [Model Context Protocol (MCP) Specification](https://modelcontextprotocol.io/specification/)
- [OWASP LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)
- [OWASP Cross Site Scripting Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- [MDN Web Docs: ReadableStream](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream)
- [MDN Web Docs: Using Server-Sent Events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
- [Zod Documentation: Discriminated Unions](https://zod.dev/api#discriminated-unions)
- [React Reference: `dangerouslySetInnerHTML`](https://react.dev/reference/react-dom/components/common#dangerously-setting-the-inner-html)

---

## Checkpoint capstone

Checklist berikut menghubungkan materi Modul 26 ke [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md) serta aturan bisnis `BR-01`, `BR-02`, dan `BR-04`:

- [x] Asisten belanja AI streaming dengan Server Tool pencarian katalog produk & sanitasi Markdown aman XSS diterapkan pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).
- [x] Seluruh harga produk pada payload tool katalog dan kartu Generative UI direpresentasikan sebagai integer Rupiah (`BR-02`) dari sumber data server (`BR-01`), tanpa menyertakan field privat supplier (`BR-04`).
- [ ] Saat menghubungkan ke penyedia LLM dan PostgreSQL nyata di deployment production Anda, ganti header simulasi `x-session-id` dengan verifikasi sesi `HttpOnly` cookie, pindahkan `checkRateLimit` ke Redis terdistribusi, dan wajibkan konfirmasi manusia di UI sebelum aksi keranjang atau checkout QRIS.

---

**Navigasi:** [← Modul 25: Internationalization, Format Indonesia & Multi-Timezone](../25-internationalization-format-indonesia-dan-multi-timezone/README.md) · [Modul 27: Cache Components, PPR & Edge vs Node Runtime →](../27-cache-components-ppr-dan-edge-runtime-tradeoff/README.md) · [Silabus](../../../SILABUS.md)
