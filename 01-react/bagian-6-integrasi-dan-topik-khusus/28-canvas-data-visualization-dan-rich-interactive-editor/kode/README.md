# Kode Modul 28 — Canvas, Data Visualization & Interactive Scheduler

Proyek referensi AntreRapi untuk integrasi HTML5 Canvas 2D dengan ref cleanup React 19, skalabilitas HiDPI (`devicePixelRatio`), engine snap-to-grid 15 menit tanpa re-render berlebihan, serta navigasi keyboard + `aria-live`.

## Struktur Berkas

- [src/canvas/queue-chart.ts](src/canvas/queue-chart.ts) — Renderer grafik batang okupansi antrean Canvas 2D dengan dukungan HiDPI DPR.
- [src/components/occupancy-canvas.tsx](src/components/occupancy-canvas.tsx) — Komponen React 19 menggunakan ref callback cleanup untuk Canvas.
- [src/scheduler/slot-drag-engine.ts](src/scheduler/slot-drag-engine.ts) — Perhitungan snap-to-grid 15 menit dan pergeseran slot jadwal.
- [src/app.tsx](src/app.tsx) — UI grafik okupansi dan scheduler interaktif aksesibel.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
.\uji.ps1
```
