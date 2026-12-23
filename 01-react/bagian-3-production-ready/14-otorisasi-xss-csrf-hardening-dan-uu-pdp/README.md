# Modul 14 · Otorisasi, XSS/CSRF hardening & UU PDP

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 13 · Autentikasi & manajemen sesi browser](../13-autentikasi-dan-manajemen-sesi-browser/README.md), [RBAC](../../../05-lampiran/glosarium.md#rbac), [XSS](../../../05-lampiran/glosarium.md#xss), [CSP](../../../05-lampiran/glosarium.md#csp), [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp), Node.js `>= 26`, dan pnpm `>= 10`

Setelah autentikasi di Modul 13 memastikan identitas operator konsol **AntreRapi** (`PT Antre Rapi Nusantara`), lapisan pertahanan berikutnya adalah **otorisasi**, mitigasi injeksi skrip (**XSS**), pemalsuan permintaan lintas situs (**CSRF**), serta perlindungan teknis data pribadi pelanggan dalam konteks **UU No. 27 Tahun 2022 (UU PDP)**. Menyembunyikan tombol di UI React **bukan** batas keamanan apabila API backend tidak memverifikasi ulang hak akses dan konteks tenant, sementara satu kolom catatan pelanggan yang di-render dengan `dangerouslySetInnerHTML` tanpa sanitasi sudah cukup untuk membajak sesi operator yang sedang aktif.

Modul ini membedah model **RBAC + ABAC** di sisi UI sebagai peningkatan UX sekaligus menggarisbawahi peran otorisasi dan audit trail server-side, sanitasi HTML memakai [DOMPurify](../../../05-lampiran/glosarium.md#dompurify), perkuatan browser dengan **Content Security Policy (CSP) Level 3** dan [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types), proteksi [CSRF](../../../05-lampiran/glosarium.md#csrf) pada arsitektur [BFF](../../../05-lampiran/glosarium.md#bff) berbasis cookie, serta masking PII (`BR-05`) untuk NIK, nomor telepon, omzet, dan redaksi payload telemetri.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Merancang policy evaluator **RBAC + ABAC** (`canPerformAction` dan `getVisibleMenuItems`) yang memeriksa peran (`STAFF`, `ADMIN`, `OWNER`) sekaligus kecocokan `tenantSlug` (`BR-01`) dengan memisahkan batas UX browser dari otorisasi mutlak di server.
2. Menganalisis risiko injeksi HTML pada React dan menerapkan sanitasi allowlist menggunakan **DOMPurify** lengkap dengan cabang **Trusted Types** sebelum HTML masuk ke DOM.
3. Menyusun builder header **CSP Level 3** berbasis `nonce` tervalidasi (`buildStrictCspHeader`) untuk menutup jalur eksekusi skrip liar, penyematan `<iframe>` clickjacking, dan injeksi header.
4. Mengimplementasikan helper pembacaan cookie `XSRF-TOKEN` dan penyusunan header `X-CSRF-Token` (`readCookieValue` dan `createCsrfHeaders`) untuk melindungi mutasi ke BFF berbasis cookie.
5. Menerapkan masking data pribadi berbasis peran (`maskNik`, `maskPhone`, `maskBalance`) dan redaksi log audit client (`redactAuditPayload`) sesuai aturan `BR-05`, serta menjelaskan batas kontrol frontend terhadap kewajiban hukum [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022).
6. Menguji policy akses, sanitasi DOMPurify nyata pada lingkungan `jsdom`, validasi CSP/CSRF, dan perilaku masking UI menggunakan Vitest 5 dan Testing Library.

---

## Konsep

### Masalah yang diselesaikan

Pada SaaS multi-tenant seperti **AntreRapi**, celah keamanan production kerap lahir karena batas tanggung jawab antara browser, BFF, dan backend kabur. Ada empat risiko utama yang langsung menyentuh kode frontend:

1. **Kebingungan visibilitas UI vs otorisasi data.** Pemeriksaan `if (role === 'OWNER')` di React tidak pernah mengunci endpoint API. Pengguna dengan DevTools dapat memodifikasi state lokal, memanggil endpoint langsung, atau menukar konteks tenant menjadi `klinik-sehat.antrerapi.test` saat login sebagai `OWNER` di `salon-melati.antrerapi.test` (`BR-01`).
2. **Injeksi skrip melalui rich text.** Catatan pelanggan (misalnya alergi parfum atau preferensi staf) yang disuntikkan ke `dangerouslySetInnerHTML` tanpa sanitasi memungkinkan payload `<img src=x onerror=...>` dieksekusi di origin konsol resepsionis.
3. **Mutasi lintas situs berbasis cookie.** Cookie `HttpOnly` melindungi token dari `localStorage`, tetapi browser otomatis melampirkannya pada request lintas situs. Tanpa proteksi **CSRF**, endpoint mutasi tetap rentan disalahgunakan tab berbahaya.
4. **Paparan PII di UI, jaringan, dan log.** Masking visual `BR-05` tidak mencegah kebocoran bila backend mengirim NIK mentah ke `STAFF` atau bila logger browser mengirim data pelanggan ke error tracker. Lebih dari itu, masking frontend tidak otomatis memenuhi kewajiban hukum **UU PDP**.

```mermaid
flowchart LR
    A["Request / Sesi Operator"] --> B["React UI Gate (RBAC + ABAC UX)"]
    A --> C["Catatan HTML Eksternal"]
    C --> D["DOMPurify (Allowlist Tag)"]
    D --> E["CSP Level 3 + Trusted Types (Browser Gate)"]
    B --> F["Mutasi ke BFF (Header X-CSRF-Token + Cookie)"]
    E --> F
    F --> G["Backend Enforcement (Role + Tenant + DTO Projection)"]
    G --> H["Audit Trail Server-Side & Retensi UU PDP"]
    I["Data PII (NIK / Telepon / Omzet)"] --> J["Masking UI & Redaksi Telemetri (BR-05)"]
    J --> H
```

Diagram ini menegaskan prinsip **defense-in-depth**: tiap lapisan memiliki peran spesifik, dan tidak ada satu kontrol client pun yang diasumsikan kebal sendirian.

### Model otorisasi berlapis: RBAC + ABAC di UI vs enforcement server-side

Autentikasi menjawab *siapa* operator yang login; otorisasi menjawab *aksi apa* yang boleh ia jalankan terhadap *resource mana*. Pada aplikasi single-tenant, [RBAC](../../../05-lampiran/glosarium.md#rbac) murni (`STAFF`, `ADMIN`, `OWNER`) sering terasa memadai. Namun di sistem multi-tenant, RBAC tanpa atribut konteks membuka celah **horizontal privilege escalation**: seorang `OWNER` di `salon-melati.antrerapi.test` tidak boleh mengakses jadwal, saldo, atau pelanggan `klinik-sehat.antrerapi.test`. Karena itu [ABAC](../../../05-lampiran/glosarium.md#abac) melengkapi RBAC dengan mengevaluasi atribut seperti `tenantSlug` (`BR-01`), kepemilikan cabang, atau status booking.

Pisahkan dua peran berikut secara tegas:

- **UI gate (UX di React):** fungsi murni `canPerformAction` dan `getVisibleMenuItems` menyembunyikan menu yang tidak relevan dan mencegah error `403` berulang. Seluruh evaluator wajib bersifat **fail-closed**: `tenantSlug` kosong setelah `.trim()`, ketidakcocokan tenant, atau role tak dikenal harus mengembalikan `false`.
- **Security boundary (server-side):** setiap endpoint BFF/backend wajib memverifikasi ulang klaim sesi, peran, dan kepemilikan `tenantSlug` langsung terhadap record database—tidak pernah mempercayai parameter client semata—lalu mengembalikan `403`/`404` (`Problem Details` RFC 9457) saat ditolak.

Jangan anggap matriks permission di bundle JavaScript sebagai rahasia; siapa pun dapat membacanya di browser. Selain itu, setiap kali operator berpindah tenant (`BR-01`), bersihkan cache [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query) dan isolasi kunci cache dengan [query key factory](../../../05-lampiran/glosarium.md#query-key-factory) berbasis `tenantSlug`.

### Cara kerja XSS, sanitasi DOMPurify, dan bahaya mXSS

Sanitasi manual berbasis regex selalu gagal menghadapi [XSS](../../../05-lampiran/glosarium.md#xss) karena parser HTML5 browser sangat toleran terhadap markup rusak. Menghapus `<script>` mudah ditembus oleh `<img src=x onerror=...>`, `<svg onload=...>`, variasi casing, entitas HTML tersandi, maupun **mutation XSS (mXSS)** ketika markup berubah menjadi berbahaya saat di-parse ulang di namespace `<svg>` atau `<math>`.

Secara default, React melakukan output encoding otomatis pada JSX (`<p>{customerNote}</p>`), sehingga teks masuk sebagai text node literal. Celah terbuka ketika produk memerlukan rich text lalu developer memakai `dangerouslySetInnerHTML`. Di sinilah [DOMPurify](../../../05-lampiran/glosarium.md#dompurify) bekerja menggunakan **DOM parser asli browser**:

1. Mem-parse HTML kotor ke dokumen terisolasi agar browser menormalkan entitas dan pohon DOM secara akurat.
2. Memfilter setiap node dan atribut terhadap **allowlist** ketat (`ALLOWED_TAGS` terbatas dan `ALLOWED_ATTR: []`), membuang `<script>`, inline event handler (`onerror`, `onclick`), gaya inline, dan skema `javascript:`.
3. Men-serialize ulang pohon DOM bersih menjadi HTML string atau objek `TrustedHTML` jika didukung browser.

Karena DOMPurify bergantung pada `DOMParser` dan `<template>` HTML penuh, pengujian Vitest untuk modul sanitasi **wajib** memakai `environment: 'jsdom'`, bukan `happy-dom` atau `node` murni.

### Pertahanan browser: CSP Level 3, nonce dinamis, dan Trusted Types

Bila suatu hari ada developer melewati DOMPurify atau library pihak ketiga menulis ke `innerHTML`, [CSP](../../../05-lampiran/glosarium.md#csp) Level 3 dan [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types) menjadi jaring pengaman di level browser:

- `default-src 'self'` dan `connect-src 'self' https://api.antrerapi.test`: membatasi sumber aset serta tujuan `fetch`/SSE/WebSocket agar data tidak bisa dieksfiltrasi ke domain asing.
- `script-src 'self' 'nonce-...'`: melarang inline script acak dan `eval()`; hanya skrip dengan `nonce` kriptografis cocok yang boleh dieksekusi.
- `object-src 'none'` dan `base-uri 'none'`: menutup plugin objek warisan dan mencegah pembelokan URL relatif via injeksi `<base>`.
- `frame-ancestors 'none'`: memblokir penyematan `<iframe>` lintas situs untuk mencegah **clickjacking**.
- `trusted-types dompurify` dan `require-trusted-types-for 'script'`: menolak penyisipan `string` mentah ke DOM sink (`innerHTML`, `document.write`) kecuali berupa `TrustedHTML` dari policy `dompurify`.

Untuk aplikasi Vite SPA, nonce **wajib** di-generate ulang tiap HTTP response di reverse proxy/edge (bukan hardcoded di `index.html`) dan divalidasi dengan regex (`^[A-Za-z0-9+/=_-]{8,}$`) guna mencegah **HTTP header injection**. Saat rollout production, mulai dari `Content-Security-Policy-Report-Only` untuk menangkap pelanggaran tanpa memutus operasional, baru aktifkan mode enforce.

Perhatikan juga perbedaan cakupan perlindungan antara `script-src`, `connect-src`, dan Trusted Types. `script-src` memutus eksekusi kode berbahaya yang masuk sebagai skrip inline baru, `connect-src` membatasi tujuan eksfiltrasi data bila skrip entah bagaimana sudah berjalan, sedangkan Trusted Types menutup jalur injeksi di API DOM client seperti `innerHTML` dan `document.write`. Karena browser tertentu di perangkat lawas mungkin belum mendukung Trusted Types secara penuh, sanitasi eksplisit dengan DOMPurify di level komponen tetap wajib dijalankan dan tidak boleh dilepas.

### Proteksi CSRF pada arsitektur BFF berbasis cookie

Saat sesi login disimpan di [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie), XSS tidak dapat membaca kredensial via `document.cookie`, tetapi situs lain dapat memicu request mutasi yang otomatis membawa cookie sesi aktif ([CSRF](../../../05-lampiran/glosarium.md#csrf)). Terapkan tiga lapis pertahanan sekaligus:

1. **[SameSite cookie](../../../05-lampiran/glosarium.md#samesite-cookie) (`Lax`/`Strict`) + `Secure` + `HttpOnly`:** menahan pengiriman cookie sesi pada request mutasi lintas situs di browser modern.
2. **Double-Submit Cookie (`XSRF-TOKEN` → `X-CSRF-Token`):** BFF menerbitkan cookie anti-CSRF non-`HttpOnly` berisi token acak. Aplikasi React pada origin yang sama membacanya lalu mengirimkannya di header custom `X-CSRF-Token`. Situs luar terhalang [Same-Origin Policy (SOP)](../../../05-lampiran/glosarium.md#sop) untuk membaca cookie itu dan terhalang [preflight request](../../../05-lampiran/glosarium.md#preflight-request) [CORS](../../../05-lampiran/glosarium.md#cors) untuk menyisipkan header custom.
3. **Verifikasi server-side:** BFF memeriksa kecocokan `X-CSRF-Token` secara constant-time serta memvalidasi header `Origin` atau `Sec-Fetch-Site`.

| Mekanisme | Apa yang dilindungi | Celah bila dipakai sendirian |
|---|---|---|
| Cookie `HttpOnly` | Mencegah `document.cookie` membaca token sesi saat XSS terjadi. | Tidak mencegah browser mengirim cookie otomatis pada request lintas situs (CSRF). |
| `SameSite=Lax` / `Strict` | Menahan pengiriman cookie pada mutasi `POST` lintas situs di browser modern. | Kurang cukup untuk subdomain same-site yang terkompromi atau klien lama tanpa dukungan penuh. |
| Header `X-CSRF-Token` | Membuktikan request lahir dari kode JavaScript pada origin resmi. | Gagal melindungi bila BFF tidak memvalidasi token atau token bisa dibaca lewat XSS di origin yang sama. |
| Validasi `Origin` / `Sec-Fetch-Site` | Memastikan asal permintaan HTTP sesuai daftar origin resmi konsol. | Request non-browser atau skenario proxy tertentu memerlukan konfigurasi allowlist origin yang teliti. |

Kombinasi keempatnya memastikan kegagalan satu lapisan—misalnya konfigurasi `SameSite` yang melonggar karena integrasi SSO—tidak langsung menjatuhkan pertahanan mutasi konsol AntreRapi.

```mermaid
sequenceDiagram
    participant U as Browser (React SPA)
    participant BFF as BFF (api.antrerapi.test)
    participant API as Backend Domain & Audit Log
    participant X as Situs Jahat (lain.test)

    U->>BFF: Login OIDC PKCE berhasil
    BFF-->>U: Set-Cookie sesi (HttpOnly, Secure, SameSite=Lax) + XSRF-TOKEN
    U->>U: Baca XSRF-TOKEN dari document.cookie
    U->>BFF: POST /v1/bookings/checkin (Cookie + X-CSRF-Token + tenantSlug)
    BFF->>BFF: Validasi Origin, X-CSRF-Token, sesi & tenantSlug (BR-01)
    BFF->>API: Teruskan mutasi terautentikasi
    API-->>API: Rekam audit trail server-side
    API-->>BFF: 200 OK (DTO tersaring sesuai role)
    BFF-->>U: Respons JSON aman

    X->>BFF: POST /v1/bookings/checkin (tanpa X-CSRF-Token valid)
    BFF-->>X: 403 Forbidden (ditolak karena CSRF / Origin mismatch)
```

Diagram urutan di atas memperlihatkan bahwa keamanan cookie + CSRF bukan saling menggantikan, melainkan saling melengkapi: cookie `HttpOnly` melindungi kredensial dari pembacaan XSS, sedangkan `SameSite`, header `X-CSRF-Token`, dan pemeriksaan `Origin` di BFF memastikan permintaan mutasi benar-benar lahir dari aplikasi konsol Anda.

### Masking PII, redaksi telemetri, dan batas kewajiban hukum UU PDP

Pengelolaan NIK, nomor telepon, dan riwayat layanan di Indonesia tunduk pada [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022) (**UU PDP**). Aturan `BR-05` di **AntreRapi** menerjemahkan minimalisasi paparan visual ke UI: `STAFF` melihat `3171********0001`, `0812-****-8901`, dan `Rp ***.***`, sementara telemetri client dibersihkan lewat `redactAuditPayload`.

> [!NOTE]
> **Batas kepatuhan hukum:** Masking (`maskNik`, `maskPhone`, `maskBalance`) atau sanitasi DOMPurify di frontend **tidak secara otomatis memenuhi seluruh kewajiban hukum UU PDP**. Keduanya hanya satu kontrol teknis di sisi tampilan dan logger browser.

| Lapisan | Kontrol utama | Batasan |
|---|---|---|
| **Frontend (React)** | Masking visual (`BR-05`), sanitasi DOMPurify, redaksi breadcrumb error/telemetri, hapus cache saat logout. | Tidak melindungi data bila JSON API sudah telanjur mengirim NIK mentah ke `STAFF`. |
| **Backend / BFF** | Otorisasi RBAC/ABAC per request, **DTO projection** sesuai role, enkripsi transit & simpan, serta **audit trail server-side** tamper-evident. | Tetap perlu kajian hukum atas dasar pemrosesan dan lama penyimpanan data. |
| **Tata kelola (UU 27/2022)** | Kajian **dasar pemrosesan**, pemberitahuan privasi, kebijakan **retensi & penghapusan**, hak subjek data, DPA vendor pihak ketiga, dan prosedur notifikasi insiden. | Menuntut kolaborasi produk, engineering, keamanan, dan legal/DPO. |

Bedakan pula **redaksi log client** dari **audit trail server-side**. Browser dapat memanipulasi atau memblokir telemetri client, sehingga catatan otoritatif mengenai *siapa* mengakses NIK pelanggan, *kapan*, dan *untuk alasan apa* wajib ditulis di server.

### Legacy Bridge Note

Codebase React lama kerap menggabungkan dua pola berisiko sekaligus:

```tsx
// Pseudo-code, tidak untuk dijalankan
localStorage.setItem('auth_token', jwtTokenFromLogin);
return <div dangerouslySetInnerHTML={{ __html: customerNoteFromApi }} />;
```

Satu celah XSS pada catatan pelanggan langsung membocorkan JWT di `localStorage`. Urutan migrasi aman dari legacy ke standar modern adalah: (1) audit seluruh `dangerouslySetInnerHTML`/`innerHTML` dan bungkus dengan DOMPurify, (2) pindahkan token dari `localStorage` ke cookie `HttpOnly` + BFF + `X-CSRF-Token`, (3) migrasikan tes **Jest/Enzyme** (yang tidak menjalankan DOMParser asli) dan skenario **Cypress/Selenium** lambat ke **Vitest 5 + `jsdom` + Testing Library** serta **Playwright**, (4) aktifkan CSP bertahap lewat `Content-Security-Policy-Report-Only`, dan (5) pastikan Error Boundary pengganti `componentDidCatch` lama menyensor PII sebelum mengirim laporan ke observability.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m14-security-uupdp`) mengimplementasikan lima modul keamanan dan privasi yang saling terhubung pada domain **AntreRapi Console**. Seluruh dependensi terpasang pada `kode/package.json` adalah sebagai berikut:

| Paket | Versi | Peran dalam modul |
|---|---|---|
| `dompurify` | `3.5.1` | Sanitasi HTML allowlist dan dukungan `RETURN_TRUSTED_TYPE` |
| `react` / `react-dom` | `19.3.1` | Runtime komponen UI konsol |
| `typescript` | `7.0.2` | Pemeriksaan tipe ketat (`strict`, `erasableSyntaxOnly`, `exactOptionalPropertyTypes`) |
| `vite` / `vitest` | `8.4.2` / `5.1.2` | Dev server, bundler, dan test runner |
| `jsdom` | `31.3.0` | Implementasi DOM penuh untuk pengujian DOMPurify |
| `@testing-library/react` | `16.3.3` | Pengujian perilaku komponen berdasarkan interaksi pengguna |

### Langkah 1 · Policy RBAC + ABAC lintas tenant (`BR-01`)

Kita memulai dari kontrak tipe dan evaluator hak akses murni. Memisahkan logika ini ke modul TypeScript tanpa ketergantungan React memudahkan pengujian unit yang cepat serta memungkinkan fungsi yang sama dipakai baik pada komponen guard maupun filter menu navigasi.

```typescript
// File: src/security/access-policy.ts
export type TenantRole = 'OWNER' | 'ADMIN' | 'STAFF';
export type TenantSlug = 'salon-melati.antrerapi.test' | 'klinik-sehat.antrerapi.test';
export type SecurityAction = 'VIEW_QUEUE' | 'CHECKIN' | 'EXPORT_PII' | 'MANAGE_BILLING';

export interface AuthSubject {
  role: TenantRole;
  tenantSlug: TenantSlug;
}

export interface TenantResource {
  tenantSlug: TenantSlug;
}

export interface ConsoleMenuItem {
  id: string;
  label: string;
  requiredAction: SecurityAction;
}

const ROLE_ACTIONS: Record<TenantRole, readonly SecurityAction[]> = {
  STAFF: ['VIEW_QUEUE', 'CHECKIN'],
  ADMIN: ['VIEW_QUEUE', 'CHECKIN', 'EXPORT_PII'],
  OWNER: ['VIEW_QUEUE', 'CHECKIN', 'EXPORT_PII', 'MANAGE_BILLING'],
};

const ALL_MENU_ITEMS: readonly ConsoleMenuItem[] = [
  { id: 'queue', label: 'Antrean Hari Ini', requiredAction: 'VIEW_QUEUE' },
  { id: 'export', label: 'Ekspor Rekap PII', requiredAction: 'EXPORT_PII' },
  { id: 'billing', label: 'Penagihan Outlet', requiredAction: 'MANAGE_BILLING' },
];

/**
 * Evaluasi RBAC + ABAC untuk UX UI (menyembunyikan kontrol tidak relevan).
 * Batas otorisasi sesungguhnya wajib tetap ditegakkan di backend/BFF.
 */
export function canPerformAction(
  subject: AuthSubject,
  action: SecurityAction,
  resource: TenantResource,
): boolean {
  const actorTenant = subject.tenantSlug.trim();
  const targetTenant = resource.tenantSlug.trim();
  if (!actorTenant || !targetTenant || actorTenant !== targetTenant) {
    return false;
  }
  return ROLE_ACTIONS[subject.role]?.includes(action) ?? false;
}

export function getVisibleMenuItems(
  subject: AuthSubject,
  resource: TenantResource,
): readonly ConsoleMenuItem[] {
  return ALL_MENU_ITEMS.filter((item) => canPerformAction(subject, item.requiredAction, resource));
}
```

Perhatikan bagaimana `canPerformAction` melakukan normalisasi `.trim()` dan langsung menolak ketika salah satu `tenantSlug` kosong atau tidak cocok, bahkan sebelum melihat matriks `ROLE_ACTIONS`. Ini memastikan perilaku **fail-closed** untuk kasus data tenant malform atau sesi belum lengkap.

### Langkah 2 · Sanitasi DOMPurify, Trusted Types, dan builder CSP

Berikutnya kita membangun lapisan pertahanan XSS berlapis di `src/security/xss-sanitizer.ts`. Modul ini menangani dua hal: membersihkan catatan HTML pelanggan memakai allowlist ketat, serta menyusun string header `Content-Security-Policy` yang menolak input `nonce` berbahaya.

```typescript
// File: src/security/xss-sanitizer.ts
import DOMPurify from 'dompurify';

const SANITIZE_OPTIONS = {
  ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'p', 'br', 'ul', 'li'],
  ALLOWED_ATTR: [] as string[],
};

export function sanitizeCustomerNoteHtml(dirtyHtml: string): string {
  return DOMPurify.sanitize(dirtyHtml, SANITIZE_OPTIONS);
}

export function sanitizeCustomerNoteForDom(dirtyHtml: string): string | TrustedHTML {
  const hasTrustedTypes =
    typeof (globalThis as { trustedTypes?: unknown }).trustedTypes !== 'undefined';
  if (hasTrustedTypes) {
    return DOMPurify.sanitize(dirtyHtml, {
      ...SANITIZE_OPTIONS,
      RETURN_TRUSTED_TYPE: true,
    }) as unknown as TrustedHTML;
  }
  return DOMPurify.sanitize(dirtyHtml, SANITIZE_OPTIONS);
}

const NONCE_PATTERN = /^[A-Za-z0-9+/=_-]{8,}$/;

export function buildStrictCspHeader({
  nonce,
  apiOrigin,
}: {
  nonce: string;
  apiOrigin: string;
}): string {
  if (!NONCE_PATTERN.test(nonce)) {
    throw new Error('Nonce CSP tidak valid (mencegah header injection).');
  }
  const normalizedOrigin = new URL(apiOrigin).origin;
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    `connect-src 'self' ${normalizedOrigin}`,
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "trusted-types dompurify",
    "require-trusted-types-for 'script'",
  ].join('; ');
}
```

Ada dua detail rekayasa yang layak Anda cermati. Pertama, fungsi `sanitizeCustomerNoteForDom` memeriksa keberadaan `globalThis.trustedTypes` sehingga kode tetap kompatibel baik di browser yang menegakkan Trusted Types maupun di lingkungan uji `jsdom` yang belum mengimplementasikan API tersebut. Kedua, `buildStrictCspHeader` tidak sekadar menyambung string `apiOrigin` mentah—ia menormalisasinya melalui `new URL(apiOrigin).origin` agar path tambahan, query string, atau karakter pemisah `;` tidak dapat menyisipkan direktif CSP baru.

### Langkah 3 · Pembacaan cookie dan header CSRF untuk BFF

Untuk permintaan mutasi yang memakai cookie sesi `HttpOnly`, client wajib membaca cookie non-`HttpOnly` (`XSRF-TOKEN`) dan menyematkannya kembali ke header `X-CSRF-Token`.

```typescript
// File: src/security/csrf-client.ts
export function readCookieValue(cookieHeader: string, name: string): string | null {
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === name) {
      try {
        return decodeURIComponent(rest.join('='));
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function createCsrfHeaders(
  cookieHeader: string,
  cookieName = 'XSRF-TOKEN',
): Record<string, string> {
  const token = readCookieValue(cookieHeader, cookieName)?.trim();
  if (!token) {
    throw new Error('Token CSRF tidak ditemukan pada cookie sesi.');
  }
  return {
    'Content-Type': 'application/json',
    'X-CSRF-Token': token,
  };
}
```

Penggunaan `rest.join('=')` menjaga keutuhan token yang kebetulan mengandung karakter `=` (misalnya hasil encoding Base64), sementara blok `try/catch` di sekitar `decodeURIComponent` mencegah aplikasi melempar `URIError` yang tidak tertangani ketika cookie berisi urutan persen rusak seperti `%E0%A4%A`. Saat token kosong atau hanya spasi, `createCsrfHeaders` sengaja gagal cepat dengan melempar error daripada diam-diam mengirim request mutasi tanpa proteksi CSRF.

### Langkah 4 · Masking PII dan redaksi payload audit (`BR-05`)

Modul `src/security/pdp-masking.ts` mengimplementasikan penyamaran visual berdasarkan peran operator sekaligus pembersihan payload sebelum dicatat pada telemetri client. Perhatikan bahwa nilai uang tetap direpresentasikan sebagai integer Rupiah (`12500000`) dan diformat dengan `Intl.NumberFormat('id-ID', ...)` tanpa floating-point (`BR-02`).

```typescript
// File: src/security/pdp-masking.ts
import type { TenantRole } from './access-policy.ts';

export function maskNik(rawNik: string, role: TenantRole = 'STAFF'): string {
  if (role === 'OWNER') {
    return rawNik;
  }
  const digits = rawNik.replace(/\D/g, '');
  if (digits.length < 12) {
    return '****';
  }
  return `${digits.slice(0, 4)}${'*'.repeat(digits.length - 8)}${digits.slice(-4)}`;
}

export function maskPhone(rawPhone: string, role: TenantRole = 'STAFF'): string {
  if (role === 'OWNER') {
    return rawPhone;
  }
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 10) {
    return '****';
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

export function maskBalance(amountRupiah: number, role: TenantRole = 'STAFF'): string {
  if (role === 'OWNER' || role === 'ADMIN') {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amountRupiah);
  }
  return 'Rp ***.***';
}

export function redactAuditPayload(payload: {
  bookingId: string;
  tenantSlug: string;
  nik?: string;
  phone?: string;
}) {
  return {
    bookingId: payload.bookingId,
    tenantSlug: payload.tenantSlug,
    ...(payload.nik ? { nikMasked: maskNik(payload.nik, 'STAFF') } : {}),
    ...(payload.phone ? { phoneMasked: maskPhone(payload.phone, 'STAFF') } : {}),
  };
}
```

Cermati dua poin penting. Pertama, `redactAuditPayload` selalu memaksa argumen role `'STAFF'` saat memanggil `maskNik` dan `maskPhone` agar bahkan ketika operator yang sedang login adalah `OWNER`, NIK dan nomor telepon mentah tetap tidak masuk ke log telemetri. Kedua, dalam demo lokal ini fungsi `maskNik` dan `maskPhone` mengembalikan nilai asli ketika `role === 'OWNER'` untuk memperagakan perbedaan tampilan antar-peran. Di aplikasi production nyata, **backend wajib** hanya mengirimkan nilai mentah tersebut ke response `OWNER` setelah memvalidasi izin dan mencatat peristiwa aksesnya ke audit trail server-side—bukan mengirim NIK mentah ke semua peran lalu menyembunyikannya di komponen React.

### Langkah 5 · Mengintegrasikan guard UI dan preview tersanitasi

Komponen `SecurityConsole` menyatukan evaluator kebijakan, masking PII, dan sanitasi DOMPurify dalam satu layar simulasi interaktif. Komponen helper `CanPerform` dan `ProtectedBillingRoute` menunjukkan cara membungkus kontrol UI sensitif secara deklaratif dengan pesan fallback aksesibel (`role="status"`).

```tsx
// File: src/components/security-console.tsx
import { type ReactNode, useState } from 'react';
import {
  type AuthSubject,
  canPerformAction,
  getVisibleMenuItems,
  type SecurityAction,
  type TenantResource,
  type TenantRole,
} from '../security/access-policy.ts';
import { maskBalance, maskNik, maskPhone } from '../security/pdp-masking.ts';
import { sanitizeCustomerNoteHtml } from '../security/xss-sanitizer.ts';

function CanPerform({
  subject,
  action,
  resource,
  fallback = null,
  children,
}: {
  subject: AuthSubject;
  action: SecurityAction;
  resource: TenantResource;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  return canPerformAction(subject, action, resource) ? <>{children}</> : <>{fallback}</>;
}

function ProtectedBillingRoute({
  subject,
  resource,
  children,
}: {
  subject: AuthSubject;
  resource: TenantResource;
  children: ReactNode;
}) {
  return (
    <CanPerform
      subject={subject}
      action="MANAGE_BILLING"
      resource={resource}
      fallback={
        <p role="status">
          Akses route penagihan ditolak di UI (403) untuk role {subject.role}.
        </p>
      }
    >
      {children}
    </CanPerform>
  );
}

const SAMPLE_DIRTY_NOTE =
  '<p>Pelanggan sensitif <strong>alergi parfum</strong>.</p><img src=x onerror=alert(1)><script>alert(1)</script>';

export function SecurityConsole() {
  const [role, setRole] = useState<TenantRole>('STAFF');
  const [noteInput, setNoteInput] = useState(SAMPLE_DIRTY_NOTE);
  const subject: AuthSubject = {
    role,
    tenantSlug: 'salon-melati.antrerapi.test',
  };
  const resource: TenantResource = {
    tenantSlug: 'salon-melati.antrerapi.test',
  };

  const visibleMenu = getVisibleMenuItems(subject, resource);
  const cleanHtml = sanitizeCustomerNoteHtml(noteInput);

  return (
    <div className="app-shell">
      <section className="panel" aria-labelledby="rbac-heading">
        <h2 id="rbac-heading">1. RBAC / ABAC &amp; Privasi UU PDP (BR-05)</h2>
        <div className="toolbar">
          <label htmlFor="m14-role">Role operator:</label>
          <select
            id="m14-role"
            value={role}
            onChange={(e) => setRole(e.target.value as TenantRole)}
          >
            <option value="STAFF">STAFF</option>
            <option value="ADMIN">ADMIN</option>
            <option value="OWNER">OWNER</option>
          </select>
        </div>

        <nav aria-label="Menu konsol">
          <ul className="toolbar" style={{ listStyle: 'none', padding: 0 }}>
            {visibleMenu.map((item) => (
              <li key={item.id}>
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </nav>

        <p>
          NIK: <strong data-testid="masked-nik">{maskNik('3171000000000001', role)}</strong> ·
          Telepon: <strong data-testid="masked-phone">{maskPhone('081234568901', role)}</strong> ·
          Omzet: <strong data-testid="masked-balance">{maskBalance(12500000, role)}</strong>
        </p>

        <ProtectedBillingRoute subject={subject} resource={resource}>
          <button type="button">Kelola Penagihan Outlet (Khusus OWNER)</button>
        </ProtectedBillingRoute>
      </section>

      <section className="panel" aria-labelledby="xss-heading">
        <h2 id="xss-heading">2. Sanitasi DOMPurify untuk Catatan Pelanggan</h2>
        <label htmlFor="m14-note">HTML catatan pelanggan:</label>
        <input
          id="m14-note"
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          style={{ width: '100%', marginTop: '0.5rem', marginBottom: '0.75rem' }}
        />
        <div data-testid="sanitized-note-preview" dangerouslySetInnerHTML={{ __html: cleanHtml }} />
      </section>
    </div>
  );
}
```

Perhatikan satu baris penting pada bagian 2: `dangerouslySetInnerHTML` hanya menerima variabel `cleanHtml` yang baru saja dihasilkan oleh `sanitizeCustomerNoteHtml(noteInput)`. Saat Anda memodifikasi isi input secara langsung di browser dengan payload `<img src=x onerror=alert(1)>` atau `<script>`, keduanya otomatis terhapus oleh DOMPurify sementara teks `<strong>alergi parfum</strong>` tetap ter-render rapi.

### Langkah 6 · Konfigurasi Vitest `jsdom` dan pengujian otomatis

Pastikan `vite.config.ts` mengatur `environment: 'jsdom'` agar DOMPurify bekerja menggunakan implementasi parser DOM yang akurat di dalam Vitest 5.

```typescript
// File: vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    clearMocks: true,
    mockReset: true,
  },
});
```

Suite pengujian di `test/security-uupdp.test.tsx` memverifikasi tiga kontrak sekaligus: isolasi lintas tenant (`BR-01`), sanitasi XSS + CSP + penolakan nonce berbahaya + CSRF malform, serta masking PII dan perilaku reaktif `<SecurityConsole />`.

```tsx
// File: test/security-uupdp.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { SecurityConsole } from '../src/components/security-console.tsx';
import { canPerformAction, getVisibleMenuItems } from '../src/security/access-policy.ts';
import { createCsrfHeaders, readCookieValue } from '../src/security/csrf-client.ts';
import { maskBalance, maskNik, maskPhone, redactAuditPayload } from '../src/security/pdp-masking.ts';
import { buildStrictCspHeader, sanitizeCustomerNoteHtml } from '../src/security/xss-sanitizer.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 14 · RBAC/ABAC, XSS/CSP/CSRF & UU PDP', () => {
  it('menolak akses lintas tenant bahkan untuk OWNER (BR-01) dan memfilter menu per role', () => {
    expect(
      canPerformAction(
        { role: 'OWNER', tenantSlug: 'salon-melati.antrerapi.test' },
        'MANAGE_BILLING',
        { tenantSlug: 'klinik-sehat.antrerapi.test' },
      ),
    ).toBe(false);

    const staffMenu = getVisibleMenuItems(
      { role: 'STAFF', tenantSlug: 'salon-melati.antrerapi.test' },
      { tenantSlug: 'salon-melati.antrerapi.test' },
    );
    expect(staffMenu.map((m) => m.id)).toEqual(['queue']);
  });

  it('membersihkan payload XSS memakai DOMPurify di DOM, menyusun CSP Trusted Types, dan menolak injeksi nonce', () => {
    const clean = sanitizeCustomerNoteHtml(
      '<p>Aman <strong>sekali</strong></p><img src=x onerror=alert(1)><script>alert(1)</script>',
    );
    expect(clean).toContain('<strong>sekali</strong>');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onerror');

    const csp = buildStrictCspHeader({
      nonce: 'nonce-abc12345',
      apiOrigin: 'https://api.antrerapi.test',
    });
    expect(csp).toContain("'nonce-nonce-abc12345'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('trusted-types dompurify');
    expect(csp).toContain("require-trusted-types-for 'script'");

    expect(() =>
      buildStrictCspHeader({
        nonce: 'bad; script-src *',
        apiOrigin: 'https://api.antrerapi.test',
      }),
    ).toThrow();

    expect(readCookieValue('XSRF-TOKEN=%E0%A4%A', 'XSRF-TOKEN')).toBeNull();
    expect(() => createCsrfHeaders('XSRF-TOKEN=   ')).toThrow();
    expect(createCsrfHeaders('session=ok; XSRF-TOKEN=csrf-xyz-123')).toEqual({
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'csrf-xyz-123',
    });
  });

  it('me-mask NIK, telepon, saldo & log audit sesuai UU PDP (BR-05) serta me-render aman', async () => {
    const user = userEvent.setup();
    expect(maskNik('3171000000000001', 'STAFF')).toBe('3171********0001');
    expect(maskNik('31710001', 'STAFF')).toBe('****');
    expect(maskPhone('081234568901', 'STAFF')).toBe('0812-****-8901');
    expect(maskPhone('08125678', 'STAFF')).toBe('****');
    expect(maskBalance(12500000, 'STAFF')).toBe('Rp ***.***');
    expect(
      redactAuditPayload({
        bookingId: 'AR-101',
        tenantSlug: 'salon-melati.antrerapi.test',
        nik: '3171000000000001',
        phone: '081234568901',
      }),
    ).toEqual({
      bookingId: 'AR-101',
      tenantSlug: 'salon-melati.antrerapi.test',
      nikMasked: '3171********0001',
      phoneMasked: '0812-****-8901',
    });

    render(<SecurityConsole />);
    expect(screen.getByTestId('masked-nik').textContent).toBe('3171********0001');
    expect(screen.getByRole('status').textContent).toContain('403');
    const preview = screen.getByTestId('sanitized-note-preview');
    expect(preview.innerHTML).not.toContain('<script');
    expect(preview.innerHTML).not.toContain('onerror');

    await user.selectOptions(screen.getByLabelText('Role operator:'), 'OWNER');
    expect(screen.getByRole('button', { name: 'Kelola Penagihan Outlet (Khusus OWNER)' })).toBeTruthy();
    expect(screen.getByTestId('masked-nik').textContent).toBe('3171000000000001');
  });
});
```

### Menjalankan dan menguji

Jalankan rangkaian perintah PowerShell berikut dari direktori `kode/` untuk memasang dependensi, menjalankan typecheck dan test unit/komponen, serta mengeksekusi skrip verifikasi modul lengkap yang ikut memeriksa seluruh folder `solusi/latihan-1` hingga `solusi/latihan-4`:

```powershell
cd 01-react/bagian-3-production-ready/14-otorisasi-xss-csrf-hardening-dan-uu-pdp/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

(Untuk lingkungan CI yang ketat, gunakan `pnpm install --frozen-lockfile` agar versi paket persis mengikuti `pnpm-lock.yaml`.)

Keluaran yang diharapkan dari `uji.ps1`:

```text
=== Menguji Modul 14 React · Otorisasi, XSS/CSRF Hardening & UU PDP ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production RBAC/ABAC + DOMPurify + CSP/CSRF + UU PDP terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 14 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah mengandalkan komponen `<CanPerform>`, guard route React, atau masking visual (`BR-05`) sebagai satu-satunya batas keamanan maupun bukti kepatuhan hukum **UU PDP**. Backend/BFF wajib menegakkan autentikasi, izin role + `tenantSlug`, penyaringan field PII di tingkat DTO response, serta audit trail server-side yang tidak mudah dimodifikasi; tim Anda juga wajib melengkapi kajian dasar pemrosesan, kebijakan retensi, dan tata kelola data bersama fungsi legal/DPO sesuai [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022).

- **Gunakan allowlist minimal di DOMPurify:** batasi `ALLOWED_TAGS` hanya pada elemen pemformatan yang benar-benar diperlukan produk dan pertahankan `ALLOWED_ATTR: []` jika catatan tidak membutuhkan tautan atau gambar. Bila tautan wajib diizinkan suatu saat, batasi skema URL hanya ke `https:` serta tambahkan `rel="noopener noreferrer"`.
- **Injeksi CSP nonce dinamis di edge/proxy, bukan di build statis:** hasil build Vite (`dist/index.html`) harus tetap bersih dari nonce hardcoded. Reverse proxy Nginx, BFF, atau CDN Worker harus membangkitkan nonce acak baru di setiap response dokumen dan memastikan `script-src` serta `frame-ancestors 'none'` aktif sebagai HTTP response header (bukan sekadar `<meta http-equiv>`, karena `frame-ancestors` tidak didukung di tag meta).
- **Luncurkan CSP bertahap lewat mode Report-Only:** gunakan `Content-Security-Policy-Report-Only` pada staging dan awal production untuk mengumpulkan telemetri pelanggaran tanpa mengganggu operasional kasir, lalu beralih ke mode enforce setelah nol false positive selama beberapa siklus rilis.
- **Lengkapi pertahanan cookie dengan header CORS eksplisit dan validasi `Origin`:** pastikan `Access-Control-Allow-Origin` di BFF tidak pernah memakai wildcard `*` saat `credentials: true` aktif, dan validasi nilai `X-CSRF-Token` menggunakan perbandingan constant-time pada setiap endpoint mutasi.
- **Bersihkan PII sebelum masuk ke observabilitas dan browser storage:** integrasikan `redactAuditPayload` (serta aturan scrubbing URL dan request body) di middleware logger maupun SDK error tracker/OpenTelemetry. Pastikan NIK, nomor telepon, dan catatan pelanggan tidak pernah ditaruh di URL query string (rawan tercatat di riwayat browser, header `Referer`, dan log Nginx) ataupun di `localStorage`.
- **Jaga `environment: 'jsdom'` pada suite uji sanitasi:** pisahkan atau konfigurasikan Vitest agar seluruh tes yang memanggil DOMPurify berjalan di `jsdom` yang merepresentasikan parser HTML lengkap.
- **Perbarui dependensi keamanan secara rutin:** celah bypass XSS dan mXSS sesekali ditemukan pada versi lama sanitizer. Pantau advisory keamanan, jalankan audit dependensi (`pnpm audit`) dan dokumentasikan inventaris paket (SBOM) di pipeline CI.
- **Dokumentasikan retensi dan dasar pemrosesan bersama backend:** pastikan setiap data sensitif baru yang ditambahkan ke form onboarding atau check-in di AntreRapi memiliki tujuan jelas, periode penyimpanan terdefinisi, serta mekanisme penghapusan saat permintaan subjek data diajukan.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menyensor XSS secara manual memakai regex seperti `.replace(/<script>/gi, '')` atau `.replace(/onerror=/gi, '')` memberi rasa aman palsu. Parser HTML5 browser jauh lebih toleran daripada ekspresi reguler sehingga payload seperti `<img src=x OnErRoR=alert(1)>`, `<svg onload=...>`, atau entitas HTML tersandi langsung menembus filter manual tersebut.

### 1. Memakai `dangerouslySetInnerHTML` tanpa DOMPurify

```tsx
// Kode salah: HTML mentah dari API langsung masuk ke DOM
export function BookingNote({ dirtyHtml }: { dirtyHtml: string }) {
  return <div dangerouslySetInnerHTML={{ __html: dirtyHtml }} />;
}
```

**Akibatnya:** Satu catatan pelanggan berisi `<img src=x onerror=fetch('https://penyerang.test')>` atau tag `<script>` langsung mengeksekusi JavaScript di sesi browser operator yang membuka detail antrean. **Kode benar:**

```tsx
// Kode benar: selalu bersihkan dengan allowlist DOMPurify sebelum masuk ke DOM
import { sanitizeCustomerNoteHtml } from '../security/xss-sanitizer.ts';

export function BookingNote({ dirtyHtml }: { dirtyHtml: string }) {
  const cleanHtml = sanitizeCustomerNoteHtml(dirtyHtml);
  return <div dangerouslySetInnerHTML={{ __html: cleanHtml }} />;
}
```

### 2. Mengevaluasi role tanpa memeriksa `tenantSlug` (`BR-01`)

```typescript
// Kode salah: hanya memeriksa role tanpa isolasi tenant
const canManageBilling = subject.role === 'OWNER';
```

**Akibatnya:** Seorang `OWNER` dari `salon-melati.antrerapi.test` akan melihat kontrol penagihan dan berisiko mengakses cache atau resource milik `klinik-sehat.antrerapi.test` ketika terjadi perpindahan konteks atau URL parameter di-tamper. **Kode benar:**

```typescript
// Kode benar: wajib gabungkan peran, aksi, dan kecocokan tenantSlug
const canManageBilling = canPerformAction(subject, 'MANAGE_BILLING', resource);
```

### 3. Menganggap masking UI sebagai pengganti penyaringan DTO backend

```tsx
// Kode salah: API mengirim nik mentah ke STAFF lalu UI menyembunyikannya dengan substring
const customer = await fetch('/api/bookings/AR-101').then((r) => r.json());
// customer.nik === '3171000000000001' tetap terlihat jelas di tab Network DevTools!
return <span>{maskNik(customer.nik, 'STAFF')}</span>;
```

**Akibatnya:** Operator `STAFF` maupun ekstensi browser tetap dapat membaca NIK dan nomor telepon penuh melalui respons JSON jaringan, sementara tim keliru mengklaim sistem sudah memenuhi prinsip minimalisasi data **UU PDP**. **Kode benar:**

```typescript
// Kode benar: backend/BFF menyaring field sesuai role & mencatat akses di audit trail,
// dan UI tetap menerapkan helper masking serta redaksi log sebagai pertahanan berlapis.
const safeLog = redactAuditPayload({
  bookingId: customer.id,
  tenantSlug: activeTenant,
  nik: customer.nikMasked,
  phone: customer.phoneMasked,
});
```

### 4. Menyisipkan nonce atau origin ke CSP tanpa validasi serta melewatkan CSRF

```typescript
// Kode salah: nonce mentah digabung ke string header CSP dan fetch mutasi tanpa X-CSRF-Token
const csp = `script-src 'self' 'nonce-${rawNonce}'; connect-src 'self' ${rawApiUrl}`;
await fetch('/api/checkin', {
  method: 'POST',
  credentials: 'include',
  body: JSON.stringify({ bookingId: 'AR-101' }),
});
```

**Akibatnya:** Jika `rawNonce` berisi karakter `;`, pihak tak berwenang dapat menyuntikkan direktif CSP berbahaya seperti `script-src *`. Di saat yang sama, mutasi berbasis cookie tanpa header `X-CSRF-Token` melemahkan pertahanan CSRF berlapis terhadap permintaan lintas situs. **Kode benar:**

```typescript
// Kode benar: gunakan builder CSP tervalidasi dan helper header CSRF
const csp = buildStrictCspHeader({
  nonce: generatedNonce,
  apiOrigin: 'https://api.antrerapi.test',
});
await fetch('https://api.antrerapi.test/api/checkin', {
  method: 'POST',
  credentials: 'include',
  headers: createCsrfHeaders(document.cookie),
  body: JSON.stringify({ bookingId: 'AR-101' }),
});
```

---

## Di dunia nyata

Bayangkan operasional harian jaringan klinik kecantikan dan salon di platform **AntreRapi Console** yang memiliki puluhan cabang di Jabodetabek dan Bandung. Setiap cabang menggunakan subdomain terisolasi seperti `salon-melati.antrerapi.test` dan `klinik-sehat.antrerapi.test`. Seorang manajer regional sesekali membantu operasional di dua cabang berbeda, sedangkan resepsionis paruh waktu hanya bertugas melakukan check-in di meja depan menggunakan tablet bersama.

Tanpa perlindungan berlapis, tiga skenario insiden nyata sangat mudah terjadi. Pertama, seorang pelanggan mengisi catatan reservasi online dengan menyalin potongan markup dari aplikasi pesan—bahkan mungkin bukan serangan sengaja pada awalnya, tetapi perilaku copy-paste HTML itu membuktikan betapa mudahnya konten tak tepercaya masuk ke konsol meja depan. Bila ada celah XSS di widget catatan, skrip penyerang langsung bisa menyalahgunakan sesi tablet resepsionis yang terus login selama shift delapan jam.

Kedua, ketika resepsionis paruh waktu menyelesaikan shift lalu tablet mengalami error jaringan saat check-in, SDK error tracker yang tidak dilengkapi redaksi PII berisiko mengirim seluruh payload form termasuk NIK dan nomor telepon pasien ke server vendor pihak ketiga di luar negeri. Insiden seperti ini bukan sekadar bug teknis—ia langsung memicu evaluasi insiden kebocoran data, investigasi dasar hukum transfer/pemrosesan data lintas pihak, serta kewajiban pemberitahuan sesuai **UU 27/2022**.

Ketiga, pada audit keamanan tahunan dari klien korporasi (misalnya grup klinik besar yang menilai kelayakan SaaS sebelum menandatangani kontrak), auditor biasanya menguji skenario sederhana namun mematikan: mengganti nilai `tenantSlug` di request `POST` memakai akun `OWNER` cabang A, memeriksa apakah tab Network mengembalikan NIK penuh untuk akun `STAFF`, memeriksa keberadaan header `Content-Security-Policy` dengan `frame-ancestors 'none'`, dan menguji apakah mutasi tetap berjalan bila header `X-CSRF-Token` dihapus. Tim frontend yang sudah bekerja sama dengan backend, edge/DevOps, dan fungsi legal/DPO sejak awal fase pengembangan dapat melewati audit tersebut dengan bukti nyata—suite tes otomatis, kebijakan CSP aktif, audit trail server-side, serta dokumen kajian retensi dan dasar pemrosesan data—bukan sekadar janji bahwa tombol di React sudah disembunyikan.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`. Setiap folder memiliki konfigurasi mandiri (`package.json`, `tsconfig.json`, `vite.config.ts`, dan test Vitest) yang bisa Anda jalankan dengan `pnpm install --frozen-lockfile`, `pnpm run typecheck`, dan `pnpm test`.

1. **[Dasar]** Buat evaluator `canAccessBooking` yang menegakkan kecocokan `actorTenant` dan `bookingTenant` sekaligus hierarki peran `STAFF < ADMIN < OWNER` ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* `OWNER` dari tenant berbeda (`salon-melati` vs `klinik-sehat`) tetap ditolak (`false`), tenant kosong ditolak (`false`), dan `ADMIN` di tenant yang sama lulus (`true`) untuk aksi dengan syarat `STAFF`.
2. **[Menengah]** Bangun komponen `SafeRichNote` memakai `dompurify` dengan allowlist tag terbatas (`p`, `strong`, `em`, `b`, `i`) dan `ALLOWED_ATTR: []` untuk membersihkan HTML catatan pelanggan ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* Tag `<script>` dan atribut event `onerror` hilang dari DOM hasil render `data-testid="safe-note"`, sementara tag `<strong>penting</strong>` tetap tampil utuh saat diuji di Vitest dengan `jsdom`.
3. **[Menengah]** Implementasikan helper `buildCspDirective` dan `attachCsrfHeader` untuk header keamanan CSP Level 3 dan mutasi BFF berbasis cookie ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Output `buildCspDirective` memuat `'nonce-...'`, `frame-ancestors 'none'`, dan `require-trusted-types-for 'script'`, sedangkan `attachCsrfHeader` menyertakan `X-CSRF-Token` tanpa membuang header lama serta melempar error ketika token kosong.
4. **[Tantangan]** Buat utilitas privasi `maskNik`, `maskPhone`, dan `redactPiiForLog` untuk mematuhi aturan `BR-05` dan menekan kebocoran PII pada log telemetri ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* NIK `3171000000000001` menjadi `3171********0001`, input pendek tidak valid menjadi `****`, telepon `081234568901` menjadi `0812-****-8901`, dan objek hasil `redactPiiForLog` tidak memuat NIK atau telepon mentah.

---

## Ringkasan

- Gunakan **RBAC + ABAC** (peran + `tenantSlug` + aksi) secara fail-closed di React untuk meningkatkan UX dan mencegah kebingungan operator, sambil tetap mengandalkan backend/BFF sebagai batas otorisasi mutlak.
- Perlakukan seluruh HTML eksternal sebagai tidak tepercaya: bersihkan melalui allowlist ketat **DOMPurify** dan uji di lingkungan `jsdom` yang merepresentasikan parser DOM browser asli.
- Perkuat lapisan browser memakai **CSP Level 3** dengan `nonce` dinamis tervalidasi, `connect-src` terbatas, `base-uri 'none'`, `frame-ancestors 'none'`, dan **Trusted Types**; luncurkan bertahap lewat mode `Report-Only`.
- Pada arsitektur BFF berbasis cookie `HttpOnly`, kombinasikan `SameSite`, validasi `Origin`, dan header `X-CSRF-Token` agar mutasi tidak dapat dipalsukan dari situs pihak ketiga.
- Terapkan masking PII (`BR-05`) untuk tampilan NIK, nomor telepon, dan omzet (integer Rupiah via `Intl.NumberFormat('id-ID', ...)`), serta selalu jalankan `redactAuditPayload` sebelum data masuk ke logger atau error tracker.
- Ingat batas kepatuhan **UU PDP**: masking dan sanitasi frontend saja tidak otomatis memenuhi seluruh kewajiban hukum [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)—tetap dibutuhkan penyaringan DTO dan audit trail server-side serta kajian dasar pemrosesan, retensi, dan tata kelola data bersama fungsi legal/DPO.
- Saat memigrasikan codebase legacy (`localStorage` token dan `dangerouslySetInnerHTML` mentah), audit sink HTML terlebih dahulu, pindahkan kredensial ke cookie `HttpOnly` + CSRF, dan perbarui suite uji ke Vitest 5 + Testing Library + Playwright.

---

## Referensi resmi

- [Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP) — JDIH BPK](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)
- [OWASP Cross-Site Scripting (XSS) Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- [OWASP Cross-Site Request Forgery (CSRF) Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [MDN Content Security Policy (CSP)](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
- [MDN Trusted Types API](https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API)
- [DOMPurify Documentation (cure53)](https://github.com/cure53/DOMPurify)
- [Vitest Documentation — Test Environment (`jsdom`)](https://vitest.dev/guide/environment.html)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M3):

- [ ] Guard route dan kontrol UI menerapkan RBAC/ABAC per tenant (`OWNER`/`ADMIN`/`STAFF`) dan `BR-01`, dengan kontrak backend yang turut memvalidasi peran dan isolasi tenant di setiap endpoint.
- [ ] Seluruh tampilan PII (`NIK`, telepon `BR-05`, omzet, dan catatan pelanggan) tersanitasi lewat DOMPurify dan ter-mask sesuai role operator, serta tidak ada PII mentah yang bocor ke telemetri client maupun query string URL.
- [ ] Header CSP Level 3 (mode Report-Only → enforce) dan proteksi `X-CSRF-Token` pada mutasi BFF sudah terverifikasi bersama pengujian Vitest/Playwright, dan tim sudah mencatat kebutuhan audit trail serta kebijakan retensi server-side.

---

← [13 · Autentikasi & manajemen sesi browser](../13-autentikasi-dan-manajemen-sesi-browser/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) →
