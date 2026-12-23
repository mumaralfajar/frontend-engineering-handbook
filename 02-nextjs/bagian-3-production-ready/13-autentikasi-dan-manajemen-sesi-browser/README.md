# Modul 13 · Autentikasi & Manajemen Sesi Browser

**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami Data Access Layer (`server-only`), `proxy.ts`, dan Route Handlers pada Bagian I–II.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menerapkan alur OAuth/OIDC dengan [PKCE](../../../05-lampiran/glosarium.md#pkce) melalui pola [BFF](../../../05-lampiran/glosarium.md#bff) Route Handler dan menyimpan sesi di [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie) bertanda tangan HMAC-SHA256 (`SameSite=Lax`).
2. Membedakan **optimistic redirect** di [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) dari **verifikasi sesi wajib berulang** di Data Access Layer (`server-only`) dan Server Actions.
3. Merancang silent refresh sesi yang aman di perbatasan server tanpa mengekspos access token maupun refresh token ke `localStorage`.
4. Memigrasi pola autentikasi legacy berbasis `getInitialProps` HOC dan `middleware.ts` ke `proxy.ts` + DAL.

---

## 1. Pola BFF + `HttpOnly` Cookie vs Token di Browser

Menyimpan access token atau refresh token di `localStorage` membuat sesi langsung rentan dicuri oleh skrip XSS pihak ketiga. Di arsitektur App Router Next.js 16, browser cukup memegang **session cookie terenkripsi/bertanda tangan** berbendera `HttpOnly`, `Secure`, dan [`SameSite=Lax`](../../../05-lampiran/glosarium.md#samesite-cookie).

```mermaid
sequenceDiagram
    participant Browser as Browser
    participant Proxy as src/proxy.ts
    participant BFF as Route Handler /api/auth/*
    participant DAL as DAL (server-only)
    Browser->>Proxy: GET /account
    Proxy-->>Browser: Redirect optimistik ke /login jika cookie kosong
    Browser->>BFF: GET /api/auth/callback?code=...
    BFF-->>Browser: Set-Cookie: nusamarket_session=... (HttpOnly; Secure; SameSite=Lax)
    Browser->>DAL: Render /account atau panggil Server Action
    DAL->>DAL: Verifikasi tanda tangan & expiry cookie ulang (defense-in-depth)
```

---

## 2. Optimistic Redirect di `proxy.ts` & Defense-in-Depth di DAL

Di Next.js 16, file [`kode/src/proxy.ts`](kode/src/proxy.ts) mengekspor `export function proxy(request: NextRequest)`. Tugasnya hanyalah melakukan **pemeriksaan cepat (optimistic check)** keberadaan cookie agar pengguna yang jelas belum login langsung diarahkan ke `/login`.

Namun `proxy.ts` **bukan satu-satunya gerbang keamanan**:

- Setiap fungsi Data Access Layer ([`kode/src/server/auth-dal.ts`](kode/src/server/auth-dal.ts)) dan Server Action wajib memanggil `requireSession(cookieHeader)` untuk memverifikasi tanda tangan kriptografis serta masa berlaku sesi.
- Jika seseorang memanggil Server Action atau endpoint internal secara langsung dengan cookie palsu, DAL menolaknya dengan tegas.

> [!WARNING]
> **Jebakan:** Mengandalkan pemeriksaan `cookies().has('nusamarket_session')` di `proxy.ts` saja tanpa memverifikasi tanda tangan token dan role di DAL/Server Action membuka celah bypass autentikasi jika penyerang mengirim cookie palsu atau memanggil rute yang tidak tercakup matcher.

---

## 3. Silent Refresh Aman & Integrasi Keycloak OIDC

Saat masa berlaku sesi mendekati batas kedaluwarsa, endpoint [`kode/src/app/api/auth/refresh/route.ts`](kode/src/app/api/auth/refresh/route.ts) menukar refresh token yang tersimpan aman di sisi server/BFF lalu menerbitkan ulang session cookie baru dengan `Set-Cookie`. Client Component tidak pernah menyentuh refresh token mentah.

> [!IMPORTANT]
> **Di production:** Gunakan secret HMAC atau enkripsi AES-256-GCM dari environment runtime server (`SESSION_SECRET` — helper `resolveSessionSecret()` di contoh **gagal tertutup** di luar `development`/`test` bila secret kosong), aktifkan `Secure` pada cookie HTTPS, validasi `Origin` penuh pada endpoint `/api/auth/refresh`, dan ikat alur login OIDC ke parameter `state` + `code_challenge` (`S256`) untuk mencegah serangan CSRF callback dan authorization code interception.

> [!NOTE]
> **Batas simulasi offline:** Store transaksi OAuth (`startOAuthTransaction`/`consumeOAuthTransaction`), fungsi `exchangeAuthorizationCode`, dan rotasi refresh token (`issueRefreshToken`/`rotateRefreshToken`) di [`kode/src/server/session-cookie.ts`](kode/src/server/session-cookie.ts) adalah **simulasi in-memory** agar dapat diuji tanpa Keycloak/Redis. **Jangan gunakan simulasi ini langsung di production**; ganti dengan pemanggilan server-side ke token endpoint IdP asli dan store terdistribusi.

---

## 4. Jembatan Legacy: Auth HOC `getInitialProps` & `middleware.ts`

Pada Pages Router lama, banyak proyek membungkus halaman dengan Higher-Order Component `withAuth(Page)` berbasis `getInitialProps` atau masih memakai `middleware.ts` dengan logika verifikasi token berat di Edge runtime.

Di App Router Next.js 16:

1. Ganti `middleware.ts` menjadi `src/proxy.ts` (`export function proxy`) khusus untuk routing/redirect ringan dan security headers.
2. Pindahkan verifikasi sesi penuh ke `DAL` (`"server-only"`) yang dipanggil oleh Server Component dan Server Actions.

---

## Latihan

1. **Latihan 1 — Generator PKCE `code_verifier` & `S256` (`solusi/latihan-1`):** Buat fungsi pembuat `code_verifier` acak URL-safe dan `code_challenge` SHA-256 Base64URL untuk alur OIDC PKCE.
2. **Latihan 2 — Penandatangan Cookie HMAC-SHA256 (`solusi/latihan-2`):** Implementasikan `signSessionPayload` dan `verifySessionPayload` yang menolak payload termodifikasi maupun token kedaluwarsa.
3. **Latihan 3 — Penjaga Ganda `proxy` & `requireSession` (`solusi/latihan-3`):** Buat matcher rute terlindungi untuk `proxy.ts` serta fungsi verifikasi ulang DAL yang memblokir cookie palsu.
4. **Latihan 4 — Adapter Migrasi `middleware.ts` & `getInitialProps` (`solusi/latihan-4`):** Tulis fungsi audit yang memetakan pola auth legacy ke pembagian tanggung jawab `proxy.ts` vs `server-only` DAL.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [x] `proxy.ts` mengelola redirect optimistik sesi untuk rute terproteksi (`/account`) dan setiap DAL (`server-only`) serta Server Action wajib memverifikasi ulang tanda tangan sesi pada [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md).

---

← [12 · Performa rendering & pengalaman pengguna](../../bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) →
