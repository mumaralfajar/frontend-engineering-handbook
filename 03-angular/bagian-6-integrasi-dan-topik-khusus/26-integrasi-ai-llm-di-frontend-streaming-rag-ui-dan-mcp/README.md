# Modul 26 · Integrasi AI/LLM di Frontend (Streaming, RAG UI & MCP)

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai Angular Signals, `AbortController`, sanitasi XSS, dan kepatuhan PII (`BR-01`, `BR-04`) dari Modul 07, 11, dan 14.

> [!NOTE]
> **Simulasi offline deterministik:** Proyek `kode/` modul ini tidak memasang SDK penyedia LLM eksternal. Aliran token SSE/ReadableStream, sitasi dokumen SOP RAG, dan usulan aksi MCP disimulasikan secara lokal secara deterministik tanpa API key maupun jaringan eksternal.

> **Ringkasan singkat:** Merancang UI asisten CS internal FinCore berbasis AI/LLM yang membaca token respons secara bertahap lewat `ReadableStream` / [Server-Sent Events (SSE)](../../../05-lampiran/glosarium.md#sse) ke [Signal](../../../05-lampiran/glosarium.md#signal) dengan dukungan pembatalan [AbortController](../../../05-lampiran/glosarium.md#abort-controller), membersihkan HTML hasil LLM menggunakan [DomSanitizer](../../../05-lampiran/glosarium.md#dom-sanitizer) / [DOMPurify](../../../05-lampiran/glosarium.md#dompurify) + [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types) agar kebal [XSS](../../../05-lampiran/glosarium.md#xss), menampilkan sitasi [RAG](../../../05-lampiran/glosarium.md#rag), serta mewajibkan konfirmasi human-in-the-loop sebelum eksekusi tool MCP melalui BFF.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonsumsi stream token AI via `ReadableStream` atau [Server-Sent Events (SSE)](../../../05-lampiran/glosarium.md#sse) ke dalam [Signal](../../../05-lampiran/glosarium.md#signal) secara inkremental serta membatalkannya bersih memakai [AbortController](../../../05-lampiran/glosarium.md#abort-controller).
2. Mencegah celah prompt-injection [XSS](../../../05-lampiran/glosarium.md#xss) pada Markdown/HTML hasil LLM melalui sanitasi berlapis ([DomSanitizer](../../../05-lampiran/glosarium.md#dom-sanitizer), DOMPurify, dan [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types)).
3. Menyajikan audit log sitasi dokumen SOP [RAG](../../../05-lampiran/glosarium.md#rag) sehingga petugas cabang dapat memverifikasi sumber jawaban model.
4. Menerapkan gerbang human-in-the-loop yang menolak pengiriman PII mentah (`BR-04`) dan mewajibkan persetujuan eksplisit petugas sebelum memanggil aksi finansial MCP di backend (`BR-01`).

---

## Konsep

### 1. Streaming Token, Sanitasi & Audit Sitasi RAG

```mermaid
flowchart LR
    A["BFF AI Stream (SSE / ReadableStream)"] --> B["Signal State (answer, status, citations)"]
    B --> C["Sanitasi HTML (Strip script, on*, javascript:)"]
    C --> D{"Aksi MCP Sensitif?"}
    D -->|"Ya"| E["Gerbang Human-in-the-Loop + Cek BR-04"]
    E -->|"Disetujui Petugas"| F["Eksekusi via BFF MCP Client"]
```

- **Streaming ke Signal:** Setiap potongan byte didekodekan via `TextDecoder` dengan opsi `{ stream: true }` agar karakter UTF-8 multi-byte tidak terpotong di batas chunk, lalu di-append ke `answer` Signal.
- **Pertahanan XSS & Prompt Injection:** LLM dapat terpapar konten eksternal berisi payload `<img onerror=...>`. Output harus disanitasi sebelum di-render ke DOM, dan header CSP `require-trusted-types-for 'script'` memberi lapis proteksi tambahan di browser.

### 2. MCP di Frontend & Human-in-the-Loop

Browser tidak pernah terhubung langsung ke server MCP dengan kredensial privat. Frontend memanggil BFF terotentikasi, menampilkan rencana tool call beserta parameter non-PII (`BR-04`), dan menunggu klik persetujuan eksplisit petugas sebelum eksekusi dikirim.

### Legacy Bridge Note

Integrasi AI generasi awal sering memicu request HTTP lalu melakukan polling `setInterval` setiap 2 detik ke endpoint `/jobs/{id}` hingga selesai, sehingga UX terasa kaku dan membebani server dengan ratusan request kosong. Streaming HTTP `ReadableStream` atau SSE langsung mengirim token pertama dalam hitungan milidetik dan dapat dihentikan seketika melalui `AbortController`.

---

## Di dunia nyata

Pada portal layanan nasabah FinCore, asisten CS membantu petugas mencari prosedur pembukaan blokir rekening dari ratusan dokumen SOP internal:
- **Anti-halusinasi:** Setiap jawaban wajib mencantumkan ID dokumen dan bagian SOP sumbernya (`citations`) agar petugas tidak mengandalkan teks model semata.
- **Kepatuhan regulasi (`BR-04`):** Prompt maupun payload konfirmasi aksi dilarang mengirimkan NIK 16 digit atau saldo mentah ke model eksternal tanpa redaksi.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan `parseSseTokenChunk` untuk mengekstrak token teks dari baris event `data:` SSE.
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun `sanitizePromptOutput` yang menghapus tag `<script>`, `<iframe>`, atribut `on*`, dan skema `javascript:`.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang `validateRagCitations` yang memastikan setiap sitasi SOP memiliki `docId`, `title`, dan skor relevansi valid.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan `evaluateHumanInTheLoopGate` yang menolak payload ber-NIK 16 digit (`BR-04`) dan mewajibkan `reviewerId`.

---

## Bacaan lanjutan

- [Angular Docs: Security & Sanitization](https://angular.dev/best-practices/security)
- [MDN: Using ReadableStream & TextDecoderStream](https://developer.mozilla.org/en-US/docs/Web/API/Streams_API/Using_readable_streams)

---

## Checkpoint capstone

- [x] Asisten CS streaming `ReadableStream` + Signal, sanitasi Markdown bebas XSS, sitasi RAG, dan konfirmasi human-in-the-loop terpasang di [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 25: i18n, Format Indonesia & Multi-Timezone](../25-internationalization-format-indonesia-dan-multi-timezone/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Modul 27: RxJS & Reactive Architecture →](../27-rxjs-dan-reactive-architecture-mendalam-finansial/README.md) · [Silabus](../../../SILABUS.md)
