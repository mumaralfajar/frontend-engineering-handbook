# Modul 14 · Otorisasi, XSS/CSRF Hardening & UU PDP

**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami `proxy.ts`, BFF cookie, dan isolasi Data Access Layer pada Modul 13.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membangun [Content-Security-Policy (CSP)](../../../05-lampiran/glosarium.md#csp) dengan cryptographic nonce dinamis di [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) serta security headers statis di `next.config.ts` untuk meredam serangan [XSS](../../../05-lampiran/glosarium.md#xss).
2. Mengamankan mutasi dengan perlindungan [CSRF](../../../05-lampiran/glosarium.md#csrf) bawaan Server Actions dan validasi ketat header `Origin` / `Host` di Route Handlers.
3. Menerapkan otorisasi [RBAC](../../../05-lampiran/glosarium.md#rbac) / [ABAC](../../../05-lampiran/glosarium.md#abac) serta penyaringan DTO + masking PII sesuai [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) di Data Access Layer.
4. Memigrasi header CSP statis `unsafe-inline` di konfigurasi Nginx lama ke nonce dinamis per-request di `proxy.ts`.

---

## 1. CSP Cryptographic Nonce Dinamis di `proxy.ts`

Header CSP statis dengan `script-src 'unsafe-inline'` tidak mampu menahan injeksi skrip XSS. Di Next.js 16, kita membangkitkan nonce acak per-request di [`kode/src/proxy.ts`](kode/src/proxy.ts) dan meneruskannya ke header `Content-Security-Policy` (`script-src 'self' 'nonce-<nilai>' 'strict-dynamic'`, `style-src 'self' 'nonce-<nilai>'` tanpa `'unsafe-inline'`) serta `x-nonce`.

```mermaid
flowchart TD
    Req["Request masuk"] --> Proxy["src/proxy.ts (crypto.randomUUID nonce)"]
    Proxy -->|"Set x-nonce & CSP header"| Next["Server Component / Route Handler"]
    Proxy -->|"Header statis next.config.ts"| Sec["X-Content-Type-Options, Referrer-Policy"]
    Next -->|"Mutasi POST /api/v1/orders"| Origin["Validasi Origin/Host (CSRF Guard)"]
    Origin -->|"Lolos"| ABAC["RBAC/ABAC + UU PDP PII Masking"]
```

Header keamanan statis seperti `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, dan `Permissions-Policy` cukup dikonfigurasi sekali pada `headers()` di [`kode/next.config.ts`](kode/next.config.ts).

---

## 2. CSRF Guard & Validasi `Origin` pada Route Handlers

Server Actions Next.js secara bawaan membandingkan header `Origin` terhadap `Host` (atau `x-forwarded-host`). Namun untuk Route Handlers (`route.ts`) yang menerima request `POST`/`PATCH`/`DELETE` memakai `HttpOnly` cookie, Anda tetap wajib memvalidasi `Origin` secara eksplisit.

Fungsi `isAllowedOrigin(request, allowedOrigins)` di [`kode/src/lib/security-policy.ts`](kode/src/lib/security-policy.ts) membandingkan origin lengkap (`skema + host + port` lewat `parsed.origin`) dan menolak request lintas-origin maupun beda skema (mis. `http://` saat allowlist mengharuskan `https://`) dengan HTTP `403` sebelum logika bisnis dijalankan. Handler `POST /api/v1/orders` juga memverifikasi cookie sesi bertanda tangan HMAC (`nusamarket_session`, gagal tertutup di luar `development`/`test`) alih-alih mempercayai header identitas buatan client.

> [!WARNING]
> **Jebakan:** Mengizinkan wildcard `Access-Control-Allow-Origin: *` atau menonaktifkan cek `Origin` pada Route Handler yang mengandalkan cookie sesi membuka celah serangan CSRF dari situs eksternal.

---

## 3. RBAC/ABAC, DTO Ketat & Kepatuhan UU PDP

Sesuai aturan `BR-04` NusaMarket dan prinsip minimalisasi data **UU PDP**:

- Periksa bukan hanya role pengguna (`RBAC`), tetapi juga kepemilikan resource (`ABAC`: `actor.userId === order.ownerId`, kecuali `MERCHANT_ADMIN`).
- Masking atribut PII sensitif (NIK, email, nomor telepon) sebelum data masuk ke log atau payload publik (`maskEmail`, `maskNik`).

> [!IMPORTANT]
> **Di production:** Aktifkan fitur eksperimental React `experimental_taintObjectReference` / `taintUniqueValue` atau pertahankan proyeksi DTO eksplisit di DAL `"server-only"` agar objek database internal tidak pernah terserialisasi ke payload RSC browser.

---

## 4. Jembatan Legacy: CSP `unsafe-inline` di Nginx Statis

Pada infrastruktur lama, tim sering memasang satu baris CSP statis di `nginx.conf` memakai `'unsafe-inline'` agar skrip inline Next.js lama tetap berjalan.

Di Next.js 16 App Router, pindahkan generasi CSP ke `src/proxy.ts` sehingga setiap request mendapat nonce kriptografis unik tanpa perlu melonggarkan kebijakan dengan `'unsafe-inline'`.

---

## Latihan

1. **Latihan 1 — Builder CSP Nonce Ketat (`solusi/latihan-1`):** Buat generator string header `Content-Security-Policy` dengan nonce dan pastikan menolak skrip `'unsafe-inline'` atau `'unsafe-eval'`.
2. **Latihan 2 — Validator `Origin` & `Sec-Fetch-Site` (`solusi/latihan-2`):** Implementasikan guard CSRF untuk Route Handler yang menolak request `POST` dari origin asing dengan status `403`.
3. **Latihan 3 — RBAC/ABAC & Masking PII UU PDP (`solusi/latihan-3`):** Buat fungsi otorisasi kepemilikan pesanan dan masker NIK/email agar sesuai prinsip minimalisasi data UU PDP.
4. **Latihan 4 — Auditor Header CSP Nginx Legacy (`solusi/latihan-4`):** Tulis fungsi audit yang mendeteksi arahan berbahaya (`unsafe-inline`, `*` wildcard) pada konfigurasi CSP statis lama.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [x] `proxy.ts` menyuntikkan header keamanan CSP cryptographic nonce dinamis, Route Handler memvalidasi `Origin`, dan DAL menerapkan masking PII UU PDP pada [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md).

---

← [13 · Autentikasi & manajemen sesi browser](../13-autentikasi-dan-manajemen-sesi-browser/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) →
