# P06 · Security, SSR & Hydration Model

**Bagian:** 04 · Perbandingan Lintas Framework  
**Level:** Menengah–Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami autentikasi, mitigasi XSS/CSRF, dan SSR dari Bagian III.

> **Ringkasan singkat:** Membandingkan model keamanan dan rendering pada SPA CSR + [BFF](../../05-lampiran/glosarium.md#bff)/PKCE (React 19), BFF RSC + `proxy.ts` (Next.js 16), dan [SSR](../../05-lampiran/glosarium.md#ssr) Hybrid Rendering + [Event replay](../../05-lampiran/glosarium.md#event-replay) (Angular 22), meliputi proteksi [XSS](../../05-lampiran/glosarium.md#xss), [CSRF](../../05-lampiran/glosarium.md#csrf), [CSP](../../05-lampiran/glosarium.md#csp) nonce, [Trusted Types](../../05-lampiran/glosarium.md#trusted-types), serta risiko kebocoran PII pada payload serialisasi.

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. Membandingkan alur autentikasi berbasis cookie `HttpOnly` melalui [BFF](../../05-lampiran/glosarium.md#bff) pada SPA, Next.js `proxy.ts` + DAL, dan Angular `HttpClient` XSRF.
2. Menerapkan pertahanan berlapis terhadap [XSS](../../05-lampiran/glosarium.md#xss) ([DomSanitizer](../../05-lampiran/glosarium.md#dom-sanitizer), [DOMPurify](../../05-lampiran/glosarium.md#dompurify), dan [Trusted Types](../../05-lampiran/glosarium.md#trusted-types)) serta [CSP](../../05-lampiran/glosarium.md#csp) nonce.
3. Mencegah kebocoran data sensitif (seperti NIK atau token rahasia) melalui payload serialisasi HTML, RSC flight payload, maupun `TransferState` Angular.

---

## Analisis & perbandingan

```mermaid
flowchart LR
    A["Request Browser"] --> B["React SPA: Reverse Proxy / BFF Cookie HttpOnly + CSP"]
    A --> C["Next.js 16: proxy.ts + Verifikasi Ulang di DAL + Nonce"]
    A --> D["Angular 22: CSP_NONCE + withXsrfConfiguration + Event Replay"]
```

| Aspek Keamanan & SSR | React 19 + Vite 8 | Next.js 16 App Router | Angular 22 (Signals / SSR) |
|---|---|---|---|
| **Model eksekusi** | 100% Client-Side Rendering (CSR) di browser. | RSC default di server + Client Islands di-hydrate. | CSR atau Hybrid SSR + [Event replay](../../05-lampiran/glosarium.md#event-replay). |
| **Penyimpanan sesi aman** | Cookie `HttpOnly` via BFF (hindari `localStorage` untuk token). | Cookie `HttpOnly` dibaca di `proxy.ts` & diverifikasi ulang di DAL. | Cookie `HttpOnly` + `withXsrfConfiguration` (`X-XSRF-TOKEN`). |
| **Sanitasi HTML dinamis** | JSX auto-escape; wajib [DOMPurify](../../05-lampiran/glosarium.md#dompurify) jika pakai `dangerouslySetInnerHTML`. | Sama pada Client; jangan kirim HTML mentah tak tersanitasi dari RSC. | Auto-escape; [DomSanitizer](../../05-lampiran/glosarium.md#dom-sanitizer) bawaan + [Trusted Types](../../05-lampiran/glosarium.md#trusted-types). |
| **CSP Nonce** | Disuntikkan via Nginx/reverse proxy ke `index.html`. | Di-generate per-request di `proxy.ts` dan dibaca Server Component. | Token DI `CSP_NONCE` menyematkan nonce ke tag `<style>` runtime. |
| **Risiko serialisasi SSR** | Tidak ada payload SSR (hanya API JSON). | Props Server-to-Client terbaca di payload RSC (HTML source). | Data `TransferState` terbaca di tag `<script>` HTML SSR. |

> [!IMPORTANT]
> **Di production:** Pada arsitektur Next.js maupun Angular SSR, `proxy.ts` / guard route hanyalah pemeriksaan awal UX. Setiap endpoint API, Route Handler, dan Server Action tetap wajib memverifikasi sesi serta hak akses (`BR-01`) tepat sebelum menyentuh database.

> [!WARNING]
> **Jebakan:** Mengirim objek `user` atau `customer` utuh dari Server Component Next.js atau `TransferState` Angular ke komponen client dapat menyingkap kolom sensitif (seperti NIK mentah `BR-04`) di HTML sumber halaman walaupun tidak tampil di layar.

---

## Di dunia nyata

- **AntreRapi (React):** Memakai BFF untuk menyembunyikan token OAuth2 dari JavaScript browser serta `DOMPurify` saat menampilkan catatan layanan HTML.
- **NusaMarket (Next.js):** `proxy.ts` memvalidasi cookie dan menyematkan header CSP nonce per request, sementara DAL memproyeksikan hanya field publik saat mengirim props ke Client Component.
- **FinCore Portal (Angular):** Menggunakan `CSP_NONCE`, `withXsrfConfiguration`, `MaskNikPipe`, serta redaksi PII pada `FinCoreGlobalErrorHandler` agar kepatuhan UU PDP (`BR-04`) terjaga penuh.

---

## Latihan refleksi

1. Mengapa menyimpan access token OAuth di `localStorage` lebih berisiko terhadap serangan XSS dibanding memakai cookie `HttpOnly` + `SameSite=Lax` lewat BFF?
2. Jelaskan bagaimana Angular [Event replay](../../05-lampiran/glosarium.md#event-replay) mengatasi masalah klik pengguna yang hilang sebelum [Hydration](../../05-lampiran/glosarium.md#hydration) selesai.
3. Apa saja 3 langkah pencegahan kebocoran PII ketika meneruskan data dari server ke client pada SSR?

---

## Bacaan lanjutan

- [OWASP Cross-Site Scripting Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- [Next.js Docs: Data Security Guide](https://nextjs.org/docs/app/guides/data-security)
- [Angular Docs: Security Best Practices](https://angular.dev/best-practices/security)

---

**Navigasi:** [← P05 · Forms, Validasi & State Management](../P05-forms-validasi-dan-state-management/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P07 · Testing, DX & Build Toolchain →](../P07-testing-dx-dan-build-toolchain/README.md)
