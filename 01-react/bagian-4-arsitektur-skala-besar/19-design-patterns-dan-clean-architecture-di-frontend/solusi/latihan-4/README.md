<!-- File: README.md -->
# Solusi Latihan 4 · Facade Hook `useScheduleFacade`

Latihan ini membungkus filter jadwal, strategi tarif, dan aksi pembaruan slot yang dapat di-undo ke dalam satu custom hook Facade yang mudah diuji lewat `renderHook`.

## Kenapa solusi ini dibuat seperti ini

1. **Komponen presentasional tetap tipis:** Komponen UI tidak perlu tahu cara kerja stack undo maupun peta strategi diskon.
2. **Pengujian cepat tanpa DOM berat:** Hook Facade dapat diverifikasi langsung dengan `renderHook` sebelum dirakit ke layar.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
