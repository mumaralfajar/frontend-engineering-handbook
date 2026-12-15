# Solusi Latihan 2 · Timer `useEffect` + Functional Updater (`countdown-slot.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Functional updater `prev => ...` mencegah stale closure:** Interval cukup dibuat satu kali tanpa memasukkan `remaining` ke dependency array `useEffect`, karena React selalu menyuplai nilai terbaru ke fungsi updater.
2. **Cleanup `clearInterval` menyelamatkan dari `<StrictMode>`:** Pemanggilan ganda effect saat development akan menghentikan timer pertama sebelum timer kedua berjalan sehingga hitungan mundur tidak melompat dua kali lipat.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
