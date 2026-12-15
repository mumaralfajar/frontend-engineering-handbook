# Kode Modul 29 — Migrasi Codebase React Legacy (CRA/Webpack → Vite 8 & React 19)

Proyek referensi AntreRapi untuk memindai pola legacy Create React App & React 17/18 (`REACT_APP_*`, `ReactDOM.render`, `forwardRef`, `defaultProps`, `PropTypes`, Enzyme `shallow`) serta menerapkan jembatan migrasi bertahap menuju Vite 8 dan React 19.

## Struktur Berkas

- [src/migration/legacy-scanner.ts](src/migration/legacy-scanner.ts) — Pemindai pola breaking changes CRA/React 17–18 dengan prioritas codemod.
- [src/migration/compat-bridge.tsx](src/migration/compat-bridge.tsx) — Adapter transisi env `REACT_APP_*` → `ANTRERAPI_*` dan komponen React 19 `ref`-as-prop.
- [src/app.tsx](src/app.tsx) — UI perencana migrasi bertahap AntreRapi.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
.\uji.ps1
```
