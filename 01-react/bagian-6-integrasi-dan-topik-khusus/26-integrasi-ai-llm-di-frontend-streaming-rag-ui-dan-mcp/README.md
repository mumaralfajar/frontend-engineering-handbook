# Modul 26 · Integrasi AI/LLM di Frontend (Streaming, RAG UI & MCP)

**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai `AbortController` (Modul 07), validasi Zod 4 (Modul 06), dan sanitasi XSS DOMPurify (Modul 14).

> [!NOTE]
> **Simulasi offline deterministik:** Proyek `kode/` modul ini tidak memasang SDK penyedia LLM eksternal (seperti Vercel AI SDK, OpenAI, atau Anthropic SDK). Aliran NDJSON token, sitasi RAG, dan proposal tool call disimulasikan secara lokal agar pengujian berjalan deterministik tanpa API key.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonsumsi respons AI streaming real-time berbasis [ReadableStream](../../../05-lampiran/glosarium.md#readable-stream) NDJSON dengan `TextDecoder({ stream: true })` dan tombol Stop berbasis `AbortController`.
2. Me-render sitasi sumber [RAG](../../../05-lampiran/glosarium.md#rag) secara terstruktur di samping teks jawaban.
3. Memvalidasi proposal tool call (pola MCP / function calling) dengan Zod 4 dan menerapkan konfirmasi manusia sebelum mutasi dijalankan.
4. Menyaring keluaran Markdown/HTML dari LLM dengan `DOMPurify` untuk menutup celah XSS.

---

## 1. Streaming `ReadableStream` & `AbortController`

Menunggu seluruh respons LLM selesai dalam satu JSON memaksa pengguna menatap loading spinner belasan detik. Dengan [ReadableStream](../../../05-lampiran/glosarium.md#readable-stream) pada [kode/src/ai/stream-client.ts](kode/src/ai/stream-client.ts), setiap chunk token langsung ditampilkan begitu tiba di browser.

```mermaid
flowchart LR
    A["fetch() ReadableStream"] --> B["TextDecoder({ stream: true })"]
    B --> C["Line Buffer NDJSON"]
    C -->|"token"| D["DOMPurify Markdown Renderer"]
    C -->|"citation"| E["Badge Sumber RAG"]
    C -->|"tool_proposal"| F["Zod 4 Validator & Preview Konfirmasi"]
```

Agar aman dari kebocoran stream ketika pengguna menekan tombol Stop atau pindah rute, hubungkan `AbortSignal` ke `reader.cancel()` dan selalu panggil `reader.releaseLock()` di blok `finally`.

---

## 2. Validasi Tool Call Preview & Sanitasi XSS

Output model bahasa adalah input tidak tepercaya. Dua pertahanan wajib pada UI asisten AntreRapi:

- **Validasi Skema Tool Call ([kode/src/ai/tool-call-schema.ts](kode/src/ai/tool-call-schema.ts)):** Setiap proposal tool call (`check_slots`, `propose_booking`) di-parse via `aiToolProposalSchema.safeParse(...)`. UI hanya menampilkan kartu preview untuk disetujui pengguna secara eksplisit (human-in-the-loop — atau tinjauan manual sebelum mutasi).
- **Sanitasi Markdown/HTML ([kode/src/ai/safe-markdown.ts](kode/src/ai/safe-markdown.ts)):** Karakter HTML mentah di-escape terlebih dahulu lalu disaring ulang dengan `DOMPurify.sanitize` dengan allowlist tag sempit (`strong`, `code`, `br`, `p`).

> [!IMPORTANT]
> **Di production:** Jangan pernah mengeksekusi mutasi database (seperti reschedule atau pembatalan booking) secara otomatis hanya dari event tool call LLM tanpa validasi Zod dan konfirmasi eksplisit pengguna atau server-side policy check.

> [!WARNING]
> **Jebakan:** Me-render Markdown AI dengan `dangerouslySetInnerHTML` tanpa `DOMPurify` membuka celah XSS instan jika dokumen RAG atau prompt mengandung `<img onerror=...>` maupun tautan `javascript:`.

---

## 3. Jembatan Legacy: Dari Spinner Blocking ke Progressive Stream

Pada integrasi AI generasi awal, frontend hanya memanggil `await fetch('/api/ai')` sekali dan menunggu 10–20 detik. Melalui adapter bertahap seperti `streamWithLegacyFallback`, UI bisa segera mendukung streaming token sambil tetap menerima respons penuh dari endpoint lama selama masa transisi backend.

---

## 4. Latihan Praktik

1. **Parser `ReadableStream` NDJSON & `AbortController`** — Implementasikan pembaca stream yang merakit potongan UTF-8 terbelah antar frame dan berhenti saat `signal.aborted`.  
   *Kriteria selesai:* Chunk yang terpotong di tengah JSON tetap terurai utuh menjadi token. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Validator Tool Call Preview Zod 4** — Buat skema Zod 4 yang hanya meloloskan `check_slots` dan `reschedule_booking` dengan `requiresUserConfirmation: true`.  
   *Kriteria selesai:* Tool di luar daftar atau yang melewati konfirmasi mengembalikan `null`. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Sanitasi Output LLM dengan `DOMPurify`** — Implementasikan sanitizer HTML yang menghapus `<script>`, event handler `onclick`, dan tautan `javascript:`.  
   *Kriteria selesai:* Tag aman (`<strong>`) bertahan sementara payload XSS hilang. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Adapter Migrasi Progressive Stream** — Tulis helper yang membaca `AsyncIterable` streaming dan fallback ke fungsi fetch penuh legacy.  
   *Kriteria selesai:* `onToken` terpanggil per chunk pada mode streaming. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [x] Asisten jadwal streaming AI (`ReadableStream` + `AbortController`) dengan preview tool call tervalidasi Zod 4 dan sanitasi Markdown XSS terintegrasi ke [Capstone AntreRapi Milestone M5](../../capstone-saas-booking-console/README.md).

---

## Rangkuman

- Gunakan `ReadableStream` + `TextDecoder({ stream: true })` dan `AbortController` untuk pengalaman chat AI responsif yang dapat dihentikan kapan saja.
- Perlakukan seluruh teks Markdown dan payload tool call dari LLM sebagai input tidak tepercaya dengan DOMPurify dan Zod 4.

---

## Referensi

- [MDN — `ReadableStream`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream)
- [OWASP — LLM Prompt Injection & Output Handling](https://owasp.org/www-project-top-10-for-large-language-model-applications/)
- [Model Context Protocol (MCP)](https://modelcontextprotocol.io/)

---

← [Modul 25 · Internationalization (i18n), Format Indonesia & Multi-Timezone](../25-internationalization-format-indonesia-dan-multi-timezone/README.md) · [Modul 27 · React 19 Compiler & Fine-Grained Optimization](../27-react-19-compiler-dan-fine-grained-optimization/README.md) →
