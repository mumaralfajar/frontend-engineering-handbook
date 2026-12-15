# Modul 14 · Otorisasi, XSS/CSRF hardening & UU PDP

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 13 · Autentikasi & manajemen sesi browser](../13-autentikasi-dan-manajemen-sesi-browser/README.md), [RBAC](../../../05-lampiran/glosarium.md#rbac), [XSS](../../../05-lampiran/glosarium.md#xss), [CSP](../../../05-lampiran/glosarium.md#csp), [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp), Node.js `>= 26`, dan pnpm `>= 10`

Setelah autentikasi memastikan siapa pengguna konsol **AntreRapi** (`PT Antre Rapi Nusantara`), lapisan berikutnya adalah **otorisasi** serta pertahanan terhadap injeksi skrip (**XSS**), pemalsuan permintaan lintas situs (**CSRF**), dan kebocoran data pribadi pelanggan sesuai **UU No. 27 Tahun 2022 (UU PDP)**. Menyembunyikan tombol di UI React **bukan** pengamanan data jika API backend tidak memverifikasi hak akses, sementara satu kolom catatan pelanggan yang di-render dengan `dangerouslySetInnerHTML` tanpa sanitasi cukup untuk mengambil alih sesi operator.

Modul ini membahas evaluasi **RBAC + ABAC** di sisi UI sebagai peningkatan UX (menyertakan isolasi `tenantSlug` `BR-01`), sanitasi HTML menggunakan [DOMPurify](../../../05-lampiran/glosarium.md#dompurify), header **Content Security Policy (CSP)** + [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types), proteksi **CSRF** saat berbicara ke BFF, serta masking PII (`BR-05`) untuk NIK, nomor telepon, saldo, dan log audit.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Merancang policy evaluator **RBAC + ABAC** (`canPerformAction`) yang memeriksa peran (`OWNER`/`ADMIN`/`STAFF`) sekaligus kecocokan `tenantSlug` (`BR-01`) dengan kesadaran penuh bahwa otorisasi mutlak berada di server.
2. Membersihkan HTML tidak tepercaya sebelum masuk ke DOM menggunakan **DOMPurify** dan menyusun header **CSP Level 3** dengan `nonce` serta `require-trusted-types-for 'script'`.
3. Menerapkan proteksi **CSRF** (`XSRF-TOKEN` → header `X-CSRF-Token`) pada permintaan mutasi ke BFF.
4. Mengimplementasikan masking data pribadi (`BR-05`) untuk NIK, nomor telepon, omzet, dan redaksi payload log observabilitas sesuai prinsip **UU PDP**.

---

## Konsep

```mermaid
flowchart LR
    A["Input User / Catatan HTML"] --> B["DOMPurify (Whitelist Tag)"]
    B --> C["CSP + Trusted Types (Browser Gate)"]
    D["Mutasi ke BFF"] --> E["Header X-CSRF-Token + Cookie SameSite"]
    F["Data PII (NIK / Telepon)"] --> G["Masking Role-Based & Audit Redactor (UU PDP)"]
```

### Masalah yang diselesaikan

Aplikasi SaaS operasional sering mencampur batas UX dengan batas keamanan. Pertama, developer mengira `if (role === 'OWNER')` di komponen React sudah mengamankan endpoint penagihan. Kedua, catatan pelanggan berformat rich text langsung dimasukkan ke `dangerouslySetInnerHTML` tanpa whitelist tag. Ketiga, NIK dan nomor telepon pelanggan ikut terkirim mentah ke log error atau ditampilkan penuh ke seluruh staf kasir (`BR-05`).

### 1. RBAC + ABAC di UI vs Otorisasi Backend

Pengecekan `canPerformAction(subject, action, resource)` dan `getVisibleMenuItems(subject, resource)` di React bertujuan merapikan UI—misalnya menyembunyikan menu maupun route penagihan bagi `STAFF`. Namun, setiap pemeriksaan di browser dapat dilewati lewat DevTools; karena itu backend wajib selalu mengevaluasi ulang klaim JWT dan kepemilikan `tenantSlug` (`BR-01`).

### 2. Sanitasi DOMPurify, CSP & Trusted Types

- **DOMPurify** membersihkan payload berbahaya seperti `<script>` atau `<img src=x onerror=alert(1)>` sambil mempertahankan tag format aman (`<strong>`, `<p>`) melalui daftar putih (`ALLOWED_TAGS` & `ALLOWED_ATTR: []`).
- **CSP Level 3 + Trusted Types** menjadi pertahanan berlapis di level browser dengan melarang eksekusi skrip inline tanpa `'nonce-...'`, menutup `object-src 'none'`, mencegah clickjacking via `frame-ancestors 'none'`, mengizinkan policy `trusted-types dompurify`, dan mewajibkan `require-trusted-types-for 'script'`.

### 3. Proteksi CSRF BFF & Privasi UU PDP (`BR-05`)

Saat konsol React berbicara ke BFF memakai cookie sesi, browser otomatis melampirkan cookie pada request lintas situs. Membaca token `XSRF-TOKEN` dan mengirimnya kembali di header custom `X-CSRF-Token` memastikan hanya aplikasi resmi pada origin yang sama yang dapat melakukan mutasi. Untuk kepatuhan **UU PDP**, nomor telepon (`0812-****-8901`), NIK (`3171********0001`), dan omzet disensor sesuai peran, serta disensor sebelum tercatat di log audit.

### Legacy Bridge Note

Aplikasi React lama sering langsung menyuntikkan HTML dari database ke komponen rich text tanpa sanitasi:

```tsx
// Pseudo-code, tidak untuk dijalankan
<div dangerouslySetInnerHTML={{ __html: customerNoteFromApi }} />
```

Dalam migrasi codebase lama, audit seluruh pemakaian `dangerouslySetInnerHTML` dan `innerHTML`, lalu bungkus seluruh sumber HTML eksternal dengan DOMPurify dan aktifkan header CSP bertahap via `Content-Security-Policy-Report-Only`.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m14-security-uupdp`) mengimplementasikan policy RBAC/ABAC, sanitasi DOMPurify, generator CSP, helper CSRF, serta masking UU PDP.

### Langkah 1 · Policy RBAC + ABAC (`BR-01`)

```typescript
// File: src/security/access-policy.ts
// ...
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
```

### Langkah 2 · Sanitasi DOMPurify & Builder Header CSP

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

### Langkah 3 · Masking PII & Redaksi Log Audit (`BR-05`)

```typescript
// File: src/security/pdp-masking.ts
// ...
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

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-3-production-ready/14-otorisasi-xss-csrf-hardening-dan-uu-pdp/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 14 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah mengandalkan komponen `<CanPerform>` di React sebagai satu-satunya kontrol akses. Backend wajib memvalidasi role serta isolasi `tenantSlug` pada setiap request, dan log telemetry wajib melewati fungsi redaksi PII (`BR-05`).

- **Gunakan daftar putih ketat pada DOMPurify:** Tetapkan `ALLOWED_TAGS` dan `ALLOWED_ATTR: []` sekecil mungkin sesuai kebutuhan format teks.
- **Aktifkan `frame-ancestors 'none'` di CSP:** Mencegah aplikasi disematkan dalam `<iframe>` situs berbahaya untuk serangan clickjacking.
- **Sensor PII sebelum masuk ke error tracker/logger:** Pastikan `nik` maupun `customerPhone` mentah tidak pernah dikirim dalam breadcrumb Sentry atau log HTTP.
- **Uji sanitasi DOMPurify memakai `jsdom`:** DOMPurify mengandalkan perilaku `DOMParser`/HTML template penuh, sehingga suite Vitest yang menguji sanitasi HTML perlu menggunakan `environment: 'jsdom'` alih-alih `happy-dom`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menyensor XSS secara manual memakai regex seperti `.replace(/<script>/gi, '')` mudah ditembus oleh payload `<img src=x onerror=alert(1)>`, variasi huruf besar-kecil, atau encoding HTML.

### 1. Memakai `dangerouslySetInnerHTML` tanpa DOMPurify

```tsx
// Pseudo-code, tidak untuk dijalankan
<div dangerouslySetInnerHTML={{ __html: dirtyHtml }} />
```

**Akibatnya:** Payload `<img src=x onerror=fetch(...)>` langsung mengeksekusi JavaScript berbahaya di browser operator. **Perbaikannya:**

```tsx
// Kode benar: bersihkan dahulu memakai DOMPurify sebelum me-render ke DOM
const cleanHtml = sanitizeCustomerNoteHtml(dirtyHtml);
<div dangerouslySetInnerHTML={{ __html: cleanHtml }} />
```

### 2. Mengevaluasi role tanpa memeriksa `tenantSlug` (`BR-01`)

```typescript
// Pseudo-code, tidak untuk dijalankan
const allowed = subject.role === 'OWNER'; // OWNER cabang A bisa mengakses cabang B!
```

**Akibatnya:** Pengguna dengan peran tinggi di satu outlet bisa mengakses kontrol UI atau cache milik cabang lain. **Perbaikannya:**

```typescript
// Kode benar: gabungkan pengecekan role dengan kecocokan tenantSlug
const allowed = canPerformAction(subject, 'MANAGE_BILLING', resource);
```

---

## Di dunia nyata

Aplikasi kesehatan, klinik kecantikan, dan fintech di Indonesia tunduk pada **UU PDP** yang mewajibkan perlindungan data pribadi pelanggan dari akses internal berlebih maupun kebocoran skrip XSS. Memadukan RBAC/ABAC berlapis, DOMPurify, header CSP + Trusted Types, proteksi CSRF BFF, dan redaksi PII menjaga keamanan konsol AntreRapi di lingkungan production.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Buat evaluator `canAccessBooking` yang menegakkan kecocokan tenant dan hierarki peran ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* `OWNER` dari tenant lain tetap ditolak (`false`), sedangkan `ADMIN` di tenant yang sama lulus untuk aksi `STAFF`.
2. **[Menengah]** Bangun komponen `SafeRichNote` dengan `dompurify` untuk membersihkan HTML catatan pelanggan ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* Tag `<script>` dan atribut `onerror` hilang di DOM, sementara tag `<strong>` tetap tampil.
3. **[Menengah]** Implementasikan helper `buildCspDirective` dan `attachCsrfHeader` untuk mutasi BFF ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Header CSP memuat `'nonce-...'` dan `require-trusted-types-for 'script'`, serta `X-CSRF-Token` terpasang pada header.
4. **[Tantangan]** Buat utilitas UU PDP `maskNik`, `maskPhone`, dan `redactPiiForLog` ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* NIK `3171000000000001` menjadi `3171********0001` dan log audit tidak memuat data mentah.

---

## Ringkasan

- Gunakan **RBAC + ABAC** (`tenantSlug` + role) di React untuk meningkatkan UX, sambil tetap menegakkan otorisasi sesungguhnya di backend.
- Bersihkan HTML eksternal dengan **DOMPurify** dan perkuat browser dengan **CSP Level 3** + **Trusted Types**.
- Lindungi endpoint mutasi BFF berbasis cookie dengan token **CSRF** (`X-CSRF-Token`).
- Terapkan masking PII (`BR-05`) untuk NIK, nomor telepon, omzet, dan log observabilitas sesuai kepatuhan **UU PDP**.

---

## Referensi resmi

- [OWASP Cross-Site Scripting (XSS) Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- [OWASP Cross-Site Request Forgery (CSRF) Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [MDN Content Security Policy (CSP) & Trusted Types](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
- [DOMPurify Documentation](https://github.com/cure53/DOMPurify)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M3):

- [ ] Guard route dan kontrol UI menerapkan RBAC/ABAC per tenant (`OWNER`/`ADMIN`/`STAFF`) dan `BR-01`.
- [ ] Seluruh tampilan PII (`NIK`, telepon `BR-05`, dan catatan pelanggan) tersanitasi dan ter-mask sesuai role operator.

---

← [13 · Autentikasi & manajemen sesi browser](../13-autentikasi-dan-manajemen-sesi-browser/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) →
