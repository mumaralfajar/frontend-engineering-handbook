# Kode Modul 26 — Integrasi AI/LLM di Frontend (Streaming, RAG UI & MCP)

Proyek referensi AntreRapi untuk membangun asisten jadwal AI berbasis `ReadableStream` NDJSON dengan pembatalan `AbortController`, sitasi dokumen RAG, validasi preview tool call menggunakan Zod 4, dan sanitasi output Markdown/HTML via DOMPurify.

## Struktur Berkas

- [src/ai/stream-client.ts](src/ai/stream-client.ts) — Consumer `ReadableStream<Uint8Array>` dengan `TextDecoder({ stream: true })` dan dukungan `AbortSignal`.
- [src/ai/tool-call-schema.ts](src/ai/tool-call-schema.ts) — Validasi skema Zod 4 untuk proposal tool call (`check_slots`, `propose_booking`) sebelum konfirmasi pengguna.
- [src/ai/safe-markdown.ts](src/ai/safe-markdown.ts) — Sanitasi ketat HTML/Markdown keluaran LLM memakai `DOMPurify`.
- [src/app.tsx](src/app.tsx) — UI chat streaming AI AntreRapi dengan tombol Stop dan preview konfirmasi tool call.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
.\uji.ps1
```
