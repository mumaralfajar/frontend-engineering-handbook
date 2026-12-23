# P06 · Security, SSR & Hydration Model

> **Bagian:** 04 · Perbandingan · **Level:** Lanjut · **Estimasi:** ±4 jam
> **Prasyarat:** Memahami autentikasi, mitigasi XSS/CSRF, dan SSR dari Bagian III.

Modul ini membandingkan model keamanan, trust boundary, dan mekanisme [SSR](../../05-lampiran/glosarium.md#ssr) serta [hydration](../../05-lampiran/glosarium.md#hydration) pada React 19.3 + Vite 8, Next.js 16.5 (App Router), dan Angular 22 (Standalone, Signals, Zoneless, `OnPush` default). Fokusnya adalah mengevaluasi trade-off pengelolaan secret sesi, [CSP](../../05-lampiran/glosarium.md#csp) nonce ketat, validasi origin penuh [CSRF](../../05-lampiran/glosarium.md#csrf), batasan [CORS](../../05-lampiran/glosarium.md#cors), sanitasi [XSS](../../05-lampiran/glosarium.md#xss), dan perlindungan PII sesuai [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022).

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. Membandingkan model eksekusi, trust boundary, dan autentikasi [HttpOnly cookie](../../05-lampiran/glosarium.md#httponly-cookie) melalui [BFF](../../05-lampiran/glosarium.md#bff) pada React SPA, Next.js `proxy.ts` + [Data Access Layer (DAL)](../../05-lampiran/glosarium.md#data-access-layer), dan Angular Hybrid SSR.
2. Mengevaluasi perbedaan [Same-Origin Policy (SOP)](../../05-lampiran/glosarium.md#sop), [CORS](../../05-lampiran/glosarium.md#cors), dan validasi origin penuh pada interceptor serta handler [CSRF](../../05-lampiran/glosarium.md#csrf) tanpa wildcard atau pengecekan `host` saja.
3. Menjelaskan penerapan [CSP](../../05-lampiran/glosarium.md#csp) nonce kriptografis pada `script-src` maupun `style-src` tanpa `'unsafe-inline'`, termasuk trade-off style inline pihak ketiga.
4. Memilih strategi pertahanan [XSS](../../05-lampiran/glosarium.md#xss) ([DOMPurify](../../05-lampiran/glosarium.md#dompurify), [DomSanitizer](../../05-lampiran/glosarium.md#dom-sanitizer), [Trusted Types](../../05-lampiran/glosarium.md#trusted-types)) dan kontrak fail-closed untuk secret sesi di luar `development`/`test`.
5. Merancang batas serialisasi server-to-client agar payload RSC, `TransferState`, dan UI tidak membocorkan PII mentah sekaligus memisahkan masking tampilan dari audit trail server-side.

---

## Konsep

### Masalah yang diselesaikan

Memilih model rendering bukan sekadar soal performa atau SEO. Begitu aplikasi berpindah dari [CSR](../../05-lampiran/glosarium.md#csr) murni ke SSR, [RSC](../../05-lampiran/glosarium.md#rsc), atau Hybrid Rendering, permukaan serangannya ikut berubah. Pada SPA murni, browser hanya mengunduh aset statis; data privat selalu datang dari API terpisah setelah aplikasi berjalan di client. Pada Next.js App Router atau Angular SSR, server ikut mengeksekusi komponen, membaca cookie sesi, dan menyisipkan data ter-serialisasi langsung ke dokumen HTML agar hydration tidak menembak API dua kali.

Masalah muncul ketika tim menerapkan mental model keamanan seragam lintas ekosistem. Kebiasaan SPA seperti menyimpan access token di `localStorage` atau mengandalkan CORS longgar tidak aman di arsitektur mana pun. Di sisi lain, tim Next.js 16 dan Angular 22 kerap mengira `proxy.ts` atau route guard sudah cukup sebagai otorisasi tunggal, lupa menegakkan secret sesi fail-closed, atau menyisipkan `'unsafe-inline'` pada `style-src` demi menghindari error widget pihak ketiga.

### Arsitektur eksekusi, trust boundary, dan hydration

Ketiga ekosistem menarik batas kepercayaan server dan browser di titik berbeda. Pada React 19.3 + Vite 8, hasil build adalah artefak statis murni tanpa runtime React di server. Trust boundary berada di reverse proxy (Nginx/Caddy) dan service [BFF](../../05-lampiran/glosarium.md#bff) terpisah yang mengelola OAuth 2.0 beserta [PKCE](../../05-lampiran/glosarium.md#pkce). Isolasinya jernih: risiko kebocoran PII lewat payload HTML SSR praktis nol, tetapi injeksi header keamanan dan nonce wajib ditangani di lapisan proxy atau edge.

Pada Next.js 16.5 (App Router), batas server dan client menyatu dalam satu pohon komponen. [Server Component](../../05-lampiran/glosarium.md#server-component) berjalan eksklusif di server, sementara permintaan melewati `proxy.ts` untuk redirect optimistik, rewrite, dan pembuatan nonce per-request. Risikonya bersifat struktural: props yang melintas ke [Client component](../../05-lampiran/glosarium.md#client-component) di-serialize ke flight payload RSC di respons HTTP. Selain itu, setiap [Server Actions](../../05-lampiran/glosarium.md#server-actions) pada dasarnya adalah endpoint HTTP POST publik sehingga tetap wajib memvalidasi ulang sesi, otorisasi, dan skema input.

Pada Angular 22 dengan `@angular/ssr` (Standalone, Signals, Zoneless, `OnPush` default), tiap route dapat dikonfigurasi sebagai Client, Prerender, atau Server. Angular menyematkan nonce ke elemen `<style>` runtime lewat token `CSP_NONCE`, serta menyimpan respons HTTP server dalam [TransferState](../../05-lampiran/glosarium.md#transfer-state) untuk mencegah double fetch saat hydration. [Non-destructive hydration](../../05-lampiran/glosarium.md#non-destructive-hydration), [event replay](../../05-lampiran/glosarium.md#event-replay), dan [incremental hydration](../../05-lampiran/glosarium.md#incremental-hydration) (`@defer (hydrate on ...)`) menjaga interaksi awal tetap responsif bagi metrik [INP](../../05-lampiran/glosarium.md#inp) dan [LCP](../../05-lampiran/glosarium.md#lcp). Namun, seluruh isi `TransferState` tetap terbaca mentah di tag `<script>` pada source code HTML.

```mermaid
flowchart LR
    U["Browser Pengguna"] --> R["React 19.3 + Vite 8 (SPA CSR)"]
    U --> N["Next.js 16.5 (App Router + RSC)"]
    U --> A["Angular 22 (Hybrid SSR + Zoneless)"]
    R --> RB["Edge / Nginx Nonce + BFF Eksternal"]
    N --> NB["proxy.ts Nonce + DAL server-only"]
    A --> AB["CSP_NONCE + TransferState + Event Replay"]
    RB --> API["Backend API & Audit Store Append-Only"]
    NB --> API
    AB --> API
```

| Dimensi | React 19.3 + Vite 8 (CSR) | Next.js 16.5 (App Router) | Angular 22 (Hybrid SSR) |
|---|---|---|---|
| **Trust boundary** | Terpisah: aset statis CDN dan BFF eksternal. | Menyatu: `proxy.ts`, Server Component, DAL, Client Island. | Per route via `@angular/ssr` bersama BFF/API gateway. |
| **Sesi aman** | Cookie `HttpOnly; Secure; SameSite` via BFF + PKCE. | Cookie `HttpOnly` dicek di `proxy.ts`, diverifikasi ulang di DAL. | Cookie `HttpOnly` + `withXsrfConfiguration` (`X-XSRF-TOKEN`). |
| **CSP Nonce** | Di-inject reverse proxy/edge ke `index.html`. | Di-generate di `proxy.ts`, dibaca Server Component. | Token DI `CSP_NONCE` + header di server SSR/proxy. |
| **Sanitasi HTML** | JSX auto-escape; [DOMPurify](../../05-lampiran/glosarium.md#dompurify) untuk HTML dinamis. | Auto-escape; hindari HTML mentah dari server. | Auto-escape; [DomSanitizer](../../05-lampiran/glosarium.md#dom-sanitizer) + [Trusted Types](../../05-lampiran/glosarium.md#trusted-types). |
| **Risiko serialisasi** | Minimal (hanya API JSON setelah boot). | Tinggi bila entitas utuh masuk flight payload RSC. | Tinggi bila respons sensitif masuk `TransferState`. |
| **UX hydration** | Tidak ada hydration SSR. | Streaming `Suspense`; jaga dari [hydration mismatch](../../05-lampiran/glosarium.md#hydration-mismatch). | Non-destructive, event replay, dan `@defer` hydration. |

Secara objektif, React + Vite memberi isolasi risiko paling sederhana karena tidak me-render HTML privat di server. Next.js 16 mengoptimalkan pengiriman JavaScript dan BFF terintegrasi, tetapi menuntut disiplin batas `"use client"`/`"use server"` serta kehati-hatian terhadap cache data bersama antar-pengguna. Angular 22 menyediakan guardrail keamanan native paling lengkap (token DI `CSP_NONCE`, XSRF helper, `DomSanitizer`, dan integrasi Trusted Types), dengan catatan tim harus disiplin mengendalikan cache `TransferState`, header `Cache-Control` pada server `@angular/ssr`, serta batas otorisasi saat menggabungkan route prerendered dengan route dinamis.

Dari sisi performa vs keamanan, ketiga framework juga menghadapi ketegangan yang sama pada caching. Respons HTML statis yang sama untuk semua pengguna dapat disimpan lama di CDN sehingga TTFB rendah. Begitu halaman memerlukan cookie sesi privat atau header CSP nonce per-request, salinan HTML tersebut menjadi unik per permintaan dan tidak boleh dibagi lewat cache publik bersama. Karena itu, arsitek frontend wajib memisahkan dengan tegas route katalog publik dari route terautentikasi yang sensitif sejak tahap desain routing.

### Autentikasi BFF, secret fail-closed, dan validasi origin penuh

Pada ketiga stack, menyimpan token akses dan refresh token di server ([BFF](../../05-lampiran/glosarium.md#bff)) dengan session cookie `HttpOnly`, `Secure`, dan `SameSite=Lax` (atau `Strict` untuk portal perbankan) jauh lebih aman dibanding [Web Storage](../../05-lampiran/glosarium.md#web-storage) (`localStorage`/`sessionStorage`), yang langsung terbuka bagi pencurian lewat satu celah XSS.

Integritas cookie sesi bergantung pada secret signing/enkripsi di server. Aturan wajibnya adalah fail-closed: di luar environment `development` dan `test`, server harus melempar error fatal saat startup jika secret sesi kosong atau terlalu pendek. Fallback hard-coded seperti `process.env.SESSION_SECRET ?? 'dev-secret'` membuat container tetap menyala dengan secret lemah ketika salah konfigurasi di staging atau production.

Selain itu, interceptor dan handler auth/CSRF wajib memeriksa allowlist memakai **origin penuh** (`skema + host + port`, lewat `new URL(candidate).origin`), bukan sekadar `host` atau wildcard `*`. Pengecekan `host` saja maupun `.includes()` rawan terhadap downgrade `http://`, port liar, dan domain suffix spoofing seperti `console.antrerapi.test.attacker.test`. Pada Angular `HttpClient` interceptor, URL keluar juga wajib di-parse terhadap `window.location.origin` agar URL protocol-relative (`//evil.test/api`) tidak menerima token CSRF.

```ts
// Pseudo-code, tidak untuk dijalankan
const ALLOWED_ORIGINS = new Set<string>([
  'https://console.antrerapi.test',
  'https://admin.antrerapi.test',
]);

export function resolveSessionSecret(env: Record<string, string | undefined>): string {
  const secret = env.SESSION_SECRET?.trim();
  const mode = env.NODE_ENV ?? 'production';

  if (secret && secret.length >= 32) return secret;
  if (mode === 'development' || mode === 'test') {
    return 'local-only-ephemeral-dev-secret-change-in-prod';
  }
  throw new Error('SESSION_SECRET wajib >= 32 karakter di luar development/test.');
}

export function isAllowedFullOrigin(candidate: string | null | undefined): boolean {
  if (!candidate) return false;
  try {
    return ALLOWED_ORIGINS.has(new URL(candidate).origin); // skema + host + port
  } catch {
    return false;
  }
}
```

### CORS, CSRF, dan batasan kebijakan browser

Banyak tim masih menyamakan [CORS](../../05-lampiran/glosarium.md#cors) dengan kontrol keamanan API. Sesuai [MDN CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS), CORS hanyalah kebijakan **di sisi browser** yang melonggarkan [SOP](../../05-lampiran/glosarium.md#sop) agar JavaScript dari origin tertentu diizinkan membaca respons lintas origin. CORS **bukan** autentikasi, **bukan** otorisasi, dan **bukan** rate limit API. Klien non-browser seperti `curl` atau script dapat memalsukan header `Origin` sesuka hati tanpa pernah dibatasi CORS.

Untuk mencegah [CSRF](../../05-lampiran/glosarium.md#csrf), gunakan pertahanan berlapis: cookie `SameSite=Lax`/`Strict`, validasi `parsed.origin` penuh pada header `Origin`/`Referer` di server, dan token anti-CSRF (`X-XSRF-TOKEN` di Angular atau token terikat sesi pada BFF React/Next.js). Jika `Access-Control-Allow-Origin` dipantulkan dinamis dari allowlist, sertakan [Vary](../../05-lampiran/glosarium.md#vary-header) (`Vary: Origin`) agar respons tidak salah di-cache lintas origin oleh CDN.

```mermaid
sequenceDiagram
    participant B as Browser
    participant P as "Edge / proxy.ts / BFF"
    participant A as "Backend API"
    B->>P: "POST /api/transfers (Cookie + Origin + X-XSRF-TOKEN)"
    P->>P: "Validasi parsed.origin + CSRF + session secret"
    alt "Tidak sah"
        P-->>B: "403 Forbidden"
    else "Sah"
        P->>A: "Forward + konteks user terverifikasi"
        A->>A: "Cek RBAC/ABAC + Rate Limit + Audit append-only"
        A-->>P: "200 OK (DTO terproyeksi)"
        P-->>B: "200 OK + Vary: Origin + CSP Nonce"
    end
```

### XSS, Trusted Types, dan CSP nonce ketat

JSX di React/Next.js dan interpolasi `{{ ... }}` di Angular melakukan auto-escape teks secara default. Celah [XSS](../../05-lampiran/glosarium.md#xss) biasanya lahir dari pintu darurat seperti `dangerouslySetInnerHTML`, `bypassSecurityTrustHtml`, atau URL berskema `javascript:`.

Pertahanan berlapis terdiri dari tiga tingkat. Pertama, sanitasi allowlist menggunakan [DOMPurify](../../05-lampiran/glosarium.md#dompurify) (React/Next.js) atau [DomSanitizer](../../05-lampiran/glosarium.md#dom-sanitizer) (Angular). Kedua, [Trusted Types](../../05-lampiran/glosarium.md#trusted-types) (`require-trusted-types-for 'script'`) yang memblokir penugasan string mentah ke DOM sink seperti `innerHTML`; Angular memiliki dukungan bawaan paling matang, sedangkan React/Next.js mendaftarkan policy pembungkus DOMPurify saat boot. Ketiga, [CSP](../../05-lampiran/glosarium.md#csp) ketat memakai cryptographic nonce per-request pada **`script-src` DAN `style-src` tanpa `'unsafe-inline'`**. Mengapa `style-src` tidak boleh dibiarkan longgar? Karena injeksi CSS tetap dapat mengekstrak atribut input sensitif atau memicu UI redressing tombol transaksi.

Meski demikian, kita perlu jujur soal **trade-off style inline pihak ketiga**. Library UI seperti popover/tooltip, chart wrapper, CSS-in-JS runtime lama, dan widget pembayaran sering menyuntikkan `<style>` atau atribut `style="..."` dinamis tanpa menerima nonce. Untuk menanganinya tanpa membuka `'unsafe-inline'` global:

1. Utamakan CSS build-time statis (Tailwind CSS 4 atau AOT stylesheet Angular) yang dimuat dari file `'self'`.
2. Teruskan nonce ke jalur resmi framework (`CSP_NONCE` pada Angular, header nonce di Next.js, substitusi placeholder `index.html` oleh proxy di React SPA).
3. Jalankan `Content-Security-Policy-Report-Only` di staging untuk menginventarisasi pelanggaran, lalu isolasi atau ganti library yang tak kompatibel; pakai hash SHA-256 spesifik hanya bila benar-benar terpaksa untuk blok statis.

Catatan penting: HTML ber-nonce tidak boleh di-cache publik bersama di CDN karena tiap request wajib mendapat nonce baru. Di Next.js 16, membaca header nonce di Server Component otomatis membuat route menjadi dinamis—sebuah trade-off langsung terhadap static caching/ISR.

### Risiko kebocoran pada payload serialisasi SSR, RSC, dan TransferState

Sensor visual seperti `maskNik()` di UI tidak mencegah kebocoran bila data asli ikut ter-serialize ke HTML. Pada Next.js 16, seluruh props dari Server Component ke Client Component ditulis ke stream React Flight. Pada Angular 22 SSR, respons HTTP yang di-cache oleh `withHttpTransferCacheOptions` atau `TransferState` ditanam dalam tag `<script type="application/json">`.

```ts
// Pseudo-code, tidak untuk dijalankan
// Salah: kirim entitas penuh melewati batas server-to-client
// Next.js RSC -> <ProfileIsland user={fullUserEntity} />
// Angular SSR -> transferState.set(USER_KEY, fullUserEntity)

// Benar: proyeksikan DTO aman di server sebelum serialisasi
export function toSafeCustomerSummary(raw: FullCustomerRecord) {
  return {
    id: raw.id,
    displayName: raw.fullName,
    maskedNik: maskNikServerSide(raw.nik),
    tierLabel: raw.membershipTier,
  };
}
```

Ini menegaskan prinsip kepatuhan [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022): **masking tampilan dan log audit UI in-memory bukan bukti kepatuhan hukum penuh**. Otorisasi pengungkapan PII dan persistensi audit trail append-only wajib berlangsung di server sebelum data asli pernah dikirim ke browser.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** `proxy.ts` di Next.js serta route guard di Angular dan React Router hanyalah optimasi UX, **bukan** batas otorisasi final. Setiap Route Handler, Server Action, dan endpoint BFF wajib memverifikasi ulang cookie sesi, `RBAC`/`ABAC`, skema input, dan `parsed.origin` sebelum menyentuh database, serta gagal tertutup (fail-closed) bila secret sesi hilang atau lemah.

- **CSP nonce terpusat:** Generate nonce minimal 128-bit dengan CSPRNG pada setiap request HTML untuk `script-src` dan `style-src` tanpa `'unsafe-inline'`, dilengkapi `object-src 'none'`, `base-uri 'self'`, dan `frame-ancestors 'none'`.
- **Allowlist origin penuh:** Simpan format lengkap `skema + host + port`; larang wildcard `*` bersama `credentials` dan wajib sertakan `Vary: Origin`.
- **Validasi env fail-closed:** Periksa `SESSION_SECRET` dan allowlist origin memakai skema Zod saat boot; hentikan proses jika environment di luar `development`/`test` gagal memenuhi syarat.
- **DTO projection wajib:** Gunakan modul `"server-only"` (DAL) di Next.js dan kecualikan endpoint ber-PII dari cache `TransferState` Angular atau proyeksikan field ter-mask di BFF.
- **Redaksi PII di observabilitas:** Saring NIK, NPWP, dan token pada `ErrorBoundary`, `error.tsx`, global `ErrorHandler`, serta exporter OpenTelemetry/RUM.
- **Audit trail server-side:** Pisahkan masking visual dari fitur *reveal PII*. Setiap permintaan data asli wajib melalui endpoint server berotorisasi dengan pencatatan audit trail append-only.

| Aspek | React 19.3 + Vite 8 | Next.js 16.5 (App Router) | Angular 22 (Hybrid SSR) |
|---|---|---|---|
| **Secret fail-closed** | Startup BFF eksternal. | Bootstrap server / DAL. | Startup `@angular/ssr` / BFF. |
| **Origin penuh CSRF** | Middleware BFF. | `proxy.ts` + handler mutasi. | `HttpInterceptorFn` + BFF. |
| **Nonce `style-src`** | Reverse proxy/edge. | Header dari `proxy.ts`. | Token DI `CSP_NONCE`. |
| **Audit *reveal PII*** | Endpoint `/reveal` BFF. | Server Action/Route Handler. | Endpoint `/reveal` backend. |
| **Cache HTML ber-nonce** | `no-store` di proxy. | Dinamis otomatis + `no-store`. | `private, no-store` di SSR. |

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Celah keamanan lintas framework jarang datang dari ketidaktahuan nama serangan, melainkan dari rasa aman palsu: secret default "sementara", filter `host` yang lolos di staging, masking UI yang disangka bukti kepatuhan regulasi, dan entitas utuh yang bocor di payload SSR.

### 1. Fallback secret sesi hard-coded di luar development

Keputusan yang salah adalah menulis `process.env.SESSION_SECRET || 'rahasia-dev'` agar container tetap naik ketika konfigurasi secret manager di lingkungan baru belum lengkap. **Akibatnya:** salah konfigurasi di staging atau production berjalan senyap dengan status healthcheck `200 OK`, sementara siapa pun yang menebak string fallback atau memiliki akses baca repository dapat memalsukan signature cookie sesi dan mengambil alih akun admin. **Pendekatan benar:** terapkan perilaku fail-closed—izinkan fallback lokal hanya saat `NODE_ENV` bernilai `development` atau `test`, dan lempar error fatal saat startup pada environment lain agar deployment gagal cepat.

### 2. Allowlist origin memakai `host` saja, `.includes()`, atau wildcard `*`

Keputusan yang salah adalah mengecek `origin.includes('nusamarket.test')`, membandingkan `hostname` tanpa skema serta port, atau memasang `Access-Control-Allow-Origin: *` bersamaan dengan kredensial untuk membungkam error CORS saat pengembangan lintas subdomain. **Akibatnya:** downgrade HTTP, port liar, dan domain suffix spoofing (`https://nusamarket.test.evil.com`) lolos dari interceptor maupun handler CSRF, sementara CORS longgar sering memberi rasa aman palsu padahal klien non-browser bebas memalsukan header `Origin`. **Pendekatan benar:** parse URL memakai `new URL(candidate)` dan cocokkan `parsed.origin` secara eksak terhadap `Set<string>` origin penuh (`skema + host + port`), disertai `Vary: Origin`, autentikasi sesi, otorisasi `RBAC`/`ABAC`, dan rate limiting di server API.

### 3. Menganggap masking UI dan log in-memory memenuhi UU PDP

Keputusan yang salah adalah menerima NIK atau NPWP mentah ke state React, Signal Angular, atau RSC flight payload lalu memformatnya dengan `MaskNikPipe` atau helper JSX sembari menyimpan riwayat klik "Tampilkan NIK" ke array JavaScript lokal. **Akibatnya:** data pribadi sensitif tetap terekspos di tab Network, source code HTML SSR, dan memori browser, sementara jejak audit in-memory hilang saat tab ditutup atau dapat diubah dari DevTools. **Pendekatan benar:** sesuai [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022), kirim data ter-mask dari server sejak awal dan lakukan otorisasi pengungkapan PII beserta pencatatan audit trail append-only secara server-side sebelum nilai asli dikembalikan ke client.

### 4. Mengirim entitas domain utuh ke SSR/RSC/TransferState dan membuka `'unsafe-inline'`

Keputusan yang salah adalah meneruskan objek `user` atau `customer` utuh dari Server Component ke Client Component atau membiarkannya di-cache oleh `withHttpTransferCacheOptions` ke `TransferState` Angular, sekaligus menambahkan `'unsafe-inline'` pada `style-src` demi membungkam error satu widget chart pihak ketiga. **Akibatnya:** kolom internal dan PII terbaca langsung dari tag `<script>` pada HTML sumber, sedangkan `'unsafe-inline'` membuka ruang serangan CSS exfiltration serta UI redressing di seluruh halaman. **Pendekatan benar:** terapkan proyeksi DTO minimal di server, audit pelanggaran memakai `Content-Security-Policy-Report-Only`, gunakan `CSP_NONCE` atau CSS build-time statis, dan isolasi atau ganti library pihak ketiga yang tidak mendukung nonce.

---

## Di dunia nyata

- **AntreRapi Console (React 19.3 + Vite 8 + TypeScript 7.0 strict, `PT Antre Rapi Nusantara`, `*.antrerapi.test`):** Karena berjalan sebagai SPA CSR murni di belakang reverse proxy dan BFF eksternal, risiko kebocoran HTML SSR tereliminasi. BFF mengelola OAuth 2.0 + PKCE dan cookie `HttpOnly; SameSite=Lax` dengan validasi `SESSION_SECRET` fail-closed. Proxy menyuntikkan nonce ketat untuk `script-src` dan `style-src`, catatan layanan HTML dibersihkan dengan [DOMPurify](../../05-lampiran/glosarium.md#dompurify), dan allowlist CORS/CSRF hanya menerima origin penuh subdomain tenant terdaftar.
- **NusaMarket (Next.js 16.5 App Router + React 19.3 + TypeScript 7.0 strict, `PT Nusa Niaga Digital`, `*.nusamarket.test`):** `proxy.ts` menghasilkan nonce per-request untuk halaman dinamis, menolak mutasi lintas origin gagal validasi `parsed.origin`, dan menjalankan redirect optimistik. Otorisasi ulang merchant (`RBAC`/`ABAC`), validasi Zod, serta proyeksi DTO aman berjalan di DAL `"server-only"` dan tiap Server Action. Widget pihak ketiga diuji lebih dulu lewat `Report-Only` agar `style-src` tetap tanpa `'unsafe-inline'`.
- **FinCore Portal (Angular 22 Standalone, Signals, Zoneless, `OnPush` default + TypeScript 6.0 strict, `Bank Nusantara Digital`, `*.fincore.test`):** Mengombinasikan `provideClientHydration(withEventReplay(), withIncrementalHydration())`, `CSP_NONCE`, `withXsrfConfiguration`, interceptor origin penuh, serta `DomSanitizer` + Trusted Types. Data ber-NIK di-mask di DTO backend dan dikecualikan dari cache `TransferState`. Pengungkapan NIK oleh `CHECKER` wajib melewati endpoint backend `/reveal` yang menulis audit trail append-only sesuai [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022), sementara `MaskNikPipe` hanya mengamankan tampilan visual.

Bagi tim engineering di Indonesia, tantangan terberat sering berada pada transisi lokal (HTTP), staging (domain sementara), dan audit pentest/legal sebelum rilis. Praktik yang efektif adalah mengelola header CSP dan allowlist origin sebagai kontrak bersama di Terraform/Helm, memasang uji E2E Playwright yang memeriksa ketiadaan `'unsafe-inline'` serta PII mentah di source HTML SSR, dan menyelaraskan dengan tim produk sejak awal bahwa fitur *reveal PII* membutuhkan endpoint audit server-side.

---

## Latihan

1. **`[Dasar]` Audit header CSP dan payload HTML SSR:** Periksa satu halaman profil atau dasbor (React SPA, Next.js App Router, atau Angular SSR) lewat `curl -i` atau tab Network (`Doc`). Identifikasi keberadaan nonce di `script-src`/`style-src` dan field sensitif yang ikut ter-serialize ke HTML sebelum JavaScript berjalan.
   - *Kriteria selesai:* Tersedia laporan singkat memuat status CSP (termasuk ada/tidaknya `'unsafe-inline'`), minimal dua perbandingan field aman vs berisiko, dan rancangan DTO ter-mask.

2. **`[Menengah]` Modul validator fail-closed dan origin penuh:** Buat modul TypeScript strict berisi `loadSecurityConfig(env)` (fail-closed di luar `development`/`test`) dan `verifyRequestOrigin(originHeader, allowlist)` berbasis `parsed.origin`. Uji memakai Vitest untuk secret kosong/pendek, downgrade `http://`, port berbeda, suffix spoofing, dan wildcard `*`.
   - *Kriteria selesai:* Semua unit test lulus tanpa `any`, secret hilang di `production` melempar error, dan seluruh origin spoofing ditolak.

3. **`[Menengah]` Audit `style-src` nonce dengan Report-Only:** Aktifkan `Content-Security-Policy-Report-Only` tanpa `'unsafe-inline'` pada satu aplikasi uji yang memakai library UI atau chart pihak ketiga. Catat seluruh pelanggaran saat berinteraksi dengan modal, tooltip, dropdown, dan tabel.
   - *Kriteria selesai:* Tersedia tabel remediasi berisi pemicu, jenis pelanggaran (`<style>` vs atribut `style`), dampak visual, dan solusi tanpa membuka `'unsafe-inline'` global.

4. **`[Tantangan]` ADR alur *reveal PII* lintas tiga ekosistem:** Tulis satu [ADR](../../05-lampiran/glosarium.md#adr) (1–2 halaman) untuk fitur "Buka NIK" pada 50.000 pengguna aktif harian (pilih AntreRapi Console, NusaMarket, atau FinCore Portal). Bandingkan BFF eksternal, `proxy.ts` + DAL/Server Action, dan Angular Hybrid SSR beserta strategi CSP nonce, CORS/CSRF origin penuh, caching CDN, serta pemisahan masking UI dari audit trail append-only server-side.
   - *Kriteria selesai:* ADR memuat Konteks, Opsi (ketiga stack), Keputusan, Trade-off, dan Checklist Audit CI/pentest yang dapat diverifikasi.

---

## Ringkasan

- Model rendering menentukan permukaan serangan: React SPA (CSR) meminimalkan risiko payload HTML SSR, Next.js 16 (RSC) menuntut disiplin batas Server/Client Component dan Server Actions, sedangkan Angular 22 (Hybrid SSR) memiliki guardrail bawaan tetapi perlu kontrol ketat `TransferState`.
- Simpan sesi di [HttpOnly cookie](../../05-lampiran/glosarium.md#httponly-cookie) melalui [BFF](../../05-lampiran/glosarium.md#bff) dengan secret sesi wajib fail-closed di luar `development`/`test`.
- Validasi CSRF/CORS interceptor dan handler memakai **origin penuh** (`skema + host + port`, `parsed.origin`), bukan sekadar `host` atau wildcard `*`, disertai `Vary: Origin`.
- [CORS](../../05-lampiran/glosarium.md#cors) hanya kebijakan browser untuk melonggarkan SOP—bukan autentikasi, otorisasi, atau rate limit API.
- Terapkan CSP nonce kriptografis pada `script-src` **dan** `style-src` tanpa `'unsafe-inline'`, memakai `Report-Only` dan CSS build-time untuk mengelola trade-off library pihak ketiga.
- Proyeksikan DTO minimal yang sudah ter-mask di server sebelum data masuk payload RSC atau `TransferState`.
- Masking UI dan log in-memory bukan bukti kepatuhan [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022); otorisasi *reveal PII* dan audit trail append-only wajib dilakukan server-side.

---

## Referensi resmi

- [React Docs: Security & `dangerouslySetInnerHTML`](https://react.dev/reference/react-dom/components/common#dangerously-setting-the-inner-html)
- [Next.js Docs: Data Security Guide](https://nextjs.org/docs/app/guides/data-security)
- [Next.js Docs: Content Security Policy (CSP)](https://nextjs.org/docs/app/guides/content-security-policy)
- [Angular Docs: Security Best Practices](https://angular.dev/best-practices/security)
- [Angular Docs: Hydration & Event Replay](https://angular.dev/guide/hydration)
- [MDN Web Docs: Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)
- [MDN Web Docs: Content Security Policy (CSP)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
- [web.dev: Mitigate XSS with Trusted Types](https://web.dev/articles/trusted-types)
- [OWASP Cross-Site Scripting Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- [OWASP Cross-Site Request Forgery Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (JDIH BPK)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

---

**Navigasi:** [← P05 · Forms, Validasi & State Management](../P05-forms-validasi-dan-state-management/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P07 · Testing, DX & Build Toolchain →](../P07-testing-dx-dan-build-toolchain/README.md)
