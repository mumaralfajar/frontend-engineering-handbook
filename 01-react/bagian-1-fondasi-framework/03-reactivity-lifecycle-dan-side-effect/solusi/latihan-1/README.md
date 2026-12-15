# Solusi Latihan 1 · Derived State Murni Tanpa `useEffect` (`booking-summary.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Menghilangkan double-render akibat state turunan di `useEffect`:** Menyimpan `totalIdr` lewat `useState` lalu memperbaruinya di `useEffect` memaksa React me-render nilai usang lebih dulu sebelum memicu render kedua yang baru benar.
2. **Komputasi sinkron dari props:** `items.reduce(...)` sudah cukup cepat (< 1 ms) sehingga dihitung langsung pada saat render tanpa state tambahan maupun `useEffect`.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
