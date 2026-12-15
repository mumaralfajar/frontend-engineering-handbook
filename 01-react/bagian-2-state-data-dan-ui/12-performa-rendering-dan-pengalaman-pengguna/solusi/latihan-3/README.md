<!-- File: README.md -->
# Solusi Latihan 3 · Isolasi Re-Render dengan `memo` & `useCallback`

Memisahkan daftar item berat ke komponen `memo` yang menerima callback stabil dari `useCallback` agar ketikan pada input luar tidak me-render ulang daftar.


Mengapa pola ini dipakai: tanpa `useCallback`, referensi fungsi baru di setiap render parent langsung membatalkan perlindungan `memo` pada komponen daftar anak.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
