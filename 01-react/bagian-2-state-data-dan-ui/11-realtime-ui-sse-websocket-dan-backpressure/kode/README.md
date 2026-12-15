<!-- File: README.md -->
# Kode Modul 11 · Real-time UI: SSE, WebSocket & Backpressure

Proyek pendamping AntreRapi Console untuk Modul 11 (Vite 8 + React 19.3 + TanStack Query 5 + EventSource SSE + WebSocket + useOptimistic + Vitest 5).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Versi dependency

| Paket | Versi terpasang | Peran |
|---|---|---|
| `@tanstack/react-query` | `5.108.7` | Cache sinkronisasi stream live |
| `react` / `react-dom` | `19.3.1` | Runtime UI & `useOptimistic` |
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
- `pnpm test` lulus 5/5 test pada `test/realtime-backpressure.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 11 React).`.
