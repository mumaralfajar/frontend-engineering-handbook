# Kode Modul 27 — React 19 Compiler & Fine-Grained Optimization

Proyek referensi AntreRapi untuk mengaudit kepatuhan Rules of React sebelum mengaktifkan React 19 Compiler (mendeteksi mutasi props, nilai acak saat render, akses `ref.current` di render, dan hook kondisional) serta menulis komponen murni bebas boilerplate `useMemo`/`useCallback`.

## Struktur Berkas

- [src/compiler/rules-of-react-audit.ts](src/compiler/rules-of-react-audit.ts) — Auditor statis Rules of React untuk mendeteksi penyebab bailout React Compiler.
- [src/components/queue-summary.tsx](src/components/queue-summary.tsx) — Komponen daftar antrean AntreRapi yang aman di-auto-memoize oleh React Compiler.
- [src/app.tsx](src/app.tsx) — UI inspektor kesiapan React Compiler.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
.\uji.ps1
```
