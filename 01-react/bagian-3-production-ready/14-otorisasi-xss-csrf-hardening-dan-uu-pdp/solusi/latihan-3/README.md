<!-- File: README.md -->
# Solusi Latihan 3 · Kebijakan CSP Ketat & Header CSRF BFF

Menyusun header Content Security Policy (`nonce`, `frame-ancestors 'none'`, Trusted Types) dan melampirkan header `X-CSRF-Token` pada mutasi BFF.

Mengapa pola ini dipakai: CSP membatasi eksekusi script liar bila lolos ke DOM, sedangkan token CSRF mencegah situs pihak ketiga memalsukan mutasi menggunakan cookie sesi aktif.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
