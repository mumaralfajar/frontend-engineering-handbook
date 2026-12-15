<!-- File: README.md -->
# Kode Modul 20 · Monorepo, Shared Design System & Tooling

Monorepo pnpm workspaces + Turborepo untuk AntreRapi (`packages/contracts`, `packages/ui` dengan Storybook CSF 3 & `cva`, serta `apps/console` Vite 8 + React 19.3).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Struktur workspace & dependency

| Paket | Peran | Dependency utama |
|---|---|---|
| `@antrerapi/contracts` | Skema kontrak Zod 4 & utilitas rupiah (`BR-02`) | `zod@4.6.7`, `typescript@7.0.2` |
| `@antrerapi/ui` | Shared Design System + Storybook CSF 3 | `class-variance-authority@0.7.1`, `tailwind-merge@3.7.3`, `clsx@2.1.1` |
| `@antrerapi/console` | Aplikasi React SPA konsumen paket workspace | `react@19.3.1`, `vite@8.4.2` |
| Root workspace | Orkestrasi Turborepo & pnpm workspaces | `turbo@2.11.15` |

## Menjalankan lokal

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
pnpm dev
```

Atau jalankan seluruh pemeriksaan modul sekaligus:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

## Hasil yang diharapkan

- `pnpm run build`, `pnpm run typecheck`, dan `pnpm test` seluruh paket workspace lulus dengan exit code 0.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 20 React).`.
