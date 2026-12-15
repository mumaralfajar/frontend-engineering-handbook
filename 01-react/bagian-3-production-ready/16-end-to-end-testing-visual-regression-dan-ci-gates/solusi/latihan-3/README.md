<!-- File: README.md -->
# Solusi Latihan 3 · Registry Mock Route Deterministik untuk E2E

Memetakan pola URL API ke respons deterministik (`200` / `409 Conflict`) untuk dipakai di `page.route()` atau HAR mock Playwright.

Mengapa pola ini dipakai: E2E test tidak boleh bergantung pada server staging bersama yang datanya mudah berubah atau penuh race condition antar-PR.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
