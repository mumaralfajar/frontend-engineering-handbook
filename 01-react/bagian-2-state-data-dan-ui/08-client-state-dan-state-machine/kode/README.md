<!-- File: README.md -->
# Kode Modul 08 · Client State & State Machine

Proyek pendamping AntreRapi Console untuk Modul 08 (`Vite 8` + `React 19.3` + `Zustand 5` + `Vitest 5`).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Menjalankan lokal

```powershell
pnpm install --frozen-lockfile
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
- `pnpm test` lulus 3/3 test pada `test/client-state-fsm.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 08 React).`.
