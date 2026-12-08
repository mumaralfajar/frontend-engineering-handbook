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
    participant U as Browser - React atau Angular
    participant BFF as BFF Gateway - Opsional / Terbaik
    participant IDP as Identity Provider - Keycloak / Auth0
    participant API as Resource API

    U->>BFF: 1. Klik Login -> navigasi ke /auth/login
    BFF->>U: 2. 302 Redirect ke /authorize + state + nonce + code_challenge S256
    Note over BFF: BFF menyimpan state, nonce, dan code_verifier di server session store
    U->>IDP: 3. User Login dan Consent
    IDP-->>U: 4. Redirect balik ke BFF /auth/callback?code=XYZ&state=ABC
    U->>BFF: 5. Kirim authorization code dan state
    BFF->>IDP: 6. Validasi state lalu tukar code + client_secret + code_verifier via back-channel
    IDP-->>BFF: 7. Kembalikan access_token, refresh_token, dan id_token lalu validasi nonce
    BFF-->>U: 8. Set Cookie __Host-session - HttpOnly Secure SameSite=Lax Path=/
    U->>BFF: 9. Panggil /api/orders - Browser otomatis kirim Cookie
    BFF->>API: 10. Teruskan request dengan Authorization Bearer access_token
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

### Implementasi React 19+ (Factory-Scoped `createAuthFetchClient` — SSR-Safe)

```typescript
// authFetchClient.ts — Factory-Scoped Single-Flight Refresh Client di React (SSR-safe)
export interface AuthFetchClientOptions {
  apiOrigin: string;
  onSessionExpired: () => void;
  getCsrfToken?: () => string | null;
  csrfHeaderName?: string;
}

export interface AuthFetchRequestInit extends RequestInit {
  skipAuth?: boolean;
}

export function createAuthFetchClient(options: AuthFetchClientOptions) {
  const normalizedApiOrigin = new URL(options.apiOrigin).origin;
  const csrfHeaderName = options.csrfHeaderName ?? "X-CSRF-Token";

  // State di-scope ke instance client (bukan module global) agar aman untuk SSR multi-request
  let accessTokenMemory: string | null = null;
  let refreshInFlightPromise: Promise<string> | null = null;
  let hasNotifiedExpiration = false;

  function isTrustedApiOrigin(input: RequestInfo | URL): boolean {
    const rawUrl = input instanceof Request ? input.url : String(input);
    const resolved = new URL(rawUrl, normalizedApiOrigin);
    return resolved.origin === normalizedApiOrigin;
  }

  function isAuthEndpoint(input: RequestInfo | URL): boolean {
    const rawUrl = input instanceof Request ? input.url : String(input);
    const { pathname } = new URL(rawUrl, normalizedApiOrigin);
    return pathname.endsWith("/auth/refresh") || pathname.endsWith("/auth/login");
  }

  function setInMemoryAccessToken(token: string | null): void {
    accessTokenMemory = token;
    if (token !== null) {
      hasNotifiedExpiration = false;
    }
  }

  function getAccessToken(): string | null {
    return accessTokenMemory;
  }

  function notifyExpirationOnce(): void {
    accessTokenMemory = null;
    if (!hasNotifiedExpiration) {
      hasNotifiedExpiration = true;
      options.onSessionExpired();
    }
  }

  async function performSilentRefresh(failedToken: string | null): Promise<string> {
    // Stale-token guard: jika request paralel lain baru selesai refresh, langsung pakai token baru
    if (accessTokenMemory !== null && accessTokenMemory !== failedToken) {
      return accessTokenMemory;
    }

    if (!refreshInFlightPromise) {
      const headers = new Headers();
      const csrfToken = options.getCsrfToken?.();
      if (csrfToken) {
        headers.set(csrfHeaderName, csrfToken);
      }

      refreshInFlightPromise = fetch(`${normalizedApiOrigin}/api/auth/refresh`, {
        method: "POST",
        credentials: "include", // Mengirim HttpOnly Refresh Cookie + CSRF header
        headers,
      })
        .then(async (res) => {
          if (!res.ok) {
            throw new Error(`Refresh session failed (${res.status})`);
          }
          const payload = (await res.json()) as unknown;
          if (
            typeof payload !== "object" ||
            payload === null ||
            !("accessToken" in payload) ||
            typeof payload.accessToken !== "string" ||
            payload.accessToken.length === 0
          ) {
            throw new Error("Invalid refresh payload");
          }
          setInMemoryAccessToken(payload.accessToken);
          return payload.accessToken;
        })
        .finally(() => {
          refreshInFlightPromise = null;
        });
    }

    return refreshInFlightPromise;
  }

  function buildAuthorizedRequest(
    input: RequestInfo | URL,
    init: RequestInit,
    token: string | null,
    attachAuth: boolean
  ): { target: RequestInfo | URL; requestInit?: RequestInit } {
    if (input instanceof Request) {
      const headers = new Headers(input.headers);
      if (init.headers) {
        new Headers(init.headers).forEach((value, key) => headers.set(key, value));
      }
      if (attachAuth && token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      return { target: new Request(input, { ...init, headers }) };
    }

    const headers = new Headers(init.headers);
    if (attachAuth && token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return { target: input, requestInit: { ...init, headers } };
  }

  async function secureFetch(
    input: RequestInfo | URL,
    init: AuthFetchRequestInit = {}
  ): Promise<Response> {
    const { skipAuth = false, ...fetchInit } = init;
    const trusted = isTrustedApiOrigin(input);
    const shouldAttachAuth = !skipAuth && trusted && !isAuthEndpoint(input);

    // Clone Request sebelum dikirim agar body/stream tetap bisa di-retry jika 401
    let retryInput: RequestInfo | URL | null = input;
    if (input instanceof Request) {
      try {
        retryInput = input.clone();
      } catch {
        retryInput = null;
      }
    }

    const tokenUsed = accessTokenMemory;
    const firstReq = buildAuthorizedRequest(input, fetchInit, tokenUsed, shouldAttachAuth);
    let response = await fetch(firstReq.target, firstReq.requestInit);

    if (response.status === 401 && shouldAttachAuth) {
      if (retryInput === null) {
        throw new Error("Request tidak dapat di-retry karena body stream sudah terpakai");
      }

      try {
        const freshToken = await performSilentRefresh(tokenUsed);
        const retryReq = buildAuthorizedRequest(retryInput, fetchInit, freshToken, true);
        response = await fetch(retryReq.target, retryReq.requestInit);
      } catch (err) {
        notifyExpirationOnce();
        throw err instanceof Error ? err : new Error("Sesi berakhir");
      }
    }

    return response;
  }

  return {
    secureFetch,
    setInMemoryAccessToken,
    getAccessToken,
  };
}
```

### Implementasi Angular v19+ (`HttpInterceptorFn` + DI-Scoped `shareReplay` Queue)

```typescript
// token-refresh-coordinator.service.ts & auth-refresh.interceptor.ts — DI-Scoped Single-Flight di Angular
import {
  HttpContext,
  HttpContextToken,
  HttpErrorResponse,
  type HttpHandlerFn,
  type HttpInterceptorFn,
  type HttpRequest,
} from "@angular/common/http";
import { Injectable, InjectionToken, inject } from "@angular/core";
import {
  Observable,
  catchError,
  finalize,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
} from "rxjs";
import { AuthSessionService } from "./auth-session.service";

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);
export const IS_AUTH_RETRY = new HttpContextToken<boolean>(() => false);
export const TRUSTED_API_ORIGIN = new InjectionToken<string>("TRUSTED_API_ORIGIN", {
  providedIn: "root",
  factory: () => (typeof window !== "undefined" ? window.location.origin : "https://api.example.com"),
});

@Injectable({ providedIn: "root" })
export class TokenRefreshCoordinatorService {
  private readonly auth = inject(AuthSessionService);
  private refreshInFlight$: Observable<string> | null = null;

  refreshSingleFlight(failedToken: string | null): Observable<string> {
    // Stale-token guard: jika token sudah diperbarui oleh request lain, pakai langsung tanpa refresh ulang
    const latestToken = this.auth.getAccessToken();
    if (latestToken !== null && latestToken !== failedToken) {
      return of(latestToken);
    }

    // Dibagikan ke semua caller paralel; finalize() membersihkan state baik saat sukses, error, maupun batal
    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = this.auth.refreshAccessToken$().pipe(
        tap((newToken) => {
          if (!newToken) {
            throw new Error("Empty access token from refresh endpoint");
          }
        }),
        shareReplay({ bufferSize: 1, refCount: true }),
        finalize(() => {
          this.refreshInFlight$ = null;
        })
      );
    }

    return this.refreshInFlight$;
  }
}

function isTrustedApiUrl(reqUrl: string, trustedOrigin: string): boolean {
  try {
    const resolved = new URL(reqUrl, trustedOrigin);
    return resolved.origin === new URL(trustedOrigin).origin;
  } catch {
    return false;
  }
}

function attachBearerToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}

export const authRefreshInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
) => {
  const auth = inject(AuthSessionService);
  const coordinator = inject(TokenRefreshCoordinatorService);
  const trustedOrigin = inject(TRUSTED_API_ORIGIN);

  // Jangan kirim token atau retry ke endpoint auth internal maupun domain pihak ketiga!
  if (
    req.context.get(SKIP_AUTH) ||
    req.url.includes("/auth/refresh") ||
    req.url.includes("/auth/login") ||
    !isTrustedApiUrl(req.url, trustedOrigin)
  ) {
    return next(req);
  }

  const tokenUsed = auth.getAccessToken();
  return next(attachBearerToken(req, tokenUsed)).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !req.context.get(IS_AUTH_RETRY)
      ) {
        return coordinator.refreshSingleFlight(tokenUsed).pipe(
          switchMap((freshToken) => {
            const retriedReq = attachBearerToken(req, freshToken).clone({
              context: new HttpContext(req.context).set(IS_AUTH_RETRY, true),
            });
            return next(retriedReq);
          }),
          catchError((refreshErr) => {
            auth.forceLogoutOnce(); // Guard internal memastikan navigasi logout hanya sekali
            return throwError(() => refreshErr);
          })
        );
      }
      return throwError(() => error);
    })
  );
};
```

> **Mengapa DI-Scoped `refreshInFlight$` + `shareReplay` Lebih Aman daripada Module-Level `BehaviorSubject`?**
> 1. **SSR-Safe**: Variabel global di level module bertahan lintas-request pada server Node.js/SSR dan dapat membocorkan sesi antar-user, sedangkan service `providedIn: "root"` di Angular SSR diisolasi per request injector.
> 2. **Tanpa Infinite Hang / Deadlock**: Jika refresh gagal pada `BehaviorSubject`, caller ke-2..ke-5 yang menunggu `filter(t => t !== null)` bisa menggantung selamanya atau deadlock jika caller ke-1 ter-unsubscribe. Kombinasi `shareReplay({ bufferSize: 1, refCount: true })` + `finalize(() => (this.refreshInFlight$ = null))` meneruskan error secara eksplisit ke seluruh subscriber dan membatalkan HTTP call secara bersih bila semua subscriber berhenti berlangganan. Pastikan `AuthSessionService.refreshAccessToken$()` selalu menyertakan `context: new HttpContext().set(SKIP_AUTH, true)`.

---

## 4. Authorization UI: RBAC & ABAC (Side-by-Side)

> **Prinsip Emas Keamanan**: Menyembunyikan tombol "Approve Transfer" di React atau Angular hanyalah **fitur UX**, bukan batas keamanan! Backend **wajib** tetap memvalidasi RBAC/ABAC pada setiap request API.

- **RBAC (Role-Based Access Control)**: Hak akses berbasis peran statis (`ADMIN`, `FINANCE_MAKER`, `FINANCE_CHECKER`).
- **ABAC (Attribute-Based Access Control)**: Hak akses berbasis atribut dinamis, misalnya *"User boleh menyetujui transaksi hanya jika `permission === 'TX_APPROVE'` DAN `tx.createdBy !== currentUser.id` (Four-Eyes Principle) DAN `tx.amount <= user.approvalLimit`."*

```tsx
// PermissionGate.tsx (React 19+)
import type { ReactNode } from "react";
import { useAuthPermissions, type Permission } from "./useAuthPermissions";

export function PermissionGate({
  requires,
  mode = "all",
  allowed = true,
  isLoading = false,
  loadingFallback = null,
  fallback = null,
  children,
}: {
  requires: Permission | readonly Permission[];
  mode?: "all" | "any";
  allowed?: boolean; // Tambahan kondisi ABAC seperti four-eyes principle
  isLoading?: boolean;
  loadingFallback?: ReactNode;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const { hasPermission, isLoading: sessionLoading } = useAuthPermissions();

  // Hindari kilatan UI "Access Denied" saat sesi/klaim masih dimuat
  if (isLoading || sessionLoading) {
    return <>{loadingFallback}</>;
  }

  const requiredList = Array.isArray(requires) ? requires : [requires];
  const matchesPermission =
    mode === "any"
      ? requiredList.some((perm) => hasPermission(perm))
      : requiredList.every((perm) => hasPermission(perm));

  return matchesPermission && allowed ? <>{children}</> : <>{fallback}</>;
}
```

```typescript
// has-permission.directive.ts (Angular v19+ Structural Directive dengan Signal Effect & else template)
import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from "@angular/core";
import { AuthSessionService } from "./auth-session.service";

@Directive({ selector: "[appHasPermission]" })
export class HasPermissionDirective {
  readonly appHasPermission = input.required<string | readonly string[]>();
  readonly appHasPermissionMode = input<"all" | "any">("all");
  readonly appHasPermissionCondition = input<boolean>(true); // Kondisi ABAC tambahan
  readonly appHasPermissionElse = input<TemplateRef<unknown> | null>(null);

  private readonly tpl = inject(TemplateRef<unknown>);
  private readonly vcr = inject(ViewContainerRef);
  private readonly auth = inject(AuthSessionService);
  private activeView: "main" | "else" | null = null;

  constructor() {
    effect(() => {
      // Penting: AuthSessionService.hasPermission() harus membaca Signal internal agar effect() reaktif!
      const rawRequires = this.appHasPermission();
      const requires = Array.isArray(rawRequires) ? rawRequires : [rawRequires];
      const matchesPermission =
        this.appHasPermissionMode() === "any"
          ? requires.some((perm) => this.auth.hasPermission(perm))
          : requires.every((perm) => this.auth.hasPermission(perm));
      const allowed = matchesPermission && this.appHasPermissionCondition();
      const elseTpl = this.appHasPermissionElse();

      if (allowed) {
        if (this.activeView !== "main") {
          this.vcr.clear();
          this.vcr.createEmbeddedView(this.tpl);
          this.activeView = "main";
        }
      } else if (elseTpl) {
        if (this.activeView !== "else") {
          this.vcr.clear();
          this.vcr.createEmbeddedView(elseTpl);
          this.activeView = "else";
        }
      } else if (this.activeView !== null) {
        this.vcr.clear();
        this.activeView = null;
      }
    });
  }
}
```

> **Kapan Memakai `@if` vs `*appHasPermission`?** Di Angular v19+, cek izin sederhana tanpa *fallback template* reusable lebih ringkas ditulis langsung dengan `@if (auth.hasPermission('TX_APPROVE') && canApprove()) { ... }`. Structural directive `*appHasPermission` berguna saat banyak fitur butuh standar template `else` atau enkapsulasi logika ABAC yang konsisten.

---

## 5. Security Hardening: XSS, CSRF, CSP, Trusted Types & Secrets Hygiene

1. **XSS (Cross-Site Scripting) & URL/Redirect Injection**:
   - React otomatis meng-escape teks JSX `{userInput}`, sementara Angular meng-escape interpolasi `{{ userInput }}` dan menyanitasi `[innerHTML]` lewat **`DomSanitizer`**.
   - Bahaya muncul saat merender HTML eksternal atau tautan dinamis: di React gunakan **`DOMPurify.sanitize(rawHtml)`** sebelum `dangerouslySetInnerHTML`; di Angular bungkus sanitasi ketat dan **jangan pernah** memanggil `bypassSecurityTrustHtml()` pada input user! Selain itu, selalu validasi URL dinamis (`href={safeUrl}`) agar tidak menyisipkan protokol `javascript:...`, serta validasi parameter `returnUrl` setelah login melalui allowlist same-origin (`new URL(returnUrl, window.location.origin).origin === window.location.origin`) untuk mencegah serangan **Open Redirect**.
   - Untuk aplikasi *high-security*, aktifkan **Trusted Types** pada CSP (`require-trusted-types-for 'script'; trusted-types dompurify angular;`) bersama output `DOMPurify.sanitize(rawHtml, { RETURN_TRUSTED_TYPE: true })` (Angular sudah memiliki integrasi internal kebijakan Trusted Types saat fitur diaktifkan).
2. **CSRF (Cross-Site Request Forgery)**:
   - Wajib bila autentikasi memakai Cookies (termasuk BFF): gunakan prefiks **`__Host-`** pada cookie sesi (`__Host-session=...; Path=/; HttpOnly; Secure; SameSite=Lax` tanpa atribut `Domain`), validasi header `Origin`/`Referer` di backend, dan tambahkan *Anti-CSRF Double-Submit Token* (`X-CSRF-Token`) pada mutasi `POST`/`PUT`/`DELETE`. Di Angular `HttpClient`, fitur **`withXsrfConfiguration({ cookieName: "XSRF-TOKEN", headerName: "X-XSRF-TOKEN" })`** aktif secara bawaan untuk mengirim header XSRF secara otomatis ke origin yang sama.
3. **Content Security Policy (CSP) & Clickjacking**:
   - Konfigurasikan header HTTP dari server/CDN:
     - **Arsitektur SSR (Next.js / Angular SSR)**: Generate cryptographic `nonce` unik per HTTP request dan injeksikan header `Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-RANDOM'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none';` (suntikkan token `CSP_NONCE` di Angular agar inline style/script Angular memakai nonce tersebut). `base-uri 'none'` mencegah pembajakan `<base href>`, sedangkan `form-action 'self'` memblokir pencurian form oleh `<form action="https://attacker.tld">`.
     - **Arsitektur Static SPA (Nginx / S3 + CDN)**: Karena HTML statis di-cache oleh CDN tanpa pemrosesan per-request, jangan memakai nonce statis yang berulang; gunakan **`'self'` + cryptographic hash (`'sha256-...'`)** untuk inline script bila ada, serta `'strict-dynamic'` jika dikelola build tooling (dan di Angular v19+ aktifkan `"autoCsp": true` / hash-based CSP pada `angular.json` bila perlu).
   - `frame-ancestors 'none'` (lebih modern daripada `X-Frame-Options: DENY`) memblokir serangan **Clickjacking**.
4. **Secrets Hygiene**:
   - **Segala sesuatu yang diawali `VITE_`, `NEXT_PUBLIC_`, atau ada di `environment.ts` Angular akan terbaca publik di bundle JavaScript browser!** Jangan pernah menaruh API Secret Key, Database URL, atau Client Secret di frontend. Taruh secret tersebut di BFF atau Next.js Server Action/Route Handler.
   - Jalankan `pnpm audit --audit-level=high` / Dependabot / Snyk di CI secara berkala untuk mendeteksi CVE pada dependensi pihak ketiga.

---

## 6. Anti-Pattern (Bad) vs Production Best Practice (Good)

```tsx
// BAD (React): Mengabaikan sanitasi HTML + menyimpan token di localStorage + secret key bocor + Open Redirect!
const STRIPE_SECRET = import.meta.env.VITE_STRIPE_SECRET_KEY; // Terbaca di DevTools Network/Sources!
localStorage.setItem("access_token", jwt);
return <a href={userWebsite}>{/* Bisa diisi javascript:alert(1)! */}Website</a>;

// GOOD (React / Angular):
// 1. Secret key tetap di server / BFF.
// 2. Session dikelola oleh __Host- HttpOnly Cookie (BFF) atau In-Memory Access Token + HttpOnly Refresh.
// 3. Sanitasi ketat HTML + validasi protokol URL/redirect sebelum render:
import DOMPurify from "dompurify";

function toSafeHttpUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : "#";
  } catch {
    return "#";
  }
}

return (
  <>
    <a href={toSafeHttpUrl(userWebsite)} rel="noopener noreferrer">Website</a>
    <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(userBioFromApi) }} />
  </>
);
```

---

## 7. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **Auth Legacy**: Aplikasi SPA lama sering memakai **OAuth Implicit Flow** atau menyimpan JWT langsung di `localStorage` dengan `angular-oauth2-oidc` / `oidc-client` versi lama. Migrasi bertahap disarankan menuju **Authorization Code + PKCE** (atau BFF proxy di depan SPA sehingga kode frontend bahkan bisa disederhanakan tanpa manajemen token OIDC manual di browser).
- **Angular Legacy**: Interceptor refresh token lama ditulis sebagai class `implements HttpInterceptor` dengan `@Injectable()` dan antrean berbasis `BehaviorSubject`. Kamu dapat memigrasikannya bertahap ke `HttpInterceptorFn` dan pola DI-scoped `refreshInFlight$` + `shareReplay({ bufferSize: 1, refCount: true })` + `finalize()` agar aman untuk SSR serta terbebas dari risiko *infinite hang*.

---

## 8. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Memilih Arsitektur Autentikasi (Auth0 vs Clerk vs Keycloak + BFF)

| Faktor | Managed Enterprise (Auth0) | Modern App Auth (Clerk) | Keycloak Self-Hosted + BFF | Konsekuensi Arsitektur |
| :--- | :--- | :--- | :--- | :--- |
| **Kecepatan Integrasi Awal** | Cepat (federasi SAML/OIDC B2B matang). | Sangat cepat (SDK Next.js App Router, UI komponen, passkey siap pakai). | Sedang–lambat (butuh setup Keycloak, BFF session store Redis, & custom UI). | Startup SaaS B2C/B2B umumnya memakai Clerk/Auth0 untuk *time-to-market*. |
| **Kontrol Regulasi & Data Residency** | Bergantung pada tenant cloud vendor. | Bergantung pada infrastruktur cloud Clerk. | **100% di infrastruktur sendiri (On-Premise / Private VPC)**. | Fintech/Perbankan/Pemerintahan di Indonesia sering mewajibkan data identitas & sesi berada di server sendiri (Keycloak + BFF). |
| **Biaya per Active User (MAU)** | Naik tajam pada tier enterprise B2B/MAU besar. | Gratis di awal, naik signifikan seiring skala MAU. | Biaya infrastruktur tetap. | Evaluasi proyeksi MAU 24 bulan & kebutuhan compliance sebelum mengunci vendor. |

---

## 9. Cek Pemahaman & Mini-Challenge

1. **Refresh Storm Debugging**: Mengapa pada sistem dengan *Refresh Token Rotation*, panggilan `/auth/refresh` yang terpicu ganda secara paralel sering menyebabkan user langsung ter-logout paksa? Bagaimana cara `refreshInFlightPromise` (React) dan DI-scoped `refreshInFlight$` dengan `shareReplay` + `finalize()` (Angular) mencegahnya tanpa menyebabkan *infinite hang* saat error?
2. **XSS vs CSRF**: Jika aplikasi memakai pola **BFF Session (`__Host-` `HttpOnly` Cookie)**, serangan mana yang berhasil dimitigasi secara drastis dan perlindungan tambahan apa yang tetap wajib dipasang?
3. **Mini-Challenge (Bridge ke [Lab 7](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Buat mekanisme client HTTP dengan *Single-Flight Refresh Queue* (di React `fetch` atau Angular `HttpInterceptorFn`) yang menguji skenario: 4 request gagal `401` secara paralel, hanya **1 kali** panggilan `POST /auth/refresh` yang terkirim, lalu keempat request asli otomatis ter-retry dengan token baru.

---

[Daftar Isi](../README.md) | [← Bab 14: SSR, Meta-Framework & Performa Web](../03-state-data-dan-rendering/14-ssr-meta-framework-dan-performa-web.md) | [Bab Berikutnya: Testing, Quality Engineering & Observability →](./16-testing-quality-engineering-dan-observability.md)
