# Kode Modul 18 · Arsitektur Folder, FSD & Boundaries

Demo pemisahan lapisan `src/app/` tipis, `src/features/`, `src/entities/`, dan `src/server/dal/` (`server-only`) lengkap dengan pemeriksa boundary `scripts/check-boundaries.mjs`.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run lint:boundaries
pnpm run build
pnpm run typecheck
pnpm test
```

Atau jalankan pemeriksaan menyeluruh:

```powershell
.\uji.ps1
```
