# Modul 13 · Autentikasi & Manajemen Sesi Browser

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam  
> **Prasyarat:** Memahami Data Access Layer (`server-only`), `proxy.ts`, dan Route Handlers pada Bagian I–II.

Modul ini membedah cara merancang autentikasi dan manajemen sesi browser yang tahan terhadap serangan XSS, CSRF, replay callback, dan pencurian refresh token pada arsitektur Next.js 16 App Router. Anda akan membangun pola [BFF](../../../05-lampiran/glosarium.md#bff) berbasis Route Handlers, cookie bertanda tangan HMAC-SHA256 dengan `resolveSessionSecret()` yang gagal tertutup (fail-closed), rotasi refresh token single-use, serta pertahanan berlapis antara redirect optimistik di [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) dan verifikasi ulang wajib di [Data Access Layer (DAL)](../../../05-lampiran/glosarium.md#data-access-layer).

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan mengapa pola [BFF](../../../05-lampiran/glosarium.md#bff) + [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie) jauh lebih aman dibanding menyimpan access token atau refresh token di [Web Storage](../../../05-lampiran/glosarium.md#web-storage) (`localStorage` atau `sessionStorage`).
2. Menerapkan alur [OAuth 2.0](../../../05-lampiran/glosarium.md#oauth-2) Authorization Code dengan [PKCE](../../../05-lampiran/glosarium.md#pkce) (`S256`) dan pengikatan parameter `state` pada cookie `nusamarket_oauth_state` dengan konsumsi transaksi atomik untuk menolak replay.
3. Mengonfigurasi penandatanganan session cookie HMAC-SHA256, perbandingan constant-time (`timingSafeEqual`), dan kebijakan fail-closed pada `resolveSessionSecret()` di luar environment `development`/`test`.
4. Mengimplementasikan endpoint refresh token dengan validasi [CSRF](../../../05-lampiran/glosarium.md#csrf) origin penuh (`parsed.origin`), rotasi single-use, dan deteksi pemakaian ulang (reuse detection) yang mencabut seluruh keluarga sesi terkait.
5. Membedakan peran optimistic redirect di `src/proxy.ts` dari verifikasi ulang kriptografis wajib di DAL (`server-only`), [Server Component](../../../05-lampiran/glosarium.md#server-component), dan [Server Actions](../../../05-lampiran/glosarium.md#server-actions).
6. Menguji seluruh kontrak keamanan autentikasi dengan Vitest serta menyusun rencana migrasi dari pola legacy Pages Router (`getInitialProps`, `middleware.ts`, CSP statis, `_error.tsx`).

## Konsep

### Masalah yang diselesaikan

Autentikasi di browser bukan sekadar membandingkan email dan password lalu menempelkan penanda "sudah login" ke state client. Di aplikasi web modern seperti NusaMarket (`*.nusamarket.test`), permukaan serangan membentang dari skrip analitik atau komentar artikel yang disusupi [XSS](../../../05-lampiran/glosarium.md#xss), request lintas situs yang memicu [CSRF](../../../05-lampiran/glosarium.md#csrf), penyadapan authorization code saat pengguna diarahkan kembali dari Identity Provider (IdP), hingga replay callback dan pencurian refresh token jangka panjang.

Pada aplikasi React SPA klasik, pengembang sering menyimpan JWT access token di `localStorage` lalu mengirimnya lewat header `Authorization: Bearer ...` dari browser. Pendekatan ini terasa sederhana ketika diuji secara lokal, tetapi runtuh seketika begitu satu kerentanan XSS berhasil dieksekusi di origin yang sama. Satu baris JavaScript berbahaya cukup memanggil `localStorage.getItem('token')`, mengirim salinan token ke server penyerang, lalu mengambil alih akun pelanggan tanpa meninggalkan jejak pada log login. Selain itu, menyimpan token di browser juga memaksa aplikasi men-download logika auth lebih banyak ke client dan membuka celah perbedaan state antara hasil render server (SSR) dan hasil hydration di browser.

Di arsitektur [App Router](../../../05-lampiran/glosarium.md#app-router) Next.js 16, masalah tersebut harus dipecahkan langsung pada batas server dan jaringan. Kita perlu memisahkan tiga hal yang sering dicampuradukkan: pertama, bagaimana browser membuktikan kepemilikan sesi tanpa pernah membaca token mentah; kedua, bagaimana server menukar dan merotasi kredensial OAuth/OIDC secara atomik; dan ketiga, bagaimana setiap halaman maupun aksi sensitif tetap menolak request palsu meskipun request tersebut lolos dari gerbang terluar. Modul ini menyatukan ketiga pilar tersebut dalam satu alur yang dapat diuji secara deterministik.

### Pola BFF + HttpOnly cookie dibanding token di browser

Pola [BFF](../../../05-lampiran/glosarium.md#bff) (Backend-for-Frontend) memposisikan lapisan server Next.js—yakni [Route Handler](../../../05-lampiran/glosarium.md#route-handler) di `/api/auth/*` dan modul DAL bertanda `server-only`—sebagai satu-satunya klien rahasia (confidential client) yang berinteraksi dengan IdP seperti Keycloak atau penyedia OIDC setara. Browser tidak pernah memegang access token OAuth, refresh token mentah dari IdP, maupun secret penandatangan. Sebagai gantinya, browser hanya menerima cookie bertanda tangan atau terenkripsi dengan atribut keamanan ketat: `HttpOnly`, `Secure`, [`SameSite=Lax`](../../../05-lampiran/glosarium.md#samesite-cookie), `Path=/`, dan `Max-Age` eksplisit.

Mental model paling membantu adalah memperlakukan cookie browser sebagai tiket loker yang disegel secara kriptografis. JavaScript di browser (`document.cookie`) tidak dapat melihat isi tiket karena flag `HttpOnly` menyembunyikannya dari runtime skrip. Penyerang yang menyuntikkan XSS tetap tidak bisa mengekstrak cookie sesi ataupun refresh token untuk dipakai dari mesin lain. Sementara itu, atribut `Secure` memaksa browser mengirim cookie hanya melalui koneksi terenkripsi HTTPS sehingga sesi tidak bocor pada jaringan Wi-Fi publik yang rentan penyadapan.

Atribut `SameSite=Lax` melengkapi pertahanan dengan menahan pengiriman cookie pada mayoritas request lintas situs seperti pengiriman `<form method="POST">` dari domain penyerang, sembari tetap mengizinkan navigasi tingkat atas `GET` dari tautan eksternal atau redirect kembali dari IdP. Kombinasi ini berbeda tajam dari `SameSite=None`, yang membuka pintu lebar bagi serangan CSRF kecuali dipadukan mekanisme verifikasi tambahan, maupun `SameSite=Strict`, yang terkadang mengganggu pengalaman login saat pengguna kembali dari situs IdP atau mengklik tautan pesanan dari email.

| Kriteria keamanan & arsitektur | Token di `localStorage` | BFF + `HttpOnly` signed cookie |
|---|---|---|
| Eksposur ke XSS (`document.cookie` / storage) | Sangat tinggi; token mentah dapat langsung dicuri | Tidak dapat dibaca JavaScript browser |
| Pengiriman otomatis ke server SSR Next.js | Tidak otomatis; memicu flicker & hydration gap | Otomatis pada request HTTP pertama untuk RSC |
| Risiko CSRF bawaan | Rendah (memerlukan header `Authorization`) | Perlu mitigasi `SameSite=Lax` + validasi `Origin` |
| Penyimpanan rahasia OIDC / `client_secret` | Tidak mungkin di browser publik | Aman di server runtime (environment variable) |
| Kontrol pencabutan sesi (revocation) | Sulit bila JWT stateless tanpa store | Dapat dikontrol lewat rotasi refresh token di server |

Perlu dicatat bahwa `HttpOnly` bukan jimat anti-XSS absolut. Jika skrip penyerang berhasil berjalan di origin `https://nusamarket.test`, skrip tersebut tetap dapat mengirim `fetch()` atas nama pengguna (memanfaatkan browser yang otomatis melampirkan cookie). Namun, dampaknya dibatasi selama tab terinfeksi aktif—penyerang tidak bisa mencuri refresh token jangka panjang untuk membajak sesi permanen di luar browser korban. Karena itulah modul ini dikombinasikan dengan hardening XSS dan CSP nonce dinamis di Modul 14.

### OAuth 2.0 Authorization Code + PKCE S256 dan state binding

Pada alur [OAuth 2.0](../../../05-lampiran/glosarium.md#oauth-2) modern, penggunaan Implicit Flow sudah dilarang oleh spesifikasi keamanan mutakhir karena menaruh access token di fragment URL. Standar yang diwajibkan adalah Authorization Code Flow yang diperkuat dua mekanisme kriptografis: [PKCE](../../../05-lampiran/glosarium.md#pkce) (`S256`) dan pengikatan parameter `state`.

Mengapa keduanya dibutuhkan secara bersamaan? Masing-masing menutup kelas serangan yang berbeda:

1. **PKCE (`S256`)** mencegah authorization code interception. Saat login dimulai, server BFF membangkitkan `code_verifier` acak berentropi tinggi (32 byte random yang di-encode ke `base64url`). Dari nilai itu, server menghitung `code_challenge = BASE64URL(SHA256(code_verifier))`. Hanya `code_challenge` dan metode `S256` yang dikirim ke URL otorisasi IdP. Ketika pengguna kembali ke `/api/auth/callback` membawa `code`, server BFF menukarkan `code` beserta `code_verifier` asli. Jika pihak ketiga berhasil mencuri `code` di tengah perjalanan, kode itu tetap tidak berguna karena mereka tidak memiliki `code_verifier` yang tersimpan di transaksi server.
2. **Parameter `state` dan cookie `nusamarket_oauth_state`** mencegah serangan Login CSRF (session fixation lintas situs). Tanpa `state` yang terikat ke browser pemulai transaksi, penyerang dapat memulai login dengan akun miliknya sendiri, menghentikan alur tepat di callback URL, lalu mengelabui korban agar membuka link `https://nusamarket.test/api/auth/callback?code=milik-penyerang`. Browser korban akan memproses kode tersebut dan secara diam-diam masuk ke akun penyerang; semua transaksi atau alamat yang dimasukkan korban justru masuk ke akun penyerang.

Dengan mewajibkan `state` di query string sama persis dengan nilai di cookie `nusamarket_oauth_state` (dibandingkan lewat `safeEqualStrings` yang memakai `timingSafeEqual`), server menjamin callback berasal dari sesi browser yang memang memulai transaksi login tersebut. Lebih jauh lagi, transaksi OAuth wajib dikonsumsi secara **atomik** dan bersifat **sekali pakai**. Begitu `consumeOAuthTransaction(state)` membaca record transaksi dari store, record tersebut langsung dihapus sebelum pemeriksaan masa berlaku (`exp <= nowMs`) maupun pertukaran kode dilakukan. Akibatnya, upaya mengirim ulang callback dengan `code` dan `state` yang sama (replay attack) langsung ditolak dengan status `400`.

```mermaid
sequenceDiagram
    participant B as Browser
    participant P as src/proxy.ts
    participant C as "Route Handler (/api/auth/callback)"
    participant R as "Route Handler (/api/auth/refresh)"
    participant S as "Session Store (simulasi)"
    participant D as "DAL (server-only)"

    B->>P: GET /account (tanpa cookie)
    P-->>B: 307 Redirect ke /login?next=/account
    B->>C: GET /api/auth/callback?code=...&state=... (Cookie: nusamarket_oauth_state)
    C->>C: Validasi code, state, dan cookie state (timingSafeEqual)
    C->>S: consumeOAuthTransaction(state) secara atomik
    C->>S: exchangeAuthorizationCode(PKCE S256 & redirectUri)
    C-->>B: Set-Cookie nusamarket_session & nusamarket_refresh (HttpOnly; Secure; SameSite=Lax)
    B->>D: Render /account atau panggil Server Action
    D->>D: requireSession() verifikasi HMAC & exp ulang
    B->>R: POST /api/auth/refresh (Origin & Cookie nusamarket_refresh)
    R->>R: Validasi parsed.origin penuh (tolak 403 bila tidak cocok)
    R->>S: rotateRefreshToken() single-use + deteksi reuse
    R-->>B: Set-Cookie sesi & refresh token baru (atau 401 + cabut keluarga)
```

Diagram di atas memperlihatkan seluruh daur hidup kredensial dari titik masuk anonim hingga pembaruan sesi diam-diam. Perhatikan bahwa pada `GET /api/auth/callback`, setiap jalur keluar—baik sukses maupun gagal—selalu menyertakan `Set-Cookie` untuk menghapus `nusamarket_oauth_state` (`Max-Age=0`) agar cookie sementara tidak menumpuk atau disalahgunakan di request berikutnya.

### Cookie bertanda tangan HMAC-SHA256 dan resolveSessionSecret() fail-closed

Sesi yang dikirim melalui cookie `nusamarket_session` pada implementasi referensi modul ini menggunakan struktur `<payload_base64url>.<signature_base64url>`. Payload berisi klaim minimal (`userId`, `role`, dan `exp` dalam milidetik epoch) yang ditandatangani menggunakan algoritma HMAC-SHA256 (`createHmac('sha256', resolvedSecret)`). Penting untuk memahami sifat keamanan HMAC: tanda tangan ini menjamin **integritas dan keaslian** (klien tidak dapat mengubah `role` dari `CUSTOMER` menjadi `MERCHANT_ADMIN` atau memperpanjang `exp`), tetapi **tidak mengenkripsi** isi payload. Karena itu, payload cookie sesi **dilarang** berisi data pribadi sensitif seperti NIK, alamat rumah lengkap, email mentah, atau kredensial pembayaran QRIS—selaras dengan prinsip minimalisasi data di [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

Dua detail implementasi kriptografis yang krusial di [`kode/src/server/session-cookie.ts`](kode/src/server/session-cookie.ts) adalah perbandingan constant-time dan resolusi secret fail-closed:

- **Perbandingan constant-time (`timingSafeEqual`):** Operator kesetaraan string `===` berhenti pada karakter pertama yang berbeda. Secara teori, perbedaan waktu eksekusi mikrodetik ini dapat dimanfaatkan untuk timing side-channel attack guna menebak byte tanda tangan satu per satu. Fungsi `safeEqualStrings` mengubah kedua string menjadi `Buffer`, memvalidasi panjang yang sama, lalu membandingkan seluruh byte memakai `timingSafeEqual` bawaan `node:crypto`.
- **Fail-closed pada `resolveSessionSecret()`:** Salah satu bencana keamanan paling sering di aplikasi produksi adalah fallback diam-diam seperti `const SECRET = process.env.SESSION_SECRET ?? 'dev-secret'`. Bila tim DevOps lupa memasang environment variable `SESSION_SECRET` di staging atau production, server tetap menyala tanpa error, tetapi seluruh cookie ditandatangani memakai string publik yang tertulis di repository Git. Di modul ini, `resolveSessionSecret()` sengaja dirancang **gagal tertutup (fail-closed)**: bila `explicitSecret` dan `process.env.SESSION_SECRET` kosong, fallback `LOCAL_DEV_FALLBACK_SECRET` **hanya** diizinkan ketika `process.env.NODE_ENV` bernilai `'development'` atau `'test'`. Di luar dua environment tersebut—termasuk `production` maupun environment kustom seperti `staging`—fungsi langsung melempar `Error('SESSION_SECRET wajib dikonfigurasi di luar environment development/test.')`.

### Rotasi refresh token single-use, reuse detection, dan CSRF origin

Access session cookie sebaiknya berumur pendek (di modul ini 3.600 detik / 1 jam; di sistem finansial atau admin sering 5–15 menit). Agar pengguna tidak dipaksa login ulang setiap jam, kita memakai refresh token jangka lebih panjang (`nusamarket_refresh`, `Max-Age` 7 hari) yang hanya dipakai di endpoint `POST /api/auth/refresh`. Namun, refresh token jangka panjang adalah target bernilai tinggi; bila sebuah token tidak pernah berubah, satu kebocoran akan memberi akses selama seminggu penuh.

Solusinya adalah **rotasi refresh token single-use berbasis token family** (`familyId`):

- Saat login pertama berhasil, `issueRefreshToken` membangkitkan token acak mentah (dikirim ke browser dalam `HttpOnly` cookie), lalu hanya menyimpan **hash SHA-256** token tersebut di store server bersama `userId`, `role`, `familyId`, dan waktu kedaluwarsa `exp`. Menyimpan hash memastikan kebocoran isi store (misalnya dump Redis/database) tidak langsung membocorkan token mentah yang dapat dipakai penyerang.
- Setiap kali `POST /api/auth/refresh` dipanggil, `rotateRefreshToken` langsung mencabut token lama (memindahkannya dari `activeRefreshTokens` ke `revokedRefreshTokens` dengan nilai `familyId`), lalu menerbitkan token baru yang mewarisi `familyId` yang sama.
- **Reuse detection (deteksi pemakaian ulang):** Jika suatu saat token yang sudah tercatat di `revokedRefreshTokens` muncul kembali, itu adalah sinyal kuat bahwa salah satu dari dua pihak—korban atau penyerang—sedang memegang token usang hasil pencurian. Server tidak cukup menolak satu request itu saja; server langsung menelusuri seluruh `activeRefreshTokens`, mencabut semua token yang memiliki `familyId` yang sama, memindahkannya ke daftar pencabutan, dan mengembalikan `401 Unauthorized` disertai header penghapusan cookie sesi maupun refresh token.

```mermaid
flowchart TD
    A["POST /api/auth/refresh"] --> B{"isAllowedAuthOrigin (parsed.origin)"}
    B -->|Tidak cocok / absen| C["403 Forbidden (CSRF origin ditolak)"]
    B -->|Cocok| D{"Cek hash token di revokedRefreshTokens"}
    D -->|Ditemukan - REUSE| E["Cabut semua token aktif di familyId sama"]
    E --> F["401 Unauthorized + Clear Cookies"]
    D -->|Tidak ada| G{"Cek hash token di activeRefreshTokens"}
    G -->|Tidak ada / expired| F
    G -->|Aktif & valid| H["Pindah token lama ke revokedRefreshTokens"]
    H --> I["Terbitkan session cookie + refresh token baru (familyId sama)"]
    I --> J["200 OK + Set-Cookie HttpOnly"]
```

Sebelum menyentuh store token, `POST /api/auth/refresh` memvalidasi CSRF melalui `isAllowedAuthOrigin(request)`. Perhatikan cara pemeriksaannya: kode **tidak** memakai `origin.startsWith('https://nusamarket.test')` yang rentan dibypass oleh domain jahat seperti `https://nusamarket.test.evil.example`. Sebaliknya, nilai header `Origin` di-parse dengan `new URL(origin)` lalu dibandingkan secara eksak (`allowedOrigins.includes(parsed.origin)`), mencakup kecocokan scheme (`https:` vs `http:`), hostname, sekaligus port. Request tanpa header `Origin`, dengan URL rusak, atau dari skema tidak aman (`http://nusamarket.test`) langsung ditolak dengan status `403`.

Untuk mencegah kondisi balapan ketika beberapa tab atau request paralel memicu refresh pada saat bersamaan di client, aplikasi frontend biasanya memadukan endpoint ini dengan pola [Single-Flight Refresh](../../../05-lampiran/glosarium.md#single-flight-refresh). Tanpa deduplikasi di browser, dua request paralel yang sama-sama membawa refresh token generasi pertama akan memicu alarm false-positive reuse detection pada request kedua dan mengeluarkan pengguna secara tidak sengaja.

> [!NOTE]
> **Batas simulasi offline:** Store transaksi OAuth (`oauthTransactions`, `startOAuthTransaction`, `consumeOAuthTransaction`), fungsi `exchangeAuthorizationCode`, serta store refresh token in-memory (`activeRefreshTokens`, `revokedRefreshTokens`, `issueRefreshToken`, `rotateRefreshToken`) di [`kode/src/server/session-cookie.ts`](kode/src/server/session-cookie.ts) adalah **simulasi offline** agar seluruh skenario autentikasi dapat dipelajari dan diuji tanpa Keycloak maupun Redis. **Jangan gunakan simulasi in-memory ini langsung di production**—di server multi-instance atau serverless, memori proses tidak terbagi antar-node dan hilang saat restart. Pada sistem nyata, ganti pertukaran kode dengan HTTPS POST server-side ke token endpoint IdP resmi dan simpan transaksi OAuth maupun family refresh token di store terdistribusi atomik (seperti Redis dengan Lua script/transaksi `GETDEL` atau tabel PostgreSQL dengan row locking).

### Optimistic redirect di proxy.ts vs defense-in-depth di DAL

Salah satu perubahan arsitektur paling penting pada Next.js 16 adalah penegasan batas tanggung jawab antara [`src/proxy.ts`](kode/src/proxy.ts) dan modul Data Access Layer (`server-only`). File `src/proxy.ts` menggantikan konvensi `middleware.ts` lama dan berjalan pada jalur request sebelum routing maupun rendering dimulai.

Tugas `proxy.ts` sengaja dibatasi menjadi **pemeriksaan optimistik (optimistic check)**: apakah browser membawa cookie `nusamarket_session` saat mengakses rute `/account/:path*`? Jika tidak ada, `proxy.ts` langsung me-redirect ke `/login?next=/account` dengan status `307`. Pemeriksaan ini sangat cepat, tidak membutuhkan I/O database, dan memperbaiki pengalaman pengguna (pengguna anonim tidak sempat melihat halaman error atau loading spinner yang tidak perlu).

Namun, memeriksa keberadaan cookie **bukan autentikasi**. Seseorang bisa dengan mudah menjalankan `curl -H "Cookie: nusamarket_session=palsu" https://nusamarket.test/account` dan melewati `proxy.ts` dengan mulus. Lebih berbahaya lagi, rute API, Server Actions, atau segmen rute baru bisa saja lupa didaftarkan pada `config.matcher`. Oleh karena itu, Next.js menganut prinsip **defense-in-depth**:

- `proxy.ts` hanya bertindak sebagai pagar UX dan lapisan redirect cepat (serta tempat injeksi header keamanan seperti CSP nonce pada Modul 14).
- **Setiap** fungsi DAL yang membaca atau mengubah data privat (`getProtectedOrderSummary`), Server Component halaman privat (`AccountPage`), dan Server Action wajib memanggil `requireSession(cookieHeader)` untuk memverifikasi ulang tanda tangan HMAC-SHA256 dan masa berlaku token `exp` setiap kali dieksekusi.
- Impor `'server-only'` di baris atas `src/server/session-cookie.ts` dan `src/server/auth-dal.ts` memicu kegagalan build seketika bila ada Client Component yang tanpa sengaja mengimpor logika verifikasi atau secret server.

| Lapisan pertahanan | File acuan | Boleh baca `SESSION_SECRET` / DB? | Sifat pemeriksaan |
|---|---|---|---|
| Routing / UX gate | `src/proxy.ts` | Tidak dianjurkan (harus ringan) | Optimistik (sekadar cek keberadaan cookie) |
| Data Access Layer | `src/server/auth-dal.ts` (`server-only`) | Ya | Otoritatif (verifikasi tanda tangan HMAC & `exp`) |
| Route Handler BFF | `src/app/api/auth/*/route.ts` | Ya | Otoritatif (`state`, PKCE, Origin CSRF, rotasi) |
| Server Component privat | `src/app/account/page.tsx` | Via DAL | Otoritatif (wajib memanggil fungsi DAL) |

### Legacy Bridge Note

Banyak tim enterprise dan e-commerce di Indonesia masih memelihara codebase Next.js lama berbasis Pages Router (`pages/`). Memahami padanan arsitektur membantu migrasi bertahap tanpa menghentikan fitur bisnis:

- **HOC `withAuth(Page)` berbasis `getInitialProps`:** Pada Pages Router lama, banyak halaman dibungkus Higher-Order Component yang membaca cookie di `getInitialProps`. Masalahnya, `getInitialProps` ikut berjalan di browser saat navigasi client-side, sehingga logika auth sering mencampur konteks server/client, mematikan optimasi statis otomatis, dan membocorkan helper server ke bundle browser. Di Next.js 16 App Router, pindahkan pemeriksaan otoritatif ke Server Component yang memanggil DAL `server-only`.
- **`middleware.ts` dengan verifikasi token berat:** Sebelum Next.js 16, tim kerap memakai `middleware.ts` untuk mem-parse JWT atau memanggil endpoint introspect IdP di Edge runtime yang memiliki keterbatasan API Node.js (`node:crypto`). Di Next.js 16, `middleware.ts` digantikan oleh `src/proxy.ts` (`export function proxy`) yang difokuskan pada redirect optimistik ringan dan security headers, sementara kriptografi penuh dijalankan di DAL dan Route Handlers.
- **CSP statis `unsafe-inline` di Nginx:** Arsitektur lama sering memasang header `Content-Security-Policy` statis berisi `'unsafe-inline'` pada blok `nginx.conf`, yang membuat perlindungan terhadap XSS lumpuh. Pola modern membangkitkan nonce kriptografis per request di `proxy.ts` (dibahas tuntas pada Modul 14) agar hanya skrip tepercaya yang diizinkan berjalan di atas `HttpOnly` session cookie.
- **`_error.tsx` lama:** Pada Pages Router, kegagalan otentikasi atau `401`/`403` sering dilempar ke `_error.tsx` global yang tidak membedakan batas segmen rute. Di App Router, tangani sesi hilang dengan `redirect('/login')` atau batas `error.tsx` / `unauthorized.tsx` yang terisolasi per segmen, sehingga header navigasi dan katalog publik tidak ikut rusak.

Untuk mengaudit migrasi secara terstruktur, Latihan 4 pada modul ini memperkenalkan helper `auditLegacyNextAuth` yang mendeteksi kemunculan `getInitialProps` dan `middleware` pada kode legacy agar dapat diarahkan bertahap ke `proxy.ts` + DAL.

## Praktik

Seluruh kode kerja untuk modul ini berada di subfolder `./kode/` (`nusamarket-m13-auth-bff-proxy`) menggunakan Next.js `16.5.1`, React `19.3.1`, TypeScript `7.0.2` strict, dan Vitest `5.1.2`. Struktur berkas utamanya adalah:

- `src/server/session-cookie.ts`: konstanta cookie, `resolveSessionSecret()` fail-closed, utilitas PKCE S256, perbandingan constant-time, simulator in-memory transaksi OAuth dan rotasi refresh token, validasi origin CSRF, penandatanganan HMAC-SHA256, dan builder header `Set-Cookie`.
- `src/server/auth-dal.ts`: parser header `Cookie` dan gerbang otoritatif `requireSession()` + `getProtectedOrderSummary()`.
- `src/proxy.ts`: optimistic redirect untuk rute `/account/:path*`.
- `src/app/api/auth/callback/route.ts`: handler `GET` untuk memvalidasi `code` + `state` + cookie `nusamarket_oauth_state`, konsumsi atomik transaksi OAuth, dan pertukaran PKCE.
- `src/app/api/auth/refresh/route.ts`: handler `POST` dengan perlindungan CSRF origin, rotasi refresh token single-use, dan pembersihan cookie saat reuse terdeteksi.
- `src/app/account/page.tsx`: contoh Server Component privat yang wajib memanggil DAL.
- `test/auth-bff-proxy.test.ts` dan `test/server-only-mock.ts`: suite pengujian Vitest 5 (memakai alias `server-only` di `vitest.config.ts`).

### Langkah 1 · Inti kriptografi, secret fail-closed, dan simulator store di `session-cookie.ts`

Kita mulai dari lapisan terdalam di `kode/src/server/session-cookie.ts`. Perhatikan baris pertama memakai `import 'server-only'` agar modul ini mustahil terbawa ke Client Component bundle. Di dalamnya, `resolveSessionSecret()` menerapkan kebijakan fail-closed, `consumeOAuthTransaction()` menghapus transaksi secara atomik saat dibaca, dan `rotateRefreshToken()` mencatat setiap token lama di `revokedRefreshTokens` untuk mendeteksi pemakaian ulang.

```ts
// File: src/server/session-cookie.ts
import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE_NAME = 'nusamarket_session';
export const REFRESH_COOKIE_NAME = 'nusamarket_refresh';
export const OAUTH_STATE_COOKIE_NAME = 'nusamarket_oauth_state';

export const DEFAULT_ALLOWED_AUTH_ORIGINS: readonly string[] = [
  'https://nusamarket.test',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

export interface SessionClaims {
  readonly userId: string;
  readonly role: 'CUSTOMER' | 'EDITOR' | 'MERCHANT_ADMIN';
  readonly exp: number;
}

interface OAuthTransactionRecord {
  readonly codeVerifier: string;
  readonly codeChallenge: string;
  readonly redirectUri: string;
  readonly exp: number;
}

interface RefreshTokenRecord {
  readonly userId: string;
  readonly role: SessionClaims['role'];
  readonly familyId: string;
  readonly exp: number;
}

// Simulator in-memory untuk demo offline / unit test.
// Di production, simpan transaksi OAuth & refresh token di store terdistribusi (Redis/PostgreSQL).
const oauthTransactions = new Map<string, OAuthTransactionRecord>();
const activeRefreshTokens = new Map<string, RefreshTokenRecord>();
const revokedRefreshTokens = new Map<string, string>();

const LOCAL_DEV_FALLBACK_SECRET = 'nusamarket-dev-only-secret-do-not-use-in-prod';

export function resolveSessionSecret(explicitSecret?: string): string {
  if (explicitSecret && explicitSecret.length > 0) {
    return explicitSecret;
  }
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length > 0) {
    return envSecret;
  }
  const nodeEnv = process.env.NODE_ENV;
  if (nodeEnv === 'development' || nodeEnv === 'test') {
    return LOCAL_DEV_FALLBACK_SECRET;
  }
  throw new Error('SESSION_SECRET wajib dikonfigurasi di luar environment development/test.');
}

function hashToken(value: string): string {
  return createHash('sha256').update(value).digest('base64url');
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export function createPkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function startOAuthTransaction(
  redirectUri: string,
  ttlMs = 300_000,
  nowMs = Date.now(),
): { state: string; codeVerifier: string; codeChallenge: string } {
  const state = randomBytes(24).toString('base64url');
  const { codeVerifier, codeChallenge } = createPkcePair();
  oauthTransactions.set(state, {
    codeVerifier,
    codeChallenge,
    redirectUri,
    exp: nowMs + ttlMs,
  });
  return { state, codeVerifier, codeChallenge };
}

export function consumeOAuthTransaction(
  state: string,
  nowMs = Date.now(),
): OAuthTransactionRecord | null {
  const record = oauthTransactions.get(state);
  if (!record) return null;
  oauthTransactions.delete(state);
  if (record.exp <= nowMs) return null;
  return record;
}

/**
 * SIMULASI OFFLINE pertukaran authorization code OAuth/OIDC + PKCE.
 * Di production, panggil token endpoint IdP (mis. Keycloak) via server-side HTTPS POST
 * dengan client_id, client_secret/private_key_jwt, code, code_verifier, dan redirect_uri.
 */
export function exchangeAuthorizationCode({
  code,
  codeVerifier,
  expectedCodeChallenge,
  redirectUri,
  expectedRedirectUri,
}: {
  code: string;
  codeVerifier: string;
  expectedCodeChallenge: string;
  redirectUri: string;
  expectedRedirectUri: string;
}): Pick<SessionClaims, 'userId' | 'role'> | null {
  if (!code || code.trim().length < 3) return null;
  if (redirectUri !== expectedRedirectUri) return null;
  const derivedChallenge = hashToken(codeVerifier);
  if (!safeEqualStrings(derivedChallenge, expectedCodeChallenge)) return null;
  if (code.startsWith('invalid-')) return null;
  return {
    userId: 'cust-nusa-01',
    role: 'CUSTOMER',
  };
}

export function issueRefreshToken(
  claims: Pick<SessionClaims, 'userId' | 'role'>,
  familyId = randomBytes(16).toString('base64url'),
  ttlMs = 7 * 24 * 3600_000,
  nowMs = Date.now(),
): string {
  const rawToken = randomBytes(32).toString('base64url');
  activeRefreshTokens.set(hashToken(rawToken), {
    userId: claims.userId,
    role: claims.role,
    familyId,
    exp: nowMs + ttlMs,
  });
  return rawToken;
}

export function rotateRefreshToken(
  rawToken: string | undefined,
  nowMs = Date.now(),
): { claims: SessionClaims; refreshToken: string } | null {
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);

  const reusedFamily = revokedRefreshTokens.get(tokenHash);
  if (reusedFamily) {
    // Reuse detection: cabut seluruh token aktif di keluarga sesi yang sama.
    for (const [hash, rec] of activeRefreshTokens.entries()) {
      if (rec.familyId === reusedFamily) {
        activeRefreshTokens.delete(hash);
        revokedRefreshTokens.set(hash, reusedFamily);
      }
    }
    return null;
  }

  const record = activeRefreshTokens.get(tokenHash);
  if (!record) return null;
  activeRefreshTokens.delete(tokenHash);
  revokedRefreshTokens.set(tokenHash, record.familyId);

  if (record.exp <= nowMs) return null;

  const claims: SessionClaims = {
    userId: record.userId,
    role: record.role,
    exp: nowMs + 3600_000,
  };
  const nextRefreshToken = issueRefreshToken(claims, record.familyId, 7 * 24 * 3600_000, nowMs);
  return { claims, refreshToken: nextRefreshToken };
}

export function resetAuthStoresForTest(): void {
  oauthTransactions.clear();
  activeRefreshTokens.clear();
  revokedRefreshTokens.clear();
}

export function isAllowedAuthOrigin(
  request: Request,
  allowedOrigins: readonly string[] = DEFAULT_ALLOWED_AUTH_ORIGINS,
): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}

export function signSessionToken(claims: SessionClaims, secret?: string): string {
  const resolvedSecret = resolveSessionSecret(secret);
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = createHmac('sha256', resolvedSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  secret?: string,
  nowMs = Date.now(),
): SessionClaims | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const resolvedSecret = resolveSessionSecret(secret);
  const expectedSig = createHmac('sha256', resolvedSecret).update(payload).digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionClaims;
    if (!parsed.userId || typeof parsed.exp !== 'number' || parsed.exp <= nowMs) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildHttpOnlyCookieHeader(
  name: string,
  value: string,
  maxAgeSeconds: number,
): string {
  return `${name}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}`;
}

export function buildClearCookieHeader(name: string): string {
  return `${name}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export function buildSessionSetCookieHeader(token: string, maxAgeSeconds = 3600): string {
  return buildHttpOnlyCookieHeader(SESSION_COOKIE_NAME, token, maxAgeSeconds);
}
```

### Langkah 2 · Data Access Layer otoritatif di `auth-dal.ts`

Setelah primitif cookie siap, kita membungkus verifikasi sesi ke dalam Data Access Layer (`server-only`) agar setiap pembacaan data sensitif selalu melalui satu gerbang terpusat. Perhatikan fungsi `extractCookieValue` memakai `const [k, ...rest] = seg.trim().split('=')` lalu `rest.join('=')` agar nilai cookie yang kebetulan mengandung karakter `=` (misalnya encoding Base64 standar di sistem lain) tidak terpotong.

```ts
// File: src/server/auth-dal.ts
import 'server-only';
import {
  SESSION_COOKIE_NAME,
  type SessionClaims,
  verifySessionToken,
} from './session-cookie';

export function extractCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const segments = cookieHeader.split(';');
  for (const seg of segments) {
    const [k, ...rest] = seg.trim().split('=');
    if (k === name) {
      return rest.join('=');
    }
  }
  return undefined;
}

export async function requireSession(cookieHeader: string | null): Promise<SessionClaims> {
  const token = extractCookieValue(cookieHeader, SESSION_COOKIE_NAME);
  const claims = verifySessionToken(token);
  if (!claims) {
    throw new Error('UNAUTHORIZED: sesi tidak valid atau kedaluwarsa.');
  }
  return claims;
}

export async function getProtectedOrderSummary(cookieHeader: string | null): Promise<{
  readonly userId: string;
  readonly ordersCount: number;
}> {
  const claims = await requireSession(cookieHeader);
  return {
    userId: claims.userId,
    ordersCount: 2,
  };
}
```

### Langkah 3 · Redirect optimistik ringan di `src/proxy.ts`

Berikutnya, kita memasang gerbang UX tipis di `src/proxy.ts`. File ini **tidak** memanggil `verifySessionToken` dan tidak membaca `SESSION_SECRET`; perannya murni mengarahkan pengunjung tanpa cookie `nusamarket_session` dari `/account/:path*` ke `/login?next=...` secepat mungkin. Verifikasi keamanan sesungguhnya tetap didelegasikan ke DAL.

```ts
// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const isProtected = request.nextUrl.pathname.startsWith('/account');
  if (isProtected && !request.cookies.has('nusamarket_session')) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/account/:path*'],
};
```

### Langkah 4 · Handler callback OAuth/PKCE di `api/auth/callback/route.ts`

Endpoint `GET /api/auth/callback` adalah perbatasan paling rawan dalam alur login. Kode berikut menerapkan urutan validasi ketat: memastikan `code` dan `state` tersedia di query string, mencocokkan `state` dengan cookie `nusamarket_oauth_state` secara constant-time, mengonsumsi transaksi OAuth secara atomik melalui `consumeOAuthTransaction(state)` sehingga replay langsung gagal `400`, lalu memanggil `exchangeAuthorizationCode` (PKCE `S256` dan kecocokan eksak `redirectUri`). Setiap jalur keluar selalu membersihkan cookie state sementara.

```ts
// File: src/app/api/auth/callback/route.ts
import { NextResponse } from 'next/server';
import { extractCookieValue } from '../../../../server/auth-dal';
import {
  buildClearCookieHeader,
  buildHttpOnlyCookieHeader,
  buildSessionSetCookieHeader,
  consumeOAuthTransaction,
  exchangeAuthorizationCode,
  issueRefreshToken,
  OAUTH_STATE_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  safeEqualStrings,
  signSessionToken,
} from '../../../../server/session-cookie';

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  const clearStateHeaders = new Headers({
    'Content-Type': 'application/json',
    'Set-Cookie': buildClearCookieHeader(OAUTH_STATE_COOKIE_NAME),
  });

  if (!code || !state) {
    return new Response(
      JSON.stringify({ error: 'Authorization code dan state wajib ada.' }),
      { status: 400, headers: clearStateHeaders },
    );
  }

  const cookieState = extractCookieValue(request.headers.get('cookie'), OAUTH_STATE_COOKIE_NAME);
  if (!cookieState || !safeEqualStrings(cookieState, state)) {
    return new Response(
      JSON.stringify({ error: 'OAuth state tidak valid atau tidak cocok.' }),
      { status: 400, headers: clearStateHeaders },
    );
  }

  const tx = consumeOAuthTransaction(state);
  if (!tx) {
    return new Response(
      JSON.stringify({ error: 'Transaksi OAuth tidak ditemukan, kedaluwarsa, atau sudah dipakai.' }),
      { status: 400, headers: clearStateHeaders },
    );
  }

  const identity = exchangeAuthorizationCode({
    code,
    codeVerifier: tx.codeVerifier,
    expectedCodeChallenge: tx.codeChallenge,
    redirectUri: `${url.origin}${url.pathname}`,
    expectedRedirectUri: tx.redirectUri,
  });
  if (!identity) {
    return new Response(
      JSON.stringify({ error: 'Pertukaran authorization code/PKCE ditolak (simulasi IdP).' }),
      { status: 401, headers: clearStateHeaders },
    );
  }

  const sessionToken = signSessionToken({
    userId: identity.userId,
    role: identity.role,
    exp: Date.now() + 3600_000,
  });
  const refreshToken = issueRefreshToken(identity);

  const headers = new Headers({ 'Content-Type': 'application/json' });
  headers.append('Set-Cookie', buildSessionSetCookieHeader(sessionToken));
  headers.append('Set-Cookie', buildHttpOnlyCookieHeader(REFRESH_COOKIE_NAME, refreshToken, 7 * 24 * 3600));
  headers.append('Set-Cookie', buildClearCookieHeader(OAUTH_STATE_COOKIE_NAME));

  return new NextResponse(JSON.stringify({ authenticated: true, simulatedIdp: true }), {
    status: 200,
    headers,
  });
}
```

### Langkah 5 · Handler rotasi refresh token di `api/auth/refresh/route.ts`

Endpoint `POST /api/auth/refresh` menjaga agar sesi dapat diperbarui tanpa menyentuh `localStorage`. Sebelum merotasi token, handler memvalidasi header `Origin` secara eksak lewat `isAllowedAuthOrigin(request)`. Bila `rotateRefreshToken` mengembalikan `null`—entah karena token palsu, kedaluwarsa, atau reuse token usang yang mencabut satu keluarga sesi—server mengembalikan `401` dan menghapus kedua cookie (`nusamarket_session` dan `nusamarket_refresh`).

```ts
// File: src/app/api/auth/refresh/route.ts
import { NextResponse } from 'next/server';
import { extractCookieValue } from '../../../../server/auth-dal';
import {
  buildClearCookieHeader,
  buildHttpOnlyCookieHeader,
  buildSessionSetCookieHeader,
  isAllowedAuthOrigin,
  REFRESH_COOKIE_NAME,
  rotateRefreshToken,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '../../../../server/session-cookie';

export async function POST(request: Request): Promise<Response> {
  if (!isAllowedAuthOrigin(request)) {
    return NextResponse.json({ error: 'CSRF origin ditolak.' }, { status: 403 });
  }

  const rawRefresh = extractCookieValue(request.headers.get('cookie'), REFRESH_COOKIE_NAME);
  const rotated = rotateRefreshToken(rawRefresh);
  if (!rotated) {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    headers.append('Set-Cookie', buildClearCookieHeader(SESSION_COOKIE_NAME));
    headers.append('Set-Cookie', buildClearCookieHeader(REFRESH_COOKIE_NAME));
    return new Response(
      JSON.stringify({ error: 'Refresh token tidak valid, kedaluwarsa, atau terdeteksi dipakai ulang.' }),
      { status: 401, headers },
    );
  }

  const renewedSession = signSessionToken(rotated.claims);
  const headers = new Headers({ 'Content-Type': 'application/json' });
  headers.append('Set-Cookie', buildSessionSetCookieHeader(renewedSession));
  headers.append(
    'Set-Cookie',
    buildHttpOnlyCookieHeader(REFRESH_COOKIE_NAME, rotated.refreshToken, 7 * 24 * 3600),
  );

  return new Response(JSON.stringify({ refreshed: true, simulatedStore: true }), {
    status: 200,
    headers,
  });
}
```

### Langkah 6 · Konsumsi DAL di Server Component dan verifikasi pengujian

Di `src/app/account/page.tsx`, komponen server membaca cookie via `await cookies()` (API asinkron di Next.js 16) lalu tetap memanggil `getProtectedOrderSummary` di DAL. Jadi walaupun seorang pengunjung memodifikasi header cookie untuk melewati `proxy.ts`, tanda tangan yang tidak sah tetap digagalkan oleh `requireSession` sebelum data pesanan dikembalikan.

```tsx
// File: src/app/account/page.tsx
import { cookies } from 'next/headers';
import { getProtectedOrderSummary } from '../../server/auth-dal';

export default async function AccountPage() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get('nusamarket_session')?.value;
  if (!sessionToken) {
    return <p>Silakan masuk terlebih dahulu.</p>;
  }

  const summary = await getProtectedOrderSummary(`nusamarket_session=${sessionToken}`);
  return (
    <main>
      <h1>Akun {summary.userId}</h1>
      <p>Total pesanan: {summary.ordersCount}</p>
    </main>
  );
}
```

Sementara itu, `test/auth-bff-proxy.test.ts` membuktikan seluruh kontrak keamanan modul ini secara otomatis: pembuatan pasangan PKCE `S256`, penolakan token hasil manipulasi, perilaku fail-closed `resolveSessionSecret()` saat `NODE_ENV=production` tanpa `SESSION_SECRET`, redirect optimistik `307` di `proxy.ts`, validasi `state` + anti-replay pada callback, serta proteksi CSRF origin (`403`), rotasi single-use, dan pencabutan keluarga token (`401`) pada endpoint refresh.

### Menjalankan dan menguji

Dari PowerShell di folder modul `02-nextjs/bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/kode`, jalankan perintah berikut untuk memasang dependensi, menjalankan unit test Vitest, dan memverifikasi tujuh pemeriksaan menyeluruh lewat `uji.ps1` (mencakup build Next.js, typecheck, test `kode/`, test `solusi/latihan-1..4`, header `File:`, bebas BOM/NUL, serta audit `proxy.ts` dan `HttpOnly SameSite=Lax`):

```powershell
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan:

```text
 RUN  v5.1.2 .../13-autentikasi-dan-manajemen-sesi-browser/kode

 ✓ test/auth-bff-proxy.test.ts (5 tests) 24ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
```

Keluaran akhir `pwsh -NoProfile -File .\uji.ps1` yang diharapkan:

```text
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] proxy.ts, HttpOnly SameSite=Lax & defense-in-depth DAL terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 13 Next.js).
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Gunakan secret HMAC atau kunci enkripsi AES-256-GCM minimal 32 byte acak dari secret manager runtime server (`SESSION_SECRET` — `resolveSessionSecret()` **gagal tertutup** di luar `development`/`test` bila kosong), aktifkan atribut `Secure` pada seluruh cookie HTTPS (atau awalan `__Host-` agar cookie terkunci ke origin tanpa atribut `Domain`), validasi `Origin` penuh (`parsed.origin`) pada seluruh mutasi autentikasi termasuk `/api/auth/refresh` dan `/api/auth/logout`, serta ikat alur login OIDC ke parameter `state` + `code_challenge` (`S256`) yang tersimpan di store terdistribusi atomik.

Selain daftar utama di atas, terapkan konvensi operasional berikut sebelum rilis ke pengguna:

1. **Rotasi kunci penandatangan (`kid`) tanpa logout massal:** Bila produksi menuntut rotasi `SESSION_SECRET` berkala setiap 90 hari, tambahkan field `kid` (key ID) pada header atau payload token agar `verifySessionToken` dapat memverifikasi token lama memakai kunci sebelumnya selama masa transisi singkat sembari menandatangani token baru dengan kunci aktif terbaru.
2. **Pemisahan store transaksi dan refresh token:** Simpan transaksi OAuth (`state` + `code_verifier`) dengan TTL pendek (±5 menit) dan operasi konsumsi atomik (`GETDEL` di Redis atau `DELETE ... RETURNING` di PostgreSQL). Untuk refresh token, indeks berdasarkan hash SHA-256 dan `familyId` agar pencabutan massal saat logout atau deteksi reuse berlangsung dalam satu transaksi.
3. **Pembersihan state client dan cache saat logout:** Sesuai kewajiban perlindungan data pada [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp), endpoint logout tidak hanya mengirim `Max-Age=0` untuk cookie sesi dan refresh token, tetapi juga mencabut `familyId` di store server, memanggil endpoint `end_session_endpoint` IdP bila diperlukan, serta mengosongkan cache memori/UI client (misalnya store keranjang terautentikasi atau TanStack Query) agar pengguna berikutnya di perangkat bersama tidak melihat residu data.
4. **Telemetry keamanan bebas PII:** Catat metrik agregat untuk kegagalan `state` mismatch, replay transaksi OAuth, penolakan CSRF `403`, dan event refresh token reuse (disertai `traceparent` tanpa mencatat nilai cookie, `code`, atau NIK mentah ke log). Lonjakan tiba-tiba pada event reuse detection sering mengindikasikan bug single-flight refresh di browser atau serangan aktif terhadap sesi pengguna.
5. **Integrasi strict dengan `server-only`:** Pisahkan file helper murni (misalnya pemetaan tampilan nama peran) dari file kriptografi sesi. Selalu lindungi modul pembaca secret dan token dengan `import 'server-only'`, dan uji perilaku tersebut di build Next.js serta Vitest.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengandalkan pemeriksaan `request.cookies.has('nusamarket_session')` di `proxy.ts` saja tanpa memverifikasi ulang tanda tangan HMAC, masa berlaku, dan `role` di DAL atau Server Action membuka celah bypass autentikasi langsung begitu penyerang mengirim cookie palsu atau mengakses Server Action/API yang tidak tercakup matcher.

### 1. Memvalidasi header `Origin` memakai `startsWith()`

Pengembang kerap menulis pemeriksaan CSRF origin cepat dengan pencocokan awalan string.

```ts
// Salah: rentan bypass subdomain / prefix palsu
const origin = request.headers.get('origin') ?? '';
if (!origin.startsWith('https://nusamarket.test')) {
  return new Response('Forbidden', { status: 403 });
}
```

**Akibatnya:** Domain yang dikuasai penyerang seperti `https://nusamarket.test.evil.example` tetap lolos pemeriksaan `startsWith('https://nusamarket.test')`, sehingga CSRF pada endpoint `/api/auth/refresh` atau logout berhasil ditembus.

```ts
// Benar: parse URL lalu bandingkan parsed.origin secara eksak
export function isAllowedAuthOrigin(
  request: Request,
  allowedOrigins: readonly string[] = DEFAULT_ALLOWED_AUTH_ORIGINS,
): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}
```

### 2. Fallback secret diam-diam pada environment non-lokal

```ts
// Salah: production diam-diam memakai secret publik bila env lupa dipasang
const secret = process.env.SESSION_SECRET || 'nusamarket-dev-secret';
```

**Akibatnya:** Jika pipeline deployment kehilangan secret `SESSION_SECRET`, aplikasi tetap hidup dan melayani trafik. Siapa pun yang mengetahui fallback string dari codebase dapat memalsukan cookie `role: 'MERCHANT_ADMIN'` untuk akun siapa saja.

```ts
// Benar: fail-closed di luar development dan test
export function resolveSessionSecret(explicitSecret?: string): string {
  if (explicitSecret && explicitSecret.length > 0) return explicitSecret;
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length > 0) return envSecret;
  const nodeEnv = process.env.NODE_ENV;
  if (nodeEnv === 'development' || nodeEnv === 'test') {
    return LOCAL_DEV_FALLBACK_SECRET;
  }
  throw new Error('SESSION_SECRET wajib dikonfigurasi di luar environment development/test.');
}
```

### 3. Menyimpan access token atau refresh token di `localStorage`

```ts
// Salah: token dapat dibaca oleh seluruh skrip di origin halaman
localStorage.setItem('access_token', response.accessToken);
localStorage.setItem('refresh_token', response.refreshToken);
```

**Akibatnya:** Satu celah XSS di artikel ulasan atau library analitik pihak ketiga cukup mengekstrak token mentah dari `localStorage` dan mencuri sesi pengguna secara permanen ke server luar, sekaligus membuat Server Component gagal me-render halaman privat pada request awal.

```ts
// Benar: kirim token hanya melalui cookie HttpOnly dari Route Handler BFF
headers.append('Set-Cookie', buildSessionSetCookieHeader(sessionToken));
headers.append(
  'Set-Cookie',
  buildHttpOnlyCookieHeader(REFRESH_COOKIE_NAME, refreshToken, 7 * 24 * 3600),
);
```

### 4. Membandingkan tanda tangan HMAC dengan `===` dan membiarkan transaksi OAuth dapat dipakai ulang

```ts
// Salah: tidak constant-time dan transaksi tidak langsung dihapus saat dibaca
const tx = oauthTransactions.get(state);
if (sig === expectedSig && tx) {
  return exchangeAuthorizationCode({ /* ... */ });
}
```

**Akibatnya:** Perbandingan `===` membuka ruang timing attack pada verifikasi tanda tangan, sedangkan transaksi OAuth yang tidak dihapus sebelum dipakai memicu celah replay attack (satu `code` + `state` bisa dipanggil berulang kali atau memicu race condition dua tab yang sama-sama menukar kode).

```ts
// Benar: konsumsi atomik (hapus dulu) dan gunakan timingSafeEqual
const tx = consumeOAuthTransaction(state); // memanggil oauthTransactions.delete(state)
if (!tx || !safeEqualStrings(cookieState, state)) {
  return new Response('OAuth state tidak valid.', { status: 400 });
}
```

## Di dunia nyata

Bayangkan NusaMarket (`nusamarket.test`), sebuah platform e-commerce produk lokal kurasi dan editorial ulasan yang memiliki tiga permukaan dengan kebutuhan keamanan berbeda: halaman katalog dan artikel SEO-critical yang dibuka publik (`GUEST`), area akun dan riwayat pesanan pelanggan (`CUSTOMER`), serta alur checkout QRIS sandbox (`BR-03` dengan nominal integer Rupiah, misalnya harga Rp 149.000 yang disimpan sebagai `149000` dan diformat dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`). Selain itu, tim editorial (`EDITOR`) mengakses rute review produk melalui subdomain atau jalur internal pada domain `*.nusamarket.test`.

Ketika halaman artikel review menampilkan ulasan dari kontributor maupun komentar pembeli, risiko XSS selalu lebih tinggi dibanding halaman katalog statis. Karena NusaMarket menerapkan pola BFF + `HttpOnly` cookie, skrip pihak ketiga yang lolos sekalipun tidak dapat mengambil `nusamarket_refresh` dari `localStorage` untuk dieksfiltrasi. Saat pelanggan membuka `/account` untuk memantau pesanan atau melanjutkan pembayaran QRIS Rp 149.000, `src/proxy.ts` memastikan pengunjung tanpa cookie langsung diarahkan ke `/login?next=/account` dalam hitungan milidetik tanpa membebani rendering Server Component.

Ketika pengunjung mengklik "Masuk dengan NusaMarket ID", BFF memulai transaksi OAuth dengan `state` unik dan pasangan PKCE `S256`. Sesaat setelah kembali ke `/api/auth/callback`, cookie `nusamarket_oauth_state` dicocokkan dan transaksi langsung dikonsumsi secara atomik sehingga tautan callback yang kebetulan tersalin di riwayat browser publik tidak dapat dipakai ulang. Saat pelanggan membuka dua tab sekaligus—tab katalog dan tab checkout QRIS—setelah idle 1 jam, request pembaharuan sesi di `/api/auth/refresh` tetap terkendali: header `Origin` dipastikan berasal tepat dari `https://nusamarket.test`, sementara rotasi single-use memastikan bila ada satu token lama yang dicuri dan dicoba lagi oleh penyerang dari jaringan lain, seluruh `familyId` sesi langsung dicabut dan kedua cookie dibersihkan agar pembayaran QRIS maupun alamat pengiriman tetap terlindungi.

## Latihan

Seluruh latihan di bawah ini memiliki paket solusi mandiri beserta test Vitest di `./solusi/latihan-1` hingga `./solusi/latihan-4`. Jalankan `pnpm test` di dalam tiap folder latihan untuk memvalidasi implementasi Anda, atau verifikasi semuanya sekaligus melalui `pwsh -NoProfile -File .\kode\uji.ps1`.

1. **Latihan 1 · Generator PKCE `code_verifier` & `S256` `[Dasar]`** (`solusi/latihan-1`): Buat fungsi `generatePkceChallenge()` pada `src/pkce.ts` yang menghasilkan `verifier` acak URL-safe (`randomBytes(32).toString('base64url')`), `challenge` hasil digest SHA-256 Base64URL, dan `method: 'S256'`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-1` lulus; dua pemanggilan berurutan menghasilkan `verifier` berbeda, `challenge` tidak sama dengan `verifier`, dan `method` bernilai literal `'S256'`.

2. **Latihan 2 · Penandatangan Cookie HMAC-SHA256 `[Dasar]`** (`solusi/latihan-2`): Implementasikan `signPayload` dan `verifyPayload` di `src/hmac-cookie.ts` menggunakan HMAC-SHA256 dan `timingSafeEqual` dengan pemeriksaan `exp > now`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-2` lulus; `verifyPayload` mengembalikan objek `{ sub, exp }` untuk token valid, serta mengembalikan `null` untuk token yang kedaluwarsa (`now >= exp`) maupun token yang dimodifikasi satu karakter.

3. **Latihan 3 · Penjaga Ganda `proxy` & `requireSession` `[Menengah]`** (`solusi/latihan-3`): Implementasikan `shouldOptimisticallyRedirect(pathname, hasCookie)` dan `assertVerifiedRole(verifiedRole, required)` di `src/defense-in-depth.ts` untuk memisahkan pemeriksaan cepat rute `/account` dari otorisasi ketat di DAL.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-3` lulus; `/account/orders` tanpa cookie mengembalikan `true`, rute publik `/products` tanpa cookie mengembalikan `false`, dan `assertVerifiedRole(null, 'CUSTOMER')` melempar error yang cocok pola `/FORBIDDEN/`.

4. **Latihan 4 · Adapter Migrasi `middleware.ts` & `getInitialProps` `[Tantangan]`** (`solusi/latihan-4`): Tulis fungsi `auditLegacyNextAuth(source)` di `src/legacy-auth-audit.ts` yang memindai source code Pages Router dan mengembalikan daftar rekomendasi migrasi konkret ke Server Component + DAL `server-only` serta `src/proxy.ts`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-4` lulus; masukan yang memuat `getInitialProps` dan `middleware` menghasilkan tepat 2 catatan migrasi yang dapat ditindaklanjuti.

## Ringkasan

- Menyimpan access token atau refresh token di `localStorage` memperbesar dampak XSS; pola BFF Route Handler + `HttpOnly; Secure; SameSite=Lax` cookie menjaga kredensial mentah tetap berada di sisi server.
- Alur OAuth 2.0 Authorization Code wajib mengikat PKCE (`S256`) dan parameter `state` ke cookie `nusamarket_oauth_state`; konsumsi transaksi secara atomik mencegah replay callback.
- `resolveSessionSecret()` harus **fail-closed** di luar `development`/`test` agar aplikasi menolak berjalan alih-alih memakai fallback secret publik di staging atau production.
- Tanda tangan HMAC-SHA256 menjaga integritas payload cookie (bukan kerahasiaan) dan wajib diperiksa memakai perbandingan constant-time (`timingSafeEqual`).
- Endpoint `POST /api/auth/refresh` melindungi dari CSRF lewat validasi `parsed.origin` eksak (`403`), merotasi refresh token single-use, dan mencabut seluruh `familyId` sesi saat mendeteksi pemakaian ulang (`401`).
- `src/proxy.ts` hanya bertugas melakukan redirect optimistik cepat dan bukan gerbang keamanan tunggal; setiap DAL (`server-only`), Server Component privat, dan Server Action tetap wajib memverifikasi ulang sesi.
- Implementasi transaksi OAuth, `exchangeAuthorizationCode`, dan refresh token store in-memory pada modul ini adalah **simulasi offline** yang wajib diganti IdP dan store terdistribusi atomik di production.

## Referensi resmi

- [Next.js Docs — Authentication Guide (App Router, DAL, Cookies)](https://nextjs.org/docs/app/guides/authentication)
- [Next.js Docs — File Convention `proxy.ts`](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [OWASP Cheat Sheet Series — Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [OWASP Cheat Sheet Series — Cross-Site Request Forgery Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [RFC 7636 — Proof Key for Code Exchange (PKCE)](https://datatracker.ietf.org/doc/html/rfc7636)
- [RFC 9700 — Best Current Practice for OAuth 2.0 Security](https://datatracker.ietf.org/doc/html/rfc9700)
- [MDN Web Docs — Using HTTP cookies (`HttpOnly`, `Secure`, `SameSite`)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)

## Checkpoint capstone

Checklist ini memetakan kesiapan autentikasi terhadap [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md) (terkait `BR-04` proteksi kebocoran data server dan keamanan sesi pelanggan/editor):

- [x] `proxy.ts` mengelola redirect optimistik sesi untuk rute terproteksi (`/account`) dan setiap DAL (`server-only`) serta Server Action wajib memverifikasi ulang tanda tangan sesi pada [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md).
- [x] Callback OAuth/PKCE (`GET /api/auth/callback`) memvalidasi `state` + cookie `nusamarket_oauth_state`, mengonsumsi transaksi secara atomik, dan endpoint refresh (`POST /api/auth/refresh`) memvalidasi `parsed.origin` serta merotasi refresh token single-use dengan reuse detection.
- [ ] Saat mengintegrasikan lingkungan production nyata, ganti store in-memory dan `exchangeAuthorizationCode` simulasi dengan IdP OIDC serta store terdistribusi atomik (Redis/PostgreSQL) dan aktifkan rotasi `SESSION_SECRET` berbasis `kid`.

---

← [12 · Performa rendering & pengalaman pengguna](../../bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) →
