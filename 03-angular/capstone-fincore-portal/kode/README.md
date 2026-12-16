# Kode Capstone · FinCore Portal (Angular 22 · Milestone M1–M5 Final)

Implementasi lengkap **Milestone M1–M5 (Final)**:
- **M1:** Portal CIF, Signal Forms + CVA Rupiah `BR-02`, `MaskNikPipe` `BR-04`, `switchMap`/`exhaustMap` `BR-03`, `CanDeactivateFn`.
- **M2:** `@ngrx/signals` `FinCorePortalStore` `BR-01`, `httpResource()` + `HttpInterceptorFn` RFC 9457 + ACL, Material 22 M3 + CDK A11y + `ComponentHarness`, stream `bufferTime`, `@defer`.
- **M3:** Single-flight refresh, `CanMatchFn` maker vs checker `BR-01`, `CSP_NONCE`, XSRF, `FinCoreGlobalErrorHandler` + redaksi PII `BR-04`, propagasi `traceparent` + `X-Correlation-Id`, Playwright E2E.
- **M4:** Batas modul Nx `src/app/libs/*` + `lint:boundaries`, Docker multi-stage non-root Nginx + `public/config.json` via `provideAppInitializer`, budget `angular.json`, dan `@angular/service-worker` + `OfflineOutboxService` `BR-03`/`BR-04`.
- **M5 Final:** `LOCALE_ID: 'id-ID'` + `fincore-locale.util` (`WIB`/`WITA`/`WIT` & IDR `BR-02`), `ApprovalWorkflowService` + `ApprovalGridComponent` navigasi keyboard, `CsAssistantService` streaming `ReadableStream` bebas XSS + konfirmasi human-in-the-loop `BR-04`, dan manifest Native Federation opsional.

## Perintah verifikasi

```powershell
pnpm install
pnpm run lint:boundaries
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File ./uji.ps1
```
