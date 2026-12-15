<!-- File: README.md -->
# Kode Modul 10 · Styling Modern, Design System & Aksesibilitas

Proyek pendamping AntreRapi Console untuk Modul 10 (Vite 8 + React 19.3 + Tailwind CSS 4.3 + Radix UI Dialog + class-variance-authority + Vitest 5).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Versi dependency

| Paket | Versi terpasang | Peran |
|---|---|---|
| `tailwindcss` / `@tailwindcss/vite` | `4.3.5` | Styling CSS-first & token `@theme` |
| `@radix-ui/react-dialog` | `1.3.4` | Primitif dialog aksesibel & focus trap |
| `class-variance-authority` | `0.7.1` | Varian komponen terketik (`cva`) |
| `clsx` / `tailwind-merge` | `2.1.1` / `3.7.3` | Helper `cn()` bebas konflik |
| `react` / `react-dom` | `19.3.1` | Runtime UI |
| `typescript` | `7.0.2` | Typechecking strict |
| `vite` | `8.4.2` | Dev server & bundler production |
| `vitest` | `5.1.2` | Test runner |

## Menjalankan lokal

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm run typecheck
pnpm test
pnpm run build
```

Atau jalankan seluruh pemeriksaan modul sekaligus:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

## Hasil yang diharapkan

- `pnpm run typecheck` dan `pnpm run build` selesai dengan exit code 0.
- `pnpm test` lulus 3/3 test pada `test/design-system-a11y.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 10 React).`.
