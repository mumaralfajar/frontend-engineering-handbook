# Solusi Latihan 1 · Audit `.dockerignore` & Multi-Stage `Dockerfile`

Fungsi `auditContainerSetup` memverifikasi bahwa `next.config.ts` mengaktifkan `output: "standalone"`, `Dockerfile` memisahkan stage `builder` dan `runner` dengan user non-root (`USER nextjs`), serta `.dockerignore` mengecualikan `node_modules` dan `.env`.

```powershell
pnpm test
```
