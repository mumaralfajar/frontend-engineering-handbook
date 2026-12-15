# Solusi Latihan 2 · Split State vs Dispatch Context React 19 (`outlet-context.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Menghindari re-render pada komponen pemicu aksi:** Memisahkan `OutletStateContext` dan `OutletDispatchContext` menjamin referensi fungsi `dispatch` tetap stabil sehingga tombol `<StaffButtons />` tidak ikut di-render ulang ketika `activeStaffCount` berubah.
2. **Sintaksis langsung React 19 `<Context value={...}>`:** Menggantikan `<Context.Provider value={...}>` yang lebih panjang.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
