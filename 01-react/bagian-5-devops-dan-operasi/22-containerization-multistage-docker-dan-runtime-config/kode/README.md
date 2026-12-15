# Kode Modul 22 — Containerization, Multi-Stage Docker & Runtime Config

Proyek referensi AntreRapi untuk membangun container image frontend yang *immutable* (*Build Once, Deploy Anywhere*) dengan multi-stage Dockerfile (`node:26-alpine` -> `nginxinc/nginx-unprivileged:1.27-alpine` non-root port `8080`) dan injeksi `window.__ENV__` melalui `/env.js` saat startup container.

## Struktur Berkas

- [Dockerfile](Dockerfile) — Multi-stage build (`deps` -> `builder` -> `runner` non-root UID `101`) beserta `HEALTHCHECK` ke `/healthz`.
- [nginx/default.conf](nginx/default.conf) — Konfigurasi Nginx port `8080`, SPA fallback `try_files`, header keamanan (`nosniff`, `DENY`, `CSP`), `no-store` untuk `/env.js`, dan `immutable` untuk `/assets/`.
- [nginx/40-generate-env.sh](nginx/40-generate-env.sh) — Entrypoint script POSIX `sh` yang menulis `/usr/share/nginx/html/env.js` dari environment variable container.
- [scripts/generate-runtime-env.mjs](scripts/generate-runtime-env.mjs) — Generator `env.js` versi Node ESM yang memvalidasi URL HTTPS dan menolak variabel sensitif.
- [src/config/runtime-env.ts](src/config/runtime-env.ts) — Parser & validator `window.__ENV__` di sisi browser.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
.\uji.ps1
```
