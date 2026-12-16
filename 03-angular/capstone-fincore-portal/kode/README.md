# Kode Capstone · FinCore Portal (Angular 22 · Milestone M1 + M2 + M3)

Implementasi **Milestone M1** (Portal CIF, Signal Forms + CVA Rupiah `BR-02`, `MaskNikPipe` `BR-04`, `switchMap`/`exhaustMap` `BR-03`, `CanDeactivateFn`), **Milestone M2** (`@ngrx/signals` `FinCorePortalStore` `BR-01`, `httpResource()` + `HttpInterceptorFn` RFC 9457 + ACL, Material 22 M3 + CDK A11y + `ComponentHarness`, stream `bufferTime`, `@defer`), dan **Milestone M3** (single-flight refresh, `CanMatchFn` maker vs checker `BR-01`, `CSP_NONCE`, XSRF, `FinCoreGlobalErrorHandler` + redaksi PII `BR-04`, propagasi `traceparent` + `X-Correlation-Id`, Playwright E2E).

## Perintah verifikasi

```powershell
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File ./uji.ps1
```
