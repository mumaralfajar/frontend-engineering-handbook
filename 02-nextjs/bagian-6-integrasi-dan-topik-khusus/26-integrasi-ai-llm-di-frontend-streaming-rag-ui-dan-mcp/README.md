# Modul 26 · Integrasi AI/LLM di Frontend (Streaming, RAG UI & MCP)

**Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami Route Handler SSE, validasi Zod, dan isolasi modul server.

> [!NOTE]
> **Simulasi offline deterministik:** Proyek `kode/` modul ini tidak memasang SDK penyedia LLM eksternal. Streaming SSE, pencarian katalog RAG (`searchCatalogTool`), dan output model disimulasikan secara lokal secara deterministik agar pengujian berjalan tanpa API key atau koneksi eksternal.

> **Ringkasan singkat:** Merancang Route Handler AI [streaming](../../../05-lampiran/glosarium.md#streaming-ssr) yang aman (rate limiting, validasi sesi server, perlindungan `LLM_API_KEY`), menghubungkan Server Tools berpola MCP ke backend [RAG](../../../05-lampiran/glosarium.md#rag) NusaMarket, serta Generative UI aman dengan Zod schema whitelist dan sanitasi Markdown anti-[XSS](../../../05-lampiran/glosarium.md#xss).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membangun endpoint AI streaming berbasis `ReadableStream` SSE di Route Handler Next.js dengan validasi sesi server dan sliding-window rate limiting.
2. Menghubungkan Server Tool berpola MCP (Model Context Protocol) untuk mencari katalog produk [RAG](../../../05-lampiran/glosarium.md#rag) secara terstruktur tanpa mengekspos `LLM_API_KEY` ke browser.
3. Membatasi blok Generative UI yang boleh di-render model memakai `z.discriminatedUnion` whitelist (`product_card`, `comparison_table`, `text`).
4. Menyaring keluaran Markdown AI (`sanitizeAiMarkdown`) dari tag `<script>`, atribut `on*=`, dan tautan `javascript:` untuk mencegah serangan [XSS](../../../05-lampiran/glosarium.md#xss).

---

## Konsep

### 1. Arsitektur BFF Streaming AI & Server Tools (Pola MCP)

Setiap panggilan ke model LLM wajib melewati backend BFF Next.js (`src/app/api/ai/chat/route.ts`):
- **Validasi Sesi & Rate Limit:** Tolak permintaan anonim (`401`) atau pengguna yang melewati batas kuota per menit (`429`) sebelum memanggil penyedia LLM berbayar.
- **Server Tool / MCP:** Model tidak mengarang harga atau stok produk. Server menjalankan tool deterministik (`searchCatalogTool`) terhadap katalog internal NusaMarket lalu mengalirkan hasilnya sebagai event SSE progresif.

```mermaid
flowchart LR
    A["Browser Chat UI"] -->|"POST /api/ai/chat"| B["Route Handler: Cek Sesi & Rate Limit"]
    B --> C["Server Tool MCP: searchCatalogTool"]
    C --> D["Zod Whitelist & Sanitasi XSS"]
    D -->|"SSE ReadableStream"| A
```

### 2. Generative UI Aman & Sanitasi Markdown Anti-XSS

Mengizinkan LLM menghasilkan HTML mentah atau nama komponen sembarangan membuka celah [XSS](../../../05-lampiran/glosarium.md#xss) dan injeksi UI. Terapkan dua lapisan pertahanan:
1. **Zod Schema Whitelist:** Validasi payload terstruktur dari model hanya untuk tipe komponen yang terdaftar (`product_card`, `comparison_table`, `text`). Payload di luar whitelist ditolak secara eksplisit.
2. **Sanitasi Markdown:** Bersihkan `<script>`, inline event handler (`onerror=`, `onload=`), dan URI `javascript:` sebelum teks di-render di UI chat.

### Legacy Bridge Note

Kesalahan klasik pada prototipe awal AI di frontend adalah memasang `NEXT_PUBLIC_OPENAI_API_KEY` dan memanggil SDK LLM langsung dari browser. Siapa pun dapat menyalin kunci tersebut dari tab Network DevTools dan menguras kuota perusahaan. Selalu simpan kunci LLM di sisi server murni.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/server/ai-tools.ts`](kode/src/server/ai-tools.ts) — `checkRateLimit` sliding-window, `searchCatalogTool` RAG NusaMarket, dan guard `LLM_API_KEY`.
- [`kode/src/lib/generative-ui.ts`](kode/src/lib/generative-ui.ts) — skema Zod `GenerativeBlockSchema` whitelist dan `sanitizeAiMarkdown`.
- [`kode/src/app/api/ai/chat/route.ts`](kode/src/app/api/ai/chat/route.ts) — Route Handler SSE streaming aman.

```powershell
cd 02-nextjs/bagian-6-integrasi-dan-topik-khusus/26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/kode
.\uji.ps1
```

Hasil yang diharapkan: `next build`, `tsc --noEmit`, `vitest run` (3/3 test), dan `solusi/latihan-1..4` seluruhnya lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Wajibkan timeout pada setiap pemanggilan tool eksternal/MCP, log token usage per pengguna untuk deteksi penyalahgunaan, dan terapkan `Cache-Control: no-store` pada seluruh respons streaming AI.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Me-render output Markdown dari LLM menggunakan `dangerouslySetInnerHTML` tanpa sanitasi terlebih dahulu memungkinkan prompt injection mengeksekusi skrip berbahaya di sesi pengguna.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Sliding-Window Rate Limiter (`solusi/latihan-1/`):**
   Implementasikan `checkRateLimit(bucket, key, limit, windowMs, now)` untuk membatasi jumlah permintaan chat per pengguna.
2. **Latihan 2 — Kontrak Server Tool MCP Katalog (`solusi/latihan-2/`):**
   Buat `searchCatalogTool(query)` yang mengembalikan maksimal N produk terverifikasi sesuai kata kunci tanpa pernah mengarang harga.
3. **Latihan 3 — Whitelist Generative UI dengan Zod (`solusi/latihan-3/`):**
   Tulis parser `parseGenerativeUiBlock(input)` yang hanya meloloskan tipe `product_card` dan `text` sesuai skema ketat Zod.
4. **Latihan 4 — Pembersih Markdown Anti-XSS (`solusi/latihan-4/`):**
   Bangun `sanitizeAiMarkdown(raw)` yang menghapus tag `<script>`, atribut `on*=`, dan tautan `javascript:`.

---

## Di dunia nyata

Di produksi, asisten belanja AI pada marketplace memakai arsitektur Server Tool agar model hanya merujuk harga dan stok yang benar-benar ada di database, sementara streaming SSE menjaga persepsi kecepatan respons.

---

## Ringkasan

- Semua panggilan LLM dan tool RAG/MCP wajib berada di sisi server dengan validasi sesi serta rate limit.
- Generative UI harus divalidasi dengan whitelist skema Zod, dan keluaran teks wajib disanitasi dari vektor XSS.

---

## Referensi resmi

- [Next.js Docs: Route Handlers & Streaming](https://nextjs.org/docs/app/building-your-application/routing/route-handlers#streaming)
- [Model Context Protocol (MCP) Specification](https://modelcontextprotocol.io/specification/)

---

## Checkpoint capstone

- [x] Asisten belanja AI streaming dengan Server Tool pencarian katalog produk & sanitasi Markdown aman XSS diterapkan pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).

---

**Navigasi:** [← Modul 25: Internationalization, Format Indonesia & Multi-Timezone](../25-internationalization-format-indonesia-dan-multi-timezone/README.md) · [Modul 27: Cache Components, PPR & Edge vs Node Runtime →](../27-cache-components-ppr-dan-edge-runtime-tradeoff/README.md) · [Silabus](../../../SILABUS.md)
