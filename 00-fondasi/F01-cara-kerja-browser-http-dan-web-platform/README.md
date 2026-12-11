# F01 · Cara kerja browser, HTTP & web platform

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** Terminal dasar ([SETUP.md](../../SETUP.md)) dan Node.js 26 LTS aktif

Setiap baris kode React, Next.js, ataupun Angular pada akhirnya dijalankan oleh **browser** dan berkomunikasi melalui **HTTP**. Tanpa memahami arsitektur proses browser, aturan cache dan [CORS](../../05-lampiran/glosarium.md#cors), perbedaan cookie dengan Web Storage, serta cara layar menggambar piksel ([Critical Rendering Path](../../05-lampiran/glosarium.md#crp)), seorang frontend engineer akan terus menebak-nebak ketika menghadapi halaman putih lambat, request preflight gagal `403`, atau sesi pengguna yang tiba-tiba bocor.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menjelaskan arsitektur multi-proses browser modern (Browser, Renderer, Network, dan GPU process) serta alasan [Site Isolation](../../05-lampiran/glosarium.md#site-isolation) mengisolasi tab antar-origin.
2. Membedakan cara kerja HTTP/1.1, [HTTP/2](../../05-lampiran/glosarium.md#http-2), dan [HTTP/3](../../05-lampiran/glosarium.md#http-3) (QUIC), status code utama, serta merancang strategi [`Cache-Control`](../../05-lampiran/glosarium.md#cache-control) dan [`ETag`](../../05-lampiran/glosarium.md#etag) (`304 Not Modified`).
3. Menjelaskan aturan [Same-Origin Policy](../../05-lampiran/glosarium.md#sop), mekanisme CORS allow-list + [preflight request](../../05-lampiran/glosarium.md#preflight-request) `OPTIONS` (`Vary: Origin`), serta memilih atribut cookie (`HttpOnly`, `Secure`, `SameSite`) dibanding `localStorage` dan `sessionStorage`.
4. Menelusuri tahapan Critical Rendering Path (DOM → CSSOM → [Render Tree](../../05-lampiran/glosarium.md#render-tree) → [Layout](../../05-lampiran/glosarium.md#layout-reflow) → Paint → [Composite](../../05-lampiran/glosarium.md#composite)) dan mengenali cara `<script defer>` maupun `type="module"` menjaga parsing tetap lancar.

## Konsep

### Masalah yang diselesaikan

Bayangkan seorang pengguna membuka aplikasi toko online `nusamarket.test` dari jaringan seluler yang tidak stabil. Saat halaman dimuat, browser harus mengunduh dokumen HTML awal, file CSS, dan bundle JavaScript, mengambil katalog produk dari API pada domain terpisah (`api.nusamarket.test`), menyimpan status login secara aman dari serangan pencurian script, lalu menggambar kartu produk secepat mungkin ke layar ponsel.

Dalam satu skenario tersebut, empat masalah mendasar langsung muncul bila web platform dipahami setengah-setengah:

1. Mengapa satu tab yang macet tidak ikut merobohkan seluruh browser, tetapi JavaScript yang menjalankan loop berat di satu tab tetap membuat tombol tab tersebut tidak bisa diklik?
2. Mengapa browser memblokir `fetch('https://api.nusamarket.test/orders')` dari JavaScript meski permintaan yang sama sukses lewat `curl`?
3. Mengapa setelah rilis aplikasi baru, sebagian pengguna masih memuat bundle lama sampai mereka menekan `Ctrl+Shift+R` (hard refresh) — atau sebaliknya, mengapa asset statis ratusan kilobyte terus diunduh ulang di setiap klik?
4. Mengapa menaruh tag `<script src="...">` di `<head>` tanpa atribut menunda kemunculan teks dan gambar pertama ke layar?

Untuk menjawab keempatnya dengan presisi, kita perlu membedah cara browser membagi tanggung jawab antar-proses, bagaimana HTTP mengirim data, bagaimana origin dijaga, dan bagaimana DOM diubah menjadi piksel.

### Arsitektur proses browser modern

Browser modern seperti Chromium, Firefox, dan Safari tidak menjalankan seluruh aplikasi web di dalam satu proses tunggal. Pekerjaan dipisahkan ke beberapa proses sistem operasi yang saling berkomunikasi lewat IPC (Inter-Process Communication):

```mermaid
flowchart TB
    B["Browser Process (UI tab, address bar, bookmark)"]
    N["Network Process (DNS, TLS, HTTP cache, Cookie jar)"]
    R1["Renderer Process A (https://nusamarket.test · V8 + Blink)"]
    R2["Renderer Process B (https://antrerapi.test · terisolasi)"]
    G["GPU Process (Rasterisasi layer & Composite ke layar)"]

    B --> N
    B --> R1
    B --> R2
    R1 --> G
    R2 --> G
```

- **Browser Process:** mengendalikan UI chrome browser itu sendiri — bilah alamat, tombol kembali, manajemen tab, serta izin akses mikrofon/kamera.
- **Network Process:** mengelola koneksi jaringan, TLS handshake, cache HTTP disk/memori, dan penyimpanan cookie (sehingga proses renderer yang terkompromi tidak bisa membaca cookie milik origin lain).
- **Renderer Process:** tempat situs web sesungguhnya hidup. Di dalamnya berjalan engine JavaScript (seperti V8 di Chrome/Edge) dan rendering engine HTML/CSS (seperti Blink). Berkat **Site Isolation**, situs dari origin berbeda (misalnya tab internet banking dan tab blog acak) dipisahkan ke proses OS yang terpisah sehingga serangan membaca memori lintas-tab seperti Spectre dapat dicegah.
- **GPU Process:** menggabungkan bitmap layer halaman menjadi gambar akhir di layar monitor pada kecepatan refresh 60Hz hingga 120Hz.

Di dalam satu Renderer Process, hampir semua pekerjaan DOM, tata letak CSS, dan eksekusi JavaScript berlangsung di satu thread utama yang disebut **main thread**. Jika sebuah fungsi JavaScript menyita main thread selama 500 milidetik, browser tidak bisa menggambar animasi maupun merespons klik sampai fungsi itu selesai — dampak inilah yang nanti diukur oleh metrik web [INP](../../05-lampiran/glosarium.md#inp).

### HTTP/1.1, HTTP/2, dan HTTP/3 (QUIC)

Aplikasi frontend mengirim request teks, JSON, gambar, dan font di atas protokol **HTTP**. Walaupun bentuk logis HTTP (method `GET`/`POST`, path `/api/catalog`, header, status code `200`/`304`/`404`, dan body) terasa sama dari kode JavaScript `fetch()`, cara protokol mentransportasikan byte berubah drastis di tiga generasi HTTP:

| Versi | Transport | Masalah yang diselesaikan & keterbatasan | Implikasi praktis di frontend |
|---|---|---|---|
| **HTTP/1.1** | TCP | Membuka koneksi TCP berulang dan hanya memproses 1 request aktif per koneksi secara antre (HTTP Head-of-Line Blocking). Browser mengakali ini dengan membuka maksimal ±6 koneksi paralel per host. | Developer zaman dulu menggabungkan seluruh ikon ke sprite dan memaksakan domain sharding; praktik ini justru kontraproduktif di HTTP/2+. |
| **HTTP/2** | TCP (satu koneksi per origin) | **Multiplexing:** banyak file CSS, JS, dan API mengalir paralel bergantian di atas satu koneksi TCP tunggal, lengkap dengan kompresi header (HPACK). Kelemahannya: jika 1 packet TCP hilang, seluruh stream di koneksi tersebut menunggu TCP mengirim ulang (TCP Head-of-Line Blocking). | Mengirim banyak modul ESM kecil sekaligus jauh lebih efisien daripada satu bundle monolitik 5 MB, karena code splitting antar-halaman dapat diunduh paralel. |
| **HTTP/3** | [QUIC](../../05-lampiran/glosarium.md#quic) di atas UDP | Menangani pengiriman andal per stream independen di atas UDP + TLS 1.3 terintegrasi. Hilangnya 1 packet di satu stream tidak menghentikan stream gambar atau JSON lainnya, serta koneksi tahan perpindahan Wi-Fi ke 4G/5G (connection migration). | Latensi awal ([TTFB](../../05-lampiran/glosarium.md#ttfb)) pada jaringan seluler tidak stabil jauh lebih rendah. |

Di level aplikasi, frontend wajib membaca **status code** HTTP dengan tepat (misalnya `200 OK`, `201 Created`, `204 No Content`, `304 Not Modified`, `400`/`422` kesalahan input, `401 Unauthorized` belum login, `403 Forbidden` tidak berhak, `404 Not Found`, `409 Conflict`, serta `5xx` kegagalan server), karena API browser `fetch()` menganggap status `4xx` dan `5xx` tetap sebagai Promise yang ter-resolve (bukan rejected).

### Caching HTTP: `Cache-Control`, `ETag`, dan `304 Not Modified`

Cache HTTP adalah pedang bermata dua di aplikasi frontend modern. Jika halaman HTML utama (`index.html`) di-cache terlalu lama di browser, aplikasi pengguna yang baru saja dirilis akan tetap meminta file `app.oldhash.js` yang mungkin sudah dihapus dari server setelah deployment. Sebaliknya, jika bundle JS dan CSS ber-hash unik tidak di-cache, setiap navigasi memaksa browser mengunduh ulang ratusan kilobyte kode yang identik.

Solusi standar produksi membagi asset ke dalam tiga profil header [`Cache-Control`](../../05-lampiran/glosarium.md#cache-control):

1. **Dokumen HTML entrypoint (`no-cache, must-revalidate` + `ETag`):** kata kunci `no-cache` **tidak** berarti dilarang menyimpan di cache, melainkan "simpanlah di cache, tetapi tanyakan dulu ke server sebelum memakainya". Browser mengirim `If-None-Match: "<hash>"`. Jika isi HTML belum berubah, server cukup menjawab `304 Not Modified` tanpa mengirim body HTML ulang (hemat bandwidth sekaligus selalu akurat!).
2. **Asset statis ber-content-hash (`public, max-age=31536000, immutable`):** bundler seperti Vite memberi nama file berdasarkan hash isinya (`app.a1b2c3.js`). Selama isi file berubah, nama file ikut berubah. Karena itu file lama boleh disimpan browser dan CDN hingga satu tahun penuh tanpa perlu revalidasi.
3. **Data akun sensitif (`private, no-store`):** saldo rekening, profil pengguna, atau respons autentikasi tidak boleh disimpan oleh CDN maupun cache disk browser (`no-store`).

Perhatikan implementasi profil caching tersebut pada `kode/src/cache-etag.mjs`:

```javascript
// File: src/cache-etag.mjs
import { createHash } from 'node:crypto';

export const CACHE_PRESETS = Object.freeze({
  revalidateHtml: 'no-cache, must-revalidate',
  immutableAsset: 'public, max-age=31536000, immutable',
  noStorePrivate: 'private, no-store',
});

/**
 * Menghasilkan strong ETag deterministik berbasis SHA-256 isi payload.
 */
export function computeStrongEtag(payload) {
  const hash = createHash('sha256').update(payload).digest('hex').slice(0, 16);
  return `"${hash}"`;
}
```

Ketika client mengirim header `If-None-Match`, server cukup membandingkan ETag terkini dengan daftar kandidat di header tersebut, lalu merespons `304 Not Modified` tanpa body bila cocok.

### Same-Origin Policy (SOP), CORS, Cookies vs Web Storage

Mengapa browser melarang kode JavaScript sembarangan membaca respons API di domain berbeda? Bayangkan Anda sedang login di internet banking `bank.example` (cookie sesi tersimpan di browser), lalu membuka tab kedua ke situs blog mencurigakan `evil.test`. Tanpa proteksi, script di `evil.test` bisa mengirim `fetch('https://bank.example/api/profile')` — browser akan otomatis melampirkan cookie `bank.example`, dan script jahat tersebut membaca saldo Anda!

Pertahanan dasar browser untuk mencegah skenario ini disebut **[Same-Origin Policy (SOP)](../../05-lampiran/glosarium.md#sop)**. Dua URL dianggap berasal dari **origin** yang sama hanya jika ketiga komponennya identik persis: **scheme** (`https`) + **host** (`nusamarket.test`) + **port efektif** (`443`). `http://127.0.0.1:3101` dan `http://127.0.0.1:3102` memiliki port berbeda sehingga keduanya **cross-origin**.

Ketika aplikasi frontend resmi di `http://127.0.0.1:3101` memang sah memanggil API di `http://127.0.0.1:3102`, server API harus menyatakan izin secara eksplisit melalui header **[CORS (Cross-Origin Resource Sharing)](../../05-lampiran/glosarium.md#cors)**:

```mermaid
sequenceDiagram
    participant JS as Browser (http://127.0.0.1:3101)
    participant API as API Server (http://127.0.0.1:3102)
    JS->>API: OPTIONS /api/orders (Origin, Access-Control-Request-Method: POST, Headers)
    API-->>JS: 204 No Content (Allow-Origin: http://127.0.0.1:3101, Vary: Origin)
    JS->>API: POST /api/orders (Origin, Content-Type, X-Idempotency-Key)
    API-->>JS: 201 Created (Allow-Origin, Allow-Credentials, Vary: Origin)
```

Pada request non-sederhana — misalnya `POST` dengan header `Content-Type: application/json` atau header kustom seperti `X-Idempotency-Key` — browser tidak langsung mengirim `POST`, melainkan mengirim **[preflight request](../../05-lampiran/glosarium.md#preflight-request)** memakai method `OPTIONS` terlebih dahulu. Barulah setelah server mengizinkan method dan header tersebut di respons `204`, request `POST` yang sebenarnya dikirim.

Di sisi penyimpanan data client pada suatu origin, terdapat tiga mekanisme utama dengan karakteristik keamanan berbeda:

| Penyimpanan | Kapasitas & Sifat | Bisa dibaca JS (`document.cookie` / `localStorage`)? | Kapan dipakai |
|---|---|---|---|
| **Cookie (`HttpOnly; Secure; SameSite=Lax`)** | ±4 KB per cookie, dikirim otomatis di setiap request HTTP yang cocok | **Tidak** (jika bertanda `HttpOnly`) | **Menyimpan token sesi autentikasi** agar kebal pencurian via serangan [XSS](../../05-lampiran/glosarium.md#xss). |
| **`localStorage`** | ±5–10 MB per origin, sinkron, persisten meski browser ditutup | **Ya**, seluruh script di halaman bisa membacanya | Preferensi UI non-sensitif (tema dark/light, bahasa). **Jangan** menyimpan refresh token atau data rahasia. |
| **`sessionStorage`** | ±5–10 MB, terisolasi per tab dan hilang saat tab ditutup | **Ya** | Draf form sementara per tab agar tidak hilang saat refresh halaman. |

Untuk data terstruktur berkapasitas besar atau antrean operasi offline (seperti saat sinyal putus di aplikasi kasir), browser menyediakan [IndexedDB](../../05-lampiran/glosarium.md#indexeddb) yang asinkron dan tidak memblokir main thread.

### Critical Rendering Path (CRP): Dari HTML Menjadi Piksel

Saat HTML tiba di Renderer Process, browser tidak langsung menampilkan halaman utuh sekaligus. Ia melewati rangkaian langkah yang disebut **[Critical Rendering Path](../../05-lampiran/glosarium.md#crp)**:

```mermaid
flowchart LR
    H["HTML Bytes"] --> D["DOM Tree"]
    C["CSS Bytes"] --> O["CSSOM Tree"]
    D --> R["Render Tree"]
    O --> R
    R --> L["Layout / Reflow"]
    L --> P["Paint"]
    P --> G["Composite (GPU)"]
```

1. **DOM Construction:** browser mem-parse token HTML menjadi pohon node dokumen (**DOM**). Jika bertemu tag `<script src="...">` sinkron tanpa atribut `defer`/`async`, HTML parser **terpaksa berhenti total** menunggu file JS selesai diunduh dan dijalankan. Tag `<script type="module">` maupun `<script defer>` menyelesaikan masalah ini karena diunduh paralel di latar belakang dan baru dijalankan setelah HTML selesai di-parse.
2. **CSSOM Construction:** CSS bersifat render-blocking — browser menunggu file CSS eksternal di `<head>` selesai di-parse menjadi pohon aturan gaya (**CSSOM**) sebelum dapat menggambar layar, supaya pengguna tidak melihat kilatan halaman berantakan tanpa gaya (Flash of Unstyled Content).
3. **Render Tree:** DOM dan CSSOM digabungkan menjadi [render tree](../../05-lampiran/glosarium.md#render-tree), hanya berisi elemen yang benar-benar terlihat secara visual (elemen dengan `display: none` dibuang, sedangkan `visibility: hidden` tetap masuk karena masih memakan ruang).
4. **Layout (Reflow):** menghitung koordinat posisi `x, y` serta lebar/tinggi presisi setiap kotak elemen berdasarkan ukuran viewport. Perubahan lebar, tinggi, margin, atau membaca properti geometri seperti `offsetHeight` tepat setelah memodifikasi style memicu ulang tahap mahal ini (layout thrashing).
5. **Paint:** mengisi piksel warna teks, background, border, dan bayangan di dalam layer bitmap.
6. **[Composite](../../05-lampiran/glosarium.md#composite):** GPU menggabungkan seluruh layer menjadi frame visual. Properti CSS seperti `transform` dan `opacity` umumnya dapat dianimasikan langsung di tahap GPU Composite tanpa memicu Layout maupun Paint ulang.

## Praktik

Kita akan menjalankan dua server Node.js 26 lokal pada origin berbeda (`127.0.0.1:3101` untuk halaman HTML dan `127.0.0.1:3102` untuk API) untuk mengamati langsung ETag `304`, preflight `OPTIONS`, cookie `HttpOnly`, dan animasi compositor di browser.

### Langkah 1 · Cek implementasi pembentuk cookie & kebijakan CORS

Masuk ke folder `kode/` modul F01 lalu amati kode `src/cookie-builder.mjs` dan `src/cors-policy.mjs`:

```javascript
// File: src/cookie-builder.mjs
const VALID_SAMESITE = new Set(['Strict', 'Lax', 'None']);

/**
 * Membangun nilai header Set-Cookie dengan pengamanan standar browser modern.
 */
export function buildSetCookie({
  name,
  value,
  httpOnly = true,
  secure = true,
  sameSite = 'Lax',
  path = '/',
  maxAgeSeconds,
}) {
  if (!name || !/^[A-Za-z0-9_.-]+$/.test(name)) {
    throw new Error('Nama cookie tidak valid.');
  }
  if (!VALID_SAMESITE.has(sameSite)) {
    throw new Error(`Nilai SameSite tidak dikenal: ${sameSite}`);
  }
  if (sameSite === 'None' && !secure) {
    throw new Error('Cookie dengan SameSite=None wajib memakai atribut Secure.');
  }

  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `SameSite=${sameSite}`];
  if (typeof maxAgeSeconds === 'number' && Number.isFinite(maxAgeSeconds)) {
    parts.push(`Max-Age=${Math.trunc(maxAgeSeconds)}`);
  }
  if (httpOnly) {
    parts.push('HttpOnly');
  }
  if (secure) {
    parts.push('Secure');
  }

  return parts.join('; ');
}
```

### Langkah 2 · Jalankan lab server lintas origin di localhost

Dari folder `00-fondasi/F01-cara-kerja-browser-http-dan-web-platform/kode/`:

```powershell
Set-Location .\00-fondasi\F01-cara-kerja-browser-http-dan-web-platform\kode
npm start
```

Keluaran terminal:

```text
App server berjalan di http://127.0.0.1:3101
API server berjalan di http://127.0.0.1:3102
```

Buka `http://127.0.0.1:3101` di browser, tekan `F12` untuk membuka **DevTools → Network**, lalu klik tombol-tombol uji:

1. Klik **1. Fetch Katalog** pertama kali → status `200`, terima header `ETag`. Klik kedua kali → status berubah menjadi `304` (tanpa body!).
2. Klik **2. POST Order** → di tab Network terlihat sepasang request: `OPTIONS /api/orders` (`204`) diikuti `POST /api/orders` (`201`).
3. Klik **3. Login Cookie** → server mengirim header `Set-Cookie: ...; HttpOnly`, namun hasil pembacaan `document.cookie` tetap kosong karena JavaScript browser tidak diizinkan membacanya.

Hentikan server dengan `Ctrl+C` setelah selesai.

### Langkah 3 · Jalankan seluruh automated test dan skrip verifikasi

Masih di dalam folder `kode/`:

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F01).
```

## Konvensi & best practice production

- **Pisahkan profil `Cache-Control` berdasarkan jenis berkas:** dokumen HTML entrypoint (`index.html`) selalu memakai `no-cache, must-revalidate` + `ETag`, sedangkan bundle ber-hash memakai `public, max-age=31536000, immutable`, dan endpoint autentikasi/data privat memakai `private, no-store`.
- **Pakai allow-list origin eksplisit untuk CORS + `Vary: Origin`:** jangan pernah mengembalikan origin mentah secara membuta (reflecting arbitrary Origin) atau menggabungkan `*` dengan kredensial (`Access-Control-Allow-Credentials: true`).
- **Lindungi cookie sesi dengan flag ketat:** `HttpOnly` wajib menyala, `Secure` wajib menyala di lingkungan HTTPS production, dan pilih `SameSite=Lax` (atau `Strict` untuk portal internal berisiko tinggi) untuk menekan serangan [CSRF](../../05-lampiran/glosarium.md#csrf).
- **Hindari script sinkron pemblokir di `<head>`:** selalu gunakan `<script type="module">` (bawaan Vite) atau `defer` untuk script pihak ketiga non-kritis agar HTML dapat di-parse tanpa jeda.

> [!IMPORTANT]
> **Di production:** setiap server CORS yang mengembalikan `Access-Control-Allow-Origin` dinamis berdasarkan daftar `allowedOrigins` **wajib** menambahkan header [`Vary: Origin`](../../05-lampiran/glosarium.md#vary-header). Tanpanya, CDN atau reverse proxy dapat menyimpan respons CORS untuk domain sah `app.nusamarket.test` lalu secara keliru memberikannya kepada origin lain yang tidak terdaftar.

## Kesalahan umum (anti-pattern)

### 1. Memantulkan origin mentah atau memakai wildcard bersama kredensial

```javascript
// File: src/cors-policy.mjs (salah)
// Pseudo-code, tidak untuk dijalankan
res.setHeader('Access-Control-Allow-Origin', '*');
res.setHeader('Access-Control-Allow-Credentials', 'true'); // Diblokir browser!
// Atau memantulkan req.headers.origin tanpa validasi allow-list (membuka akses ke situs apa saja!)
```

Akibatnya: browser menolak setiap request ber-kredensial terhadap wildcard `*`, sementara memantulkan `req.headers.origin` tanpa pemeriksaan allow-list memungkinkan situs berbahaya mana pun melakukan request atas nama pengguna yang sedang login.

```javascript
// File: src/cors-policy.mjs (benar)
export function evaluateCors({
  origin,
  allowList,
  allowCredentials = false,
}) {
  if (allowCredentials && allowList.includes('*')) {
    throw new Error(
      'Konfigurasi CORS tidak valid: Access-Control-Allow-Origin "*" tidak boleh digabung dengan credentials: true.',
    );
  }

  const baseHeaders = {
    Vary: 'Origin',
  };

  if (!origin) {
    return { allowed: true, headers: baseHeaders };
  }

  if (allowList.includes('*') && !allowCredentials) {
    return {
      allowed: true,
      headers: {
        ...baseHeaders,
        'Access-Control-Allow-Origin': '*',
      },
    };
  }

  if (!allowList.includes(origin)) {
    return { allowed: false, headers: baseHeaders };
  }

  const headers = {
    ...baseHeaders,
    'Access-Control-Allow-Origin': origin,
  };

  if (allowCredentials) {
    headers['Access-Control-Allow-Credentials'] = 'true';
  }

  return { allowed: true, headers };
}
```

> [!WARNING]
> **Jebakan:** banyak developer mengira "CORS error" adalah bug browser yang harus dimatikan dengan extension browser penonaktif keamanan atau proxy sembarangan. CORS adalah mekanisme pertahanan aktif di sisi browser pengguna; perbaikan yang benar selalu dilakukan pada daftar origin resmi di server API atau BFF.

### 2. Menyimpan token autentikasi sensitif di `localStorage`

```javascript
// File: src/session-client.mjs (salah)
// Pseudo-code, tidak untuk dijalankan
// Jika ada celah XSS dari library pihak ketiga atau HTML yang tidak tersanitasi:
localStorage.setItem('access_token', response.jwtToken);
```

Akibatnya: sekali saja halaman terkena injeksi script [XSS](../../05-lampiran/glosarium.md#xss) (misalnya dari widget pihak ketiga yang terkompromi), script tersebut langsung membaca `localStorage.getItem('access_token')` dan mengirimnya keluar ke server penyerang.

```javascript
// File: src/cookie-builder.mjs (benar)
export function buildSetCookie({
  name,
  value,
  httpOnly = true,
  secure = true,
  sameSite = 'Lax',
  path = '/',
  maxAgeSeconds,
}) {
  if (!name || !/^[A-Za-z0-9_.-]+$/.test(name)) {
    throw new Error('Nama cookie tidak valid.');
  }
  if (!VALID_SAMESITE.has(sameSite)) {
    throw new Error(`Nilai SameSite tidak dikenal: ${sameSite}`);
  }
  if (sameSite === 'None' && !secure) {
    throw new Error('Cookie dengan SameSite=None wajib memakai atribut Secure.');
  }

  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `SameSite=${sameSite}`];
  if (typeof maxAgeSeconds === 'number' && Number.isFinite(maxAgeSeconds)) {
    parts.push(`Max-Age=${Math.trunc(maxAgeSeconds)}`);
  }
  if (httpOnly) {
    parts.push('HttpOnly');
  }
  if (secure) {
    parts.push('Secure');
  }

  return parts.join('; ');
}
```

### 3. Mengabaikan `Vary` & meletakkan `<script>` sinkron sebelum konten utama

```html
<!-- File: public/index.html (salah) -->
<!-- Pseudo-code, tidak untuk dijalankan -->
<head>
  <link rel="stylesheet" href="/app.css" />
  <script src="/heavy-vendor.js"></script> <!-- Parser berhenti total menunggu unduh + eksekusi! -->
</head>
```

Akibatnya: pengguna menatap layar putih lebih lama ([LCP](../../05-lampiran/glosarium.md#lcp) membengkak) karena parser HTML tertahan sebelum menyentuh `<body>`. Gunakan `type="module"` atau atribut `defer` agar pengunduhan berjalan paralel dan eksekusi terjadi secara berurutan setelah DOM selesai dibangun.

## Di dunia nyata

- **E-commerce & media (NusaMarket):** kombinasi HTML ber-cache cepat (`CDN s-maxage` / revalidasi `ETag`) dan asset JS/CSS `immutable` menjadi penentu utama kecepatan LCP halaman katalog di jaringan seluler 4G Indonesia yang bervariasi.
- **SaaS multi-tenant & perbankan (AntreRapi / FinCore):** aplikasi frontend dan backend sering ditempatkan di subdomain terpisah (`console.antrerapi.test` dan `api.antrerapi.test`), atau di belakang reverse proxy / BFF agar berada pada origin yang sama sehingga terhindar dari biaya round-trip preflight `OPTIONS` berulang pada setiap mutasi data.
- **Optimasi deployment zero-downtime:** ketika CI mengunggah versi frontend baru, menjaga beberapa versi chunk lama selama jeda transisi serta menyetel `no-cache` pada `index.html` mencegah error memuat chunk setelah pergantian rilis.

## Latihan

Kerjakan di folder latihan Anda sendiri, lalu bandingkan dengan solusi di `./solusi/latihan-N/`.

1. **[Dasar] Pemeriksa Same-Origin (`solusi/latihan-1`)**: tulis fungsi `isSameOrigin(urlA, urlB)` memakai `new URL()` yang menormalisasi port default (`:80` untuk HTTP dan `:443` untuk HTTPS) serta menolak skema non-HTTP/HTTPS dan URL tidak valid.
   - *Kriteria selesai:* test unit di `solusi/latihan-1` membuktikan `https://nusamarket.test` dan `https://nusamarket.test:443` dianggap same-origin, sedangkan perbedaan scheme, subdomain, atau port bernilai `false`.
2. **[Menengah] Penentu Header `Cache-Control` & `ETag` (`solusi/latihan-2`)**: tulis fungsi `buildCachedResponse({ kind, body, requestHeaders })` untuk tiga profil (`html`, `asset`, `private`).
   - *Kriteria selesai:* `html` mengembalikan `304 Not Modified` tanpa body bila `If-None-Match` cocok; `asset` memakai `public, max-age=31536000, immutable`; `private` mengembalikan `private, no-store` dan mengabaikan `If-None-Match: *`.
3. **[Menengah] Evaluator CORS Allow-List & Preflight (`solusi/latihan-3`)**: buat fungsi `resolveCorsResponse` yang menangani `OPTIONS` preflight dan request normal, mengembalikan `403` untuk origin asing sambil tetap mengirim `Vary: Origin`.
   - *Kriteria selesai:* melempar error bila `allowList` mengandung `'*'` bersamaan dengan `allowCredentials: true`, dan seluruh test di `solusi/latihan-3` lulus.
4. **[Tantangan] Auditor Critical Rendering Path (`solusi/latihan-4`)**: tulis fungsi `auditCriticalRenderingPath(html)` yang memindai bagian `<head>` untuk melaporkan dua temuan: script eksternal tanpa `defer`/`async`/`type="module"` dan inline script setelah stylesheet.
   - *Kriteria selesai:* test di `solusi/latihan-4` menangkap kedua temuan pada HTML bermasalah dan meloloskan HTML modern dengan `type="module"` serta `defer`.

## Ringkasan

- Browser memisahkan Browser Process, Network Process, GPU Process, dan Renderer Process yang terisolasi per origin (**Site Isolation**); kode DOM dan JavaScript berjalan di satu main thread pada Renderer.
- HTTP/2 menghilangkan antrean HTTP/1.1 lewat multiplexing di atas satu koneksi TCP, sementara HTTP/3 memakai QUIC (UDP) untuk menghilangkan hambatan packet loss lintas stream.
- Gunakan `Cache-Control: no-cache, must-revalidate` + `ETag` untuk HTML entrypoint, `immutable` 1 tahun untuk asset ber-content-hash, dan `private, no-store` untuk data sensitif.
- Origin ditentukan oleh kombinasi scheme + host + port efektif; konfigurasi CORS aman wajib memakai allow-list eksplisit, `Vary: Origin`, dan tidak pernah menggabungkan `*` dengan kredensial.
- Sesi autentikasi aman disimpan pada cookie bertanda `HttpOnly` (+ `Secure` dan `SameSite`), bukan di `localStorage`.
- Critical Rendering Path mengalir dari DOM + CSSOM → Render Tree → Layout → Paint → Composite; gunakan `<script type="module">` atau `defer` serta animasikan properti `transform`/`opacity` agar mulus di GPU.

## Referensi resmi

- [MDN · Inside look at modern web browser & Critical Rendering Path](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Critical_rendering_path)
- [MDN · HTTP Caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching)
- [MDN · Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)
- [MDN · Using HTTP cookies (`HttpOnly`, `Secure`, `SameSite`)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)
- [WHATWG Fetch Standard · CORS Protocol](https://fetch.spec.whatwg.org/#http-cors-protocol)

---

[Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F02 · HTML semantik & aksesibilitas dasar](../F02-html-semantik-dan-aksesibilitas-dasar/README.md) →
