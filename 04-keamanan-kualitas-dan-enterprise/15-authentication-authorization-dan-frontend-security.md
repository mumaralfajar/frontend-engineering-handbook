# Bab 15: Authentication, Authorization & Frontend Security

> **Bagian:** 04 — Keamanan, Kualitas & Skala Enterprise | **Level:** Senior → Architect | **Prasyarat:** [Bab 01](../01-fondasi/01-web-platform-dan-browser-internals.md), [Bab 12](../03-state-data-dan-rendering/12-integrasi-api-realtime-dan-backend.md) | **Estimasi Baca:** 55 menit

[Daftar Isi](../README.md) | [← Bab 14: SSR, Meta-Framework & Performa Web](../03-state-data-dan-rendering/14-ssr-meta-framework-dan-performa-web.md) | [Bab Berikutnya: Testing, Quality Engineering & Observability →](./16-testing-quality-engineering-dan-observability.md)

---

## Mengapa Keamanan Frontend Adalah Lapisan Pertahanan Kritis?

Banyak engineer menganggap keamanan cukup ditangani backend ("yang penting API punya JWT check"). Kenyataannya, jika frontend menaruh JWT di `localStorage`, satu celah **XSS (Cross-Site Scripting)** dari library analitik atau rich-text HTML sudah cukup bagi penyerang untuk mencuri token ratusan ribu pengguna dan mengambil alih akun mereka secara sah dari browser manapun.

---

## 1. Protokol Modern: OAuth 2.0 + OIDC dengan Authorization Code + PKCE

Untuk aplikasi web modern (SPA & SSR), **Implicit Flow (`response_type=token`) sudah deprecated** karena menaruh `access_token` di URL fragment (`#access_token=...`) yang rawan bocor lewat *browser history*, *referrer header*, dan ekstensi browser.

Standar wajib saat ini adalah **Authorization Code Flow + PKCE (Proof Key for Code Exchange)**, baik menggunakan IdP seperti **Keycloak**, **Auth0**, **Clerk**, maupun **Microsoft Entra ID**.

```mermaid
sequenceDiagram
    participant U as "Browser (React / Angular)"
    participant BFF as "BFF Gateway (Opsional / Terbaik)"
    participant IDP as "Identity Provider (Keycloak / Auth0)"
    participant API as "Resource API"

    U->>IDP: 1. Redirect /authorize + code_challenge (SHA256 dari code_verifier)
    IDP-->>U: 2. User Login + Consent -> Redirect balik dengan ?code=XYZ
    U->>BFF: 3. Kirim authorization code (+ code_verifier)
    BFF->>IDP: 4. Tukar code + client_secret + code_verifier via back-channel
    IDP-->>BFF: 5. Kembalikan access_token + refresh_token + id_token
    BFF-->>U: 6. Set HttpOnly Secure SameSite Cookie (Session ID)
    U->>BFF: 7. Panggil /api/orders (Browser otomatis kirim Cookie)
    BFF->>API: 8. Teruskan dengan Authorization: Bearer access_token
```

---

## 2. ADR Kritis: Strategi Penyimpanan Token di Browser

| Strategi | Cara Kerja | Ketahanan Terhadap XSS | Ketahanan Terhadap CSRF | Rekomendasi Arsitektur |
| :--- | :--- | :--- | :--- | :--- |
| **1. `localStorage` / `sessionStorage`** | Access & Refresh Token disimpan di Web Storage dan dibaca JS. | **Sangat Rentan** — satu script XSS (`localStorage.getItem`) langsung mencuri token jangka panjang. | Aman (karena dikirim manual di header). | **HINDARI untuk aplikasi bisnis, SaaS sensitif, & fintech.** |
| **2. In-Memory Access Token + `HttpOnly` Refresh Cookie** | Access token pendek (5–15 mnt) hanya di variabel memori JS; refresh token di cookie `HttpOnly; Secure; SameSite=Lax/Strict`. | **Cukup Kuat** — refresh token tidak pernah bisa dibaca JS; akses token hilang saat tab ditutup. | Butuh proteksi CSRF pada endpoint `/refresh` (SameSite + CSRF header). | Pilihan solid untuk **SPA murni tanpa server BFF** (via OIDC / Auth0 / Keycloak). |
| **3. BFF (Backend-for-Frontend) Session Cookie** | Browser **tidak pernah memegang token OAuth** sama sekali; hanya memegang *encrypted HttpOnly session cookie* ke domain BFF. | **Tertinggi (Gold Standard)** — bahkan jika XSS terjadi, penyerang tidak bisa mengekstrak *refresh/access token* keluar browser. | Wajib proteksi `SameSite=Lax`, `Origin` header validation, dan Double-Submit/Anti-CSRF Token pada mutasi. | **Wajib untuk Enterprise Banking, Healthcare, ERP, & Next.js / Angular SSR.** |

---

## 3. Silent Refresh Token Queue: Mencegah Refresh Storm Saat 5 Request `401` Bersamaan!

Skenario klasik production: pengguna membuka dashboard yang langsung menembak 5 endpoint paralel (`/me`, `/notifications`, `/orders`, `/metrics`, `/permissions`). Tepat saat itu `access_token` kedaluwarsa, sehingga kelima endpoint mengembalikan `401 Unauthorized` secara bersamaan!

Jika tanpa antrean (*Mutex / Single-Flight Queue*), frontend akan memanggil endpoint `/auth/refresh` **5 kali berturut-turut**! Dengan **Refresh Token Rotation** di sisi server, panggilan refresh ke-2 bisa dianggap *token reuse attack* sehingga seluruh sesi pengguna langsung dicabut (*forced logout*).

### Implementasi React 19+ (Fetch Wrapper / Axios Single-Flight Queue)

```typescript
// authFetchClient.ts — Single-Flight Refresh Promise Queue di React
let accessTokenMemory: string | null = null;
let refreshInFlightPromise: Promise<string> | null = null;

export function setInMemoryAccessToken(token: string | null): void {
  accessTokenMemory = token;
}

async function performSilentRefresh(): Promise<string> {
  // Jika refresh sedang berjalan, semua request 401 lain menunggu Promise YANG SAMA!
  if (!refreshInFlightPromise) {
    refreshInFlightPromise = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include", // Mengirim HttpOnly Refresh Cookie
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Refresh session expired");
        const data = (await res.json()) as { accessToken: string };
        accessTokenMemory = data.accessToken;
        return data.accessToken;
      })
      .finally(() => {
        refreshInFlightPromise = null;
      });
  }
  return refreshInFlightPromise;
}

export async function secureFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const withAuthHeaders = (token: string | null): Headers => {
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return headers;
  };

  let response = await fetch(input, { ...init, headers: withAuthHeaders(accessTokenMemory) });

  if (response.status === 401) {
    try {
      const freshToken = await performSilentRefresh();
      response = await fetch(input, { ...init, headers: withAuthHeaders(freshToken) });
    } catch {
      accessTokenMemory = null;
      window.location.assign("/login?reason=session_expired");
      throw new Error("Sesi berakhir");
    }
  }
  return response;
}
```

### Implementasi Angular v19+ (`HttpInterceptorFn` + `BehaviorSubject` Queue)

```typescript
// auth-refresh.interceptor.ts — Functional HttpInterceptor dengan Queue Anti-Race-Condition
import {
  HttpErrorResponse,
  type HttpHandlerFn,
  type HttpInterceptorFn,
  type HttpRequest,
} from "@angular/common/http";
import { inject } from "@angular/core";
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from "rxjs";
import { AuthSessionService } from "./auth-session.service";

// State modul interceptor untuk single-flight mutex refresh
let isRefreshing = false;
const refreshedToken$ = new BehaviorSubject<string | null>(null);

function attachToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}

export const authRefreshInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthSessionService);

  // Jangan intercept endpoint login/refresh itu sendiri agar tidak infinite loop!
  if (req.url.includes("/auth/refresh") || req.url.includes("/auth/login")) {
    return next(req);
  }

  return next(attachToken(req, auth.getAccessToken())).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        return handle401WithQueue(req, next, auth);
      }
      return throwError(() => error);
    })
  );
};

function handle401WithQueue(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  auth: AuthSessionService
) {
  if (!isRefreshing) {
    isRefreshing = true;
    refreshedToken$.next(null);

    return auth.refreshAccessToken$().pipe(
      switchMap((newToken) => {
        isRefreshing = false;
        refreshedToken$.next(newToken);
        return next(attachToken(req, newToken));
      }),
      catchError((refreshErr) => {
        isRefreshing = false;
        auth.forceLogout();
        return throwError(() => refreshErr);
      })
    );
  }

  // Request ke-2..ke-5 menunggu di sini sampai refreshedToken$ memancarkan token baru!
  return refreshedToken$.pipe(
    filter((token): token is string => token !== null),
    take(1),
    switchMap((token) => next(attachToken(req, token)))
  );
}
```

---

## 4. Authorization UI: RBAC & ABAC (Side-by-Side)

> **Prinsip Emas Keamanan**: Menyembunyikan tombol "Approve Transfer" di React atau Angular hanyalah **fitur UX**, bukan batas keamanan! Backend **wajib** tetap memvalidasi RBAC/ABAC pada setiap request API.

- **RBAC (Role-Based Access Control)**: Hak akses berbasis peran statis (`ADMIN`, `FINANCE_MAKER`, `FINANCE_CHECKER`).
- **ABAC (Attribute-Based Access Control)**: Hak akses berbasis atribut dinamis, misalnya *"User boleh menyetujui transaksi hanya jika `permission === 'TX_APPROVE'` DAN `tx.createdBy !== currentUser.id` (Four-Eyes Principle) DAN `tx.amount <= user.approvalLimit`."*

```tsx
// PermissionGate.tsx (React 19+)
import type { ReactNode } from "react";
import { useAuthPermissions } from "./useAuthPermissions";

export function PermissionGate({
  requires,
  allowed = true,
  fallback = null,
  children,
}: {
  requires: string;
  allowed?: boolean; // Tambahan kondisi ABAC seperti four-eyes principle
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const { hasPermission } = useAuthPermissions();
  return hasPermission(requires) && allowed ? <>{children}</> : <>{fallback}</>;
}
```

```typescript
// has-permission.directive.ts (Angular v19+ Structural Directive dengan Effect)
import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from "@angular/core";
import { AuthSessionService } from "./auth-session.service";

@Directive({ selector: "[appHasPermission]" })
export class HasPermissionDirective {
  readonly appHasPermission = input.required<string>();
  readonly appHasPermissionCondition = input<boolean>(true); // Dukungan kondisi ABAC tambahan

  private readonly tpl = inject(TemplateRef<unknown>);
  private readonly vcr = inject(ViewContainerRef);
  private readonly auth = inject(AuthSessionService);
  private hasRendered = false;

  constructor() {
    effect(() => {
      const allowed =
        this.auth.hasPermission(this.appHasPermission()) &&
        this.appHasPermissionCondition();

      if (allowed && !this.hasRendered) {
        this.vcr.createEmbeddedView(this.tpl);
        this.hasRendered = true;
      } else if (!allowed && this.hasRendered) {
        this.vcr.clear();
        this.hasRendered = false;
      }
    });
  }
}
```

---

## 5. Security Hardening: XSS, CSRF, CSP, Trusted Types & Secrets Hygiene

1. **XSS (Cross-Site Scripting)**:
   - React otomatis meng-escape teks JSX `{userInput}`, sementara Angular meng-escape interpolasi `{{ userInput }}` dan menyanitasi `[innerHTML]` lewat **`DomSanitizer`**.
   - Bahaya muncul saat merender HTML eksternal: di React gunakan **`DOMPurify.sanitize(rawHtml)`** sebelum `dangerouslySetInnerHTML`; di Angular gunakan library sanitasi ketat (DOMPurify wrapper) dan **jangan pernah** memanggil `bypassSecurityTrustHtml()` pada input yang berasal dari user!
   - Gunakan juga header browser **Trusted Types** untuk mencegah injeksi DOM XSS pada aplikasi high-security.
2. **CSRF (Cross-Site Request Forgery)**:
   - Wajib bila autentikasi memakai Cookies (termasuk BFF): set `SameSite=Lax` (atau `Strict` untuk portal internal), `Secure`, `HttpOnly`, validasi header `Origin`/`Referer` di backend, serta tambahkan *Anti-CSRF Double-Submit Token* (`X-CSRF-Token`) pada mutasi `POST`/`PUT`/`DELETE`.
3. **Content Security Policy (CSP) & Clickjacking**:
   - Konfigurasikan header HTTP dari server/CDN:
     - `Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-RANDOM'; object-src 'none'; frame-ancestors 'none';`
     - `frame-ancestors 'none'` (atau `X-Frame-Options: DENY`) memblokir serangan **Clickjacking** (situs berbahaya menyisipkan aplikasi kamu dalam `<iframe>` transparan).
4. **Secrets Hygiene**:
   - **Segala sesuatu yang diawali `VITE_`, `NEXT_PUBLIC_`, atau ada di `environment.ts` Angular akan terbaca publik di bundle JavaScript browser!** Jangan pernah menaruh API Secret Key, Database URL, atau Client Secret di frontend. Taruh secret tersebut di BFF atau Next.js Server Action/Route Handler.
   - Jalankan `pnpm audit` / Dependabot / Snyk di CI secara berkala untuk mendeteksi CVE pada dependensi pihak ketiga.

---

## 6. Anti-Pattern (Bad) vs Production Best Practice (Good)

```tsx
// BAD (React): Mengabaikan sanitasi HTML + menyimpan token di localStorage + secret key bocor!
const STRIPE_SECRET = import.meta.env.VITE_STRIPE_SECRET_KEY; // Terbaca di DevTools Network/Sources!
localStorage.setItem("access_token", jwt);
return <div dangerouslySetInnerHTML={{ __html: userBioFromApi }} />;

// GOOD (React / Angular):
// 1. Secret key tetap di server / BFF.
// 2. Session dikelola oleh HttpOnly Cookie (BFF) atau In-Memory Access Token + HttpOnly Refresh.
// 3. Sanitasi ketat sebelum injeksi HTML apa pun:
import DOMPurify from "dompurify";
return <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(userBioFromApi) }} />;
```

---

## 7. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **Auth Legacy**: Aplikasi SPA lama sering memakai **OAuth Implicit Flow** atau menyimpan JWT langsung di `localStorage` dengan `angular-oauth2-oidc` / `oidc-client` versi lama. Migrasi bertahap disarankan menuju **Authorization Code + PKCE** (atau BFF proxy di depan SPA sehingga kode frontend bahkan bisa disederhanakan tanpa manajemen token OIDC manual di browser).
- **Angular Legacy**: Interceptor refresh token lama ditulis sebagai class `implements HttpInterceptor` dengan `@Injectable()`; kamu tetap bisa mengonversinya menjadi `HttpInterceptorFn` satu per satu sambil menjaga perilaku *queue* `BehaviorSubject` yang identik.

---

## 8. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Memilih Arsitektur Autentikasi (Managed Auth vs Keycloak Self-Hosted + BFF)

| Faktor | Managed Auth (Auth0 / Clerk) | Keycloak + BFF Pattern | Konsekuensi Arsitektur |
| :--- | :--- | :--- | :--- |
| **Kecepatan Integrasi Awal** | Sangat cepat (komponen login, MFA, passkey siap pakai). | Sedang–lambat (butuh setup Keycloak, BFF cookie session, & theme custom). | Startup SaaS umumnya memilih Clerk/Auth0 untuk *time-to-market*. |
| **Kontrol Regulasi & Data Residency** | Bergantung pada vendor cloud. | **100% di infrastruktur sendiri (On-Premise / Private VPC)**. | Fintech/Perbankan/Pemerintahan di Indonesia umumnya mewajibkan data identitas & sesi di server sendiri (Keycloak + BFF). |
| **Biaya per Active User (MAU)** | Naik signifikan saat pengguna ratusan ribu+. | Biaya infrastruktur tetap. | Evaluasi proyeksi MAU dalam 24 bulan sebelum mengunci vendor auth. |

---

## 9. Cek Pemahaman & Mini-Challenge

1. **Refresh Storm Debugging**: Mengapa pada sistem dengan *Refresh Token Rotation*, panggilan `/auth/refresh` yang terpicu ganda secara paralel sering menyebabkan user langsung ter-logout paksa? Bagaimana cara `refreshInFlightPromise` (React) dan `BehaviorSubject` (Angular) mencegahnya?
2. **XSS vs CSRF**: Jika aplikasi memakai pola **BFF Session (`HttpOnly` Cookie)**, serangan mana yang berhasil dimitigasi secara drastis dan perlindungan tambahan apa yang tetap wajib dipasang?
3. **Mini-Challenge (Bridge ke [Lab 7](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Buat mekanisme client HTTP dengan *Single-Flight Refresh Queue* (di React `fetch` atau Angular `HttpInterceptorFn`) yang menguji skenario: 4 request gagal `401` secara paralel, hanya **1 kali** panggilan `POST /auth/refresh` yang terkirim, lalu keempat request asli otomatis ter-retry dengan token baru.

---

[Daftar Isi](../README.md) | [← Bab 14: SSR, Meta-Framework & Performa Web](../03-state-data-dan-rendering/14-ssr-meta-framework-dan-performa-web.md) | [Bab Berikutnya: Testing, Quality Engineering & Observability →](./16-testing-quality-engineering-dan-observability.md)
