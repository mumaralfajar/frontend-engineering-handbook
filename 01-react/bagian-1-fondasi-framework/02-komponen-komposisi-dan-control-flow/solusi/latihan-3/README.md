# Solusi Latihan 3 · Komposisi `children` & Slot Props (`data-card.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Mengganti puluhan prop konfigurasi kaku dengan slot `ReactNode`:** Daripada menerima `buttonLabel`, `onButtonClick`, `emptyTitle`, dan `emptyIcon`, komponen `DataCard` cukup menerima slot JSX `toolbar` dan `emptyFallback`.
2. **Bebas prop drilling:** Elemen yang ditaruh ke `toolbar` maupun `children` langsung berinteraksi dengan state komponen pemanggil di tingkat atas.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
