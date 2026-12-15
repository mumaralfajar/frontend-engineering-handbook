# Kode Modul 30 — Headless UI Architecture & Publishing Design System

Proyek referensi AntreRapi untuk merancang komponen headless UI (mendukung controlled/uncontrolled state melalui `useControllableState`, polimorfisme `Slot`/`asChild`, `data-state`, dan roving keyboard ARIA) serta memvalidasi konfigurasi `package.json` sebelum mempublikasikan paket design system ESM.

## Struktur Berkas

- [src/headless/use-controllable-state.ts](src/headless/use-controllable-state.ts) — Hook state controlled vs uncontrolled.
- [src/headless/slot.tsx](src/headless/slot.tsx) — Primitif `Slot` (`asChild`) untuk menggabungkan props, `className`, dan event handler dengan aman.
- [src/headless/slot-picker.tsx](src/headless/slot-picker.tsx) — Komponen headless `SlotPicker` dengan `data-state` dan navigasi keyboard `ArrowLeft`/`ArrowRight`/`Home`/`End`.
- [src/publishing/exports-audit.ts](src/publishing/exports-audit.ts) — Validator `package.json` ESM (`sideEffects: false`, `exports`, `peerDependencies`).

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
.\uji.ps1
```
