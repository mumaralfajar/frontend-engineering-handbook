# Bab 01: Web Platform & Browser Internals

> **Bagian:** 01 — Fondasi Web, Bahasa & Tooling | **Level:** Pemula → Architect | **Prasyarat:** Tidak ada | **Estimasi Baca:** 35 menit

[← Daftar Isi](../README.md) | [Bab Berikutnya: JavaScript Modern Mendalam →](./02-javascript-modern-mendalam.md)

---

## Mengapa Architect Tetap Mempelajari Browser Internals?

React dan Angular pada dasarnya tidak menciptakan UI dari nol; keduanya adalah **abstraksi di atas Browser API** (`DOM`, `CSSOM`, `History API`, `Fetch API`, dan *Event System*). Ketika sebuah aplikasi React terasa lambat karena *layout thrashing*, atau aplikasi Angular mengalami *CORS error* dan token bocor di `localStorage`, akar masalahnya hampir selalu berada di lapisan Web Platform. Memahami cara kerja jaringan dan *rendering engine* browser membuat kamu paham **mengapa** Virtual DOM (React) dan fine-grained Signals (Angular) dirancang sedemikian rupa.

---

## 1. Jaringan Modern: HTTP/1.1, HTTP/2, HTTP/3, CORS & Storage

### 1.1 Evolusi Protokol HTTP dan Dampaknya pada Arsitektur Bundle

| Protokol | Mekanisme Transport | Karakteristik Kunci | Dampak ke Strategi Frontend |
| :--- | :--- | :--- | :--- |
| **HTTP/1.1** | TCP, 1 request aktif per koneksi (maks. ~6 koneksi paralel per origin/host) | *Head-of-Line (HoL) Blocking* di level aplikasi | Memaksa era lama melakukan *domain sharding* & menggabung semua file ke 1 giant bundle (`bundle.js`). |
| **HTTP/2** | TCP, *Multiplexing* banyak stream dalam 1 koneksi + Header Compression (HPACK) | Menghilangkan HTTP HoL, tetapi TCP HoL masih ada jika paket hilang | **Code splitting** per route & chunk kecil menjadi sangat efisien karena tidak perlu antre koneksi baru. |
| **HTTP/3** | QUIC (di atas UDP), *1-RTT handshake* awal (*0-RTT* saat resumption), QPACK, stream independen | Hilangnya TCP HoL Blocking; lebih tangguh di jaringan mobile yang sering berpindah sel | Optimal untuk aplikasi mobile-web dengan *streaming* SSR dan asset dinamis paralel. |

### 1.2 Same-Origin Policy (SOP) & CORS

**Origin** didefinisikan oleh kombinasi tepat tiga komponen: **`scheme` (protocol) + `host` + `port`**.
Contoh: `https://app.example.com:443` berbeda origin dengan `https://api.example.com:443` (subdomain berbeda) maupun `http://app.example.com:80` (scheme dan port berbeda).

- **Same-Origin Policy (SOP)**: Kebijakan keamanan bawaan browser yang mencegah script di Origin A membaca response dari Origin B secara sembarangan (misalnya script dari situs berbahaya tidak bisa membaca saldo bank kamu via `fetch` yang membawa session cookie).
- **Cross-Origin Resource Sharing (CORS)**: Mekanisme *opt-in* berbasis HTTP header dari **server tujuan** (`Access-Control-Allow-Origin`, `Access-Control-Allow-Credentials`, `Access-Control-Allow-Methods`) untuk memberi izin kepada origin tertentu.
- **Preflight Request (`OPTIONS`)**: Method selain `GET`/`HEAD`/`POST` sederhana (seperti `PUT`, `PATCH`, `DELETE` **selalu** memicu preflight), atau request dengan custom header (`Authorization: Bearer ...`, `Content-Type: application/json`), memaksa browser mengirim `OPTIONS` terlebih dahulu sebelum request asli dieksekusi.
- **Aturan CORS + Credentials**: Jika frontend mengirim cookie/kredensial lintas origin (`fetch(..., { credentials: "include" })`), server **dilarang** merespons `Access-Control-Allow-Origin: *` — wajib menyebut origin spesifik (`https://app.domain.com`) beserta `Access-Control-Allow-Credentials: true`.

```mermaid
sequenceDiagram
    participant B as Browser (app.domain.com)
    participant API as Backend API (api.domain.com)

    Note over B,API: Request lintas origin dengan JSON dan Authorization header
    B->>API: OPTIONS /v1/orders (Origin, Access-Control-Request-Method: POST, Access-Control-Request-Headers: authorization, content-type)
    API-->>B: 204 No Content (Access-Control-Allow-Origin, Access-Control-Allow-Methods, Access-Control-Allow-Headers, Access-Control-Max-Age: 7200)
    Note over B: Browser memvalidasi header CORS dari server
    B->>API: POST /v1/orders (Authorization: Bearer ...)
    API-->>B: 201 Created (Access-Control-Allow-Origin: https://app.domain.com)
```

> **Catatan Arsitektur**: CORS adalah mekanisme penegakan di **browser**, bukan di `curl` atau Postman. Jika kamu memakai pola **Backend-for-Frontend (BFF)** atau reverse proxy di origin yang sama (`/api/*` menuju server yang sama), browser melihatnya sebagai *same-origin*, sehingga *preflight latency* `OPTIONS` bisa dihilangkan total.

### 1.3 Cookies vs Web Storage vs IndexedDB

| Media Penyimpanan | Kapasitas | Dikirim Otomatis ke Server? | Akses dari JavaScript | Risiko Keamanan Utama & Penggunaan Tepat |
| :--- | :--- | :--- | :--- | :--- |
| **`HttpOnly` Cookie** | ~4 KB per cookie | Ya (sesuai `Domain`, `Path`, `Secure`, `SameSite=Strict/Lax/None`) | **Tidak bisa** diakses `document.cookie` | Kebal pencurian **XSS**, namun rentan **CSRF** tanpa `SameSite` kuat & anti-CSRF header; wajib `Secure` di HTTPS. **Wajib untuk Refresh Token / Session ID.** |
| **`localStorage`** | ~5–10 MB | Tidak | Ya (sinkron/blocking, persisten lintas tab) | **Rentan dicuri XSS.** Cocok untuk preferensi non-sensitif (tema dark/light, bahasa, layout sidebar). |
| **`sessionStorage`** | ~5–10 MB | Tidak | Ya (sinkron/blocking, terisolasi per tab) | Cocok untuk state sementara *multi-step wizard* dalam 1 tab; hilang saat tab ditutup. |
| **`IndexedDB`** | Ratusan MB–GB | Tidak | Ya (asinkron, non-blocking) | Cocok untuk *offline-first PWA*, cache katalog besar, atau sinkronisasi data lokal. |

### 1.4 Semantik HTTP & Header Caching Browser

- **Status Codes & Idempotency**: `2xx` sukses (`200`, `201`, `204`), `3xx` redirect/cache (`304 Not Modified`), `4xx` kesalahan klien (`400`, `401` unauthenticated, `403` forbidden, `404`, `409` conflict, `422` validasi), `5xx` error server. Method `GET`, `PUT`, `DELETE` bersifat *idempotent* secara semantik, sedangkan `POST` tidak idempotent tanpa *Idempotency-Key*.
- **`Cache-Control` & `ETag`**: Aset JS/CSS ber-hash memakai `Cache-Control: public, max-age=31536000, immutable`; dokumen HTML memakai `Cache-Control: no-cache` + `ETag` sehingga browser melakukan revalidasi cepat dan menerima `304 Not Modified` bila belum berubah.

---

## 2. Browser Rendering Pipeline: Fondasi Memahami React & Angular

Setiap kali halaman dimuat atau state UI berubah, browser menjalankan rangkaian langkah deterministik bernama **Critical Rendering Path (CRP)**. Memahami pipa ini adalah kunci memahami optimasi performa frontend.

```mermaid
flowchart LR
    HTML["HTML Bytes"] --> DOM["1. DOM Tree"]
    CSS["CSS Bytes"] --> CSSOM["2. CSSOM Tree"]
    DOM --> RT["3. Render Tree (Visible Nodes)"]
    CSSOM --> RT
    RT --> Layout["4. Layout / Reflow (Posisi & Ukuran)"]
    Layout --> Paint["5. Paint (Pixels, Warna, Teks, Shadow)"]
    Paint --> Comp["6. Composite (Gabung Layer di GPU)"]
```

### Penjelasan Tiap Tahap & Biaya Komputasinya

1. **DOM & CSSOM Construction**: Browser mem-parsing byte HTML menjadi pohon node (**DOM**) dan aturan CSS menjadi **CSSOM**. Tag `<script>` klasik tanpa `defer`/`async` memblokir parsing HTML karena JS berpotensi memanggil `document.write` atau memodifikasi DOM.
2. **Render Tree**: Penggabungan DOM dan CSSOM, hanya mencakup elemen yang terlihat (`display: none` dibuang dari Render Tree, sementara `visibility: hidden` tetap masuk karena memakan ruang).
3. **Layout (Reflow)** — *Sangat Mahal*: Menghitung koordinat `(x, y)` dan dimensi `(width, height)` setiap kotak di layar. Mengubah properti geometris seperti `width`, `height`, `top`, `left`, `margin`, atau `font-size` memaksa browser menghitung ulang layout (sering menjalar ke anak maupun induk elemen).
4. **Paint (Rasterization)** — *Mahal*: Mengisi piksel aktual: warna latar, teks, border, `box-shadow`.
5. **Composite** — *Paling Murah (GPU Accelerated)*: Menggabungkan layer bitmap yang sudah digambar. Animasi menggunakan **`transform`** dan **`opacity`** sering dapat langsung melompati tahap Layout dan Paint, langsung dieksekusi di **Compositor Thread (GPU)** pada 60–120 FPS!

### Jembatan ke React & Angular

- **Layout Thrashing**: Jika kode JavaScript membaca ukuran layout (misal `element.offsetHeight`) lalu langsung menulis style (`element.style.height = ...`) berulang kali dalam satu frame (misal dalam loop), browser terpaksa menjalankan *Forced Synchronous Layout* berkali-kali.
- **Kenapa React memakai Virtual DOM / Fiber?** Memutasi DOM asli secara membabi-buta jauh lebih mahal daripada menghitung diff di objek JS memori, lalu melakukan **batch write** ke DOM dalam satu commit phase.
- **Kenapa Angular memakai Signals & Local Change Detection?** Saat Signal berubah, Angular menandai hanya *component view (`LView`)* yang mengonsumsi signal tersebut (*view-level local change detection*) sambil melewati seluruh ancestor dan sibling `OnPush` yang tidak terdampak, lalu compiler Ivy memperbarui binding DOM yang berubah secara selektif.

---

## 3. Semantic HTML & Accessibility (A11y) Sejak Hari Pertama

Framework modern tetap menghasilkan HTML. Memakai `<div>` untuk semua hal merusak aksesibilitas, SEO, dan keyboard navigation.

- **Landmark Elements**: Gunakan `<header>`, `<nav>`, `<main>`, `<article>`, `<section>`, `<aside>`, `<footer>` sehingga *screen reader* dapat melompat antar bagian secara instan.
- **Interaktif Bawaan & Jebakan `<form>`**: Elemen `<button type="button">` otomatis mendukung `Tab` focus, `Enter`/`Space`, dan `disabled` (wajib tulis `type="button"` jika bukan tombol submit, karena default `<button>` di dalam `<form>` adalah `type="submit"`!). Jangan menggantinya dengan `<div onClick={...}>`.
- **DOM Event Propagation (Fondasi Event React & Angular)**: Event DOM mengalir dalam 3 fase — **Capturing** (root → target), **Target**, dan **Bubbling** (target → root). React memanfaatkan **Event Delegation** pada root container untuk seluruh synthetic events; gunakan `e.preventDefault()` untuk menahan aksi default browser (mis. reload `<form>`) dan `e.stopPropagation()` hanya bila perlu menghentikan event merambat ke parent handler.
- **WCAG & ARIA Principles**: *First Rule of ARIA*: "Jangan gunakan ARIA jika elemen HTML semantik bawaan sudah menyediakannya." Gunakan ARIA (`aria-expanded`, `aria-controls`, `aria-live="polite"`, `aria-describedby`) hanya pada komponen dinamis/custom seperti *Combobox*, *Modal*, atau *Toast*.

```html
<!-- Contoh Struktur Landmark HTML5 Standar Aplikasi Web -->
<body>
  <a class="skip-link" href="#main-content">Lewati ke konten utama</a>
  <header>
    <nav aria-label="Navigasi Utama">
      <ul>
        <li><a href="/katalog">Katalog</a></li>
        <li><a href="/pesanan">Pesanan</a></li>
      </ul>
    </nav>
  </header>
  <main id="main-content" tabindex="-1">
    <section aria-labelledby="promo-heading">
      <h1 id="promo-heading">Produk Pilihan</h1>
    </section>
  </main>
  <footer>© 2026 Platform Commerce</footer>
</body>
```

---

## 4. Modern CSS untuk Arsitektur UI

Memahami fondasi CSS modern menghilangkan ketergantungan berlebih pada hack JavaScript untuk layout:

1. **Box Model, Specificity & Stacking Context**: Terapkan `box-sizing: border-box` secara global agar `padding` dan `border` tidak membesarkan ukuran kotak; pahami hierarki spesifisitas (*inline style > ID > class/pseudo-class > element*) serta bagaimana properti seperti `transform`, `opacity < 1`, atau `isolation: isolate` menciptakan **Stacking Context** baru tempat `z-index` dievaluasi secara lokal.
2. **Flexbox (1-Dimensi) vs CSS Grid (2-Dimensi)**: Gunakan Flexbox untuk bar navigasi, grup tombol, dan alignment satu sumbu; gunakan Grid (`grid-template-columns: repeat(auto-fit, minmax(280px, 1fr))`) untuk layout halaman dan galeri kartu responsif tanpa banyak media query.
3. **CSS Custom Properties (`--token`)**: Berbeda dengan variabel Sass yang statis saat compile time, CSS Variables bersifat dinamis di runtime, mengikuti cascade DOM, dan menjadi fondasi utama *Design System theming* (Light/Dark/High-Contrast mode) di React maupun Angular.
4. **Cascade Layers (`@layer`)**: Mengontrol prioritas spesifisitas secara eksplisit (`@layer reset, tokens, base, components, utilities;`), mencegah "perang `!important`" ketika mengintegrasikan library pihak ketiga (seperti Angular Material) dengan utility CSS (seperti Tailwind).
5. **Container Queries (`@container`)**: Memungkinkan komponen mengubah layout-nya berdasarkan ukuran **wadah induknya**, bukan ukuran layar viewport. Ini sangat krusial bagi arsitektur *component-driven* karena sebuah `<ProductCard>` bisa diletakkan di sidebar sempit maupun grid utama secara independen.

```css
/* Contoh kombinasi @layer, CSS Grid auto-fit, dan @container query */
@layer tokens, base, components, utilities;

@layer components {
  .product-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 1.25rem;
  }

  .card-wrapper {
    container-type: inline-size;
    container-name: product-card;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  /* Komponen otomatis berubah horizontal jika kontainernya >= 420px, tidak peduli ukuran layar! */
  @container product-card (min-width: 420px) {
    .card {
      flex-direction: row;
      align-items: center;
    }
  }
}
```

---

## 5. Evolusi Paradigma Rendering: MPA, SPA, SSR, SSG, ISR & Islands

```mermaid
flowchart TD
    REQ["Request Pengguna ke URL"]
    REQ --> MPA["MPA Klasik (Server kirim HTML utuh tiap klik)"]
    REQ --> SPA["SPA / CSR (Server kirim shell kosong + JS besar)"]
    REQ --> SSR["SSR + Hydration (Server render HTML dinamis -> JS aktifkan event)"]
    REQ --> SSG["SSG / Prerender (HTML dibangun saat build time -> CDN)"]
    REQ --> ISR["ISR / Hybrid (Cache static CDN + revalidasi berkala di background)"]
    REQ --> ISL["Islands & Incremental Hydration (HTML statis default -> hydrate pulau interaktif saja)"]
```

- **MPA (Multi-Page Application)**: Setiap perpindahan halaman me-reload seluruh dokumen. SEO bagus dan JS ringan, tetapi transisi antar halaman terasa berkedip dan sulit mempertahankan state client kompleks (seperti audio player atau grid filter kompleks).
- **SPA (Single-Page Application / CSR)**: Server mengirim `<div id="root"></div>` (React) atau `<app-root></app-root>` (Angular) beserta bundle JS. Setelah JS diunduh, di-parse, dan dieksekusi, barulah UI muncul. Interaktivitas sangat mulus setelah termuat, tetapi rentan *initial load* lambat (LCP tinggi) dan tantangan SEO jika tidak ditangani.
- **SSR + Hydration**: Server menjalankan komponen React/Angular untuk menghasilkan HTML siap tampil (*First Contentful Paint* cepat & ramah crawler), lalu browser mengunduh JS untuk "menghidupkan" (*hydrate*) listener event pada DOM tersebut.
- **SSG & ISR**: HTML sudah dibuat saat *build time* (SSG) atau diperbarui di background setelah batas waktu tertentu (ISR), memberikan kecepatan tertinggi via CDN Edge.
- **Islands, Streaming & Incremental Hydration**: Halaman dikirim sebagai HTML statis ringan dan hanya "pulau" komponen interaktif yang ter-hydrate sesuai kebutuhan (*Islands Architecture*, dipopulerkan oleh Astro dan menginspirasi **`@defer` Incremental Hydration** di Angular serta **RSC Islands** di Next.js). Streaming juga mengirim kerangka atas lebih dulu sementara bagian lambat menyusul (dibahas mendalam di [Bab 14](../03-state-data-dan-rendering/14-ssr-meta-framework-dan-performa-web.md)).

---

## 6. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Memicu Layout Thrashing & Animasi Non-Composited

```typescript
// BAD: Membaca & menulis properti geometris secara bergantian dalam loop (Forced Synchronous Layout)
// Plus menganimasikan `left`, yang memicu Reflow + Paint di setiap frame.
function animateCardsBad(cards: HTMLElement[]) {
  cards.forEach((card) => {
    const currentWidth = card.offsetWidth; // READ -> memaksa browser hitung layout sekarang!
    card.style.width = `${currentWidth + 10}px`; // WRITE -> menandai layout kotor (dirty)
    card.style.left = "24px"; // WRITE layout property
  });
}

// GOOD: Batch semua fase READ dulu sebelum WRITE, dan gunakan `transform` (GPU Composite layer)
function animateCardsGood(cards: HTMLElement[]) {
  // Fase 1: Semua READ sekaligus (menghindari Forced Synchronous Layout)
  const rects = cards.map((card) => card.getBoundingClientRect());

  // Fase 2: Semua WRITE dalam satu frame rAF dengan properti composited (`transform`)
  requestAnimationFrame(() => {
    cards.forEach((card, index) => {
      const targetScale = (rects[index].width + 10) / Math.max(rects[index].width, 1);
      card.style.transform = `translateX(24px) scaleX(${targetScale.toFixed(3)})`; // Hanya Composite!
    });
  });
}
```

### Kasus 2: HTML Non-Semantik untuk Elemen Interaktif

```html
<!-- BAD: Tidak bisa diakses keyboard (Tab/Enter), diabaikan screen reader sebagai tombol, plus inline onclick -->
<div class="btn-primary" onclick="submitOrder()">Bayar Sekarang</div>

<!-- GOOD: Semantik bawaan, fokus keyboard otomatis, dan region status terpisah (bukan aria-live di button!) -->
<button type="button" id="pay-btn" class="btn-primary">
  Bayar Sekarang
</button>
<p id="pay-status" role="status" aria-live="polite" class="sr-only"></p>
<!-- Event diikat bersih dari JS/TS lewat element.addEventListener("click", submitOrder) -->
```

---

## 7. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Memilih Strategi Rendering Awal Aplikasi Web

| Kriteria Proyek | Rekomendasi Strategi | Alasan Teknis | Risiko & Konsekuensi |
| :--- | :--- | :--- | :--- |
| **Katalog Publik / Media / E-Commerce (SEO & Conversion Kritis)** | **SSR / SSG / ISR + Streaming** (Next.js App Router atau Angular SSR Hybrid) | Crawler langsung mendapat HTML utuh; *Largest Contentful Paint* (LCP) lebih rendah di perangkat mobile kelas menengah. | Membutuhkan server/edge runtime, perhatian ekstra pada *hydration mismatch* dan kebocoran state antar request di server. |
| **Portal Internal Enterprise / Dashboard ERP / Admin Back-Office** | **SPA (CSR)** dengan Code Splitting agresif | Aplikasi di balik login tidak membutuhkan SEO; distribusi cukup lewat static CDN + Nginx tanpa biaya komputasi server SSR. | *Time-to-Interactive* awal bergantung pada ukuran bundle JS; wajib disiplin melakukan lazy loading per fitur. |
| **Landing Page / Dokumentasi Statis** | **SSG / Prerendering** | Nol biaya server SSR saat runtime; TTFB sangat kecil karena disajikan langsung dari Edge CDN. | Konten dinamis per pengguna harus tetap diambil di sisi client (*hybrid*). |

---

## 8. Cek Pemahaman & Mini-Challenge

1. **Diagnosis Pipeline**: Seorang engineer menambahkan animasi *hover* pada 50 kartu produk dengan mengubah properti `height` dan `box-shadow`. Di perangkat mid-range Android, animasi terasa patah-patah. Tahap rendering apa saja yang terpicu ulang, dan properti CSS apa yang seharusnya dipakai sebagai gantinya?
2. **CORS Debugging**: Mengapa endpoint API bisa diakses lancar melalui Postman/Thunder Client, tetapi selalu gagal di browser saat React/Angular mengirim header `Authorization: Bearer ...`? Header response apa saja yang harus dikonfigurasi di server API?
3. **Mini-Challenge Praktis**: Rancang struktur penyimpanan klien untuk aplikasi fintech yang memiliki: (a) Refresh Token berumur 7 hari, (b) preferensi mata uang pengguna, dan (c) draft transfer 4 langkah yang tidak boleh terbawa jika pengguna membuka tab baru. Petakan masing-masing ke `HttpOnly Cookie`, `localStorage`, atau `sessionStorage` beserta alasannya.

---

[← Daftar Isi](../README.md) | [Bab Berikutnya: JavaScript Modern Mendalam →](./02-javascript-modern-mendalam.md)
