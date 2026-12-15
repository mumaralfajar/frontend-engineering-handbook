<!-- File: README.md -->
# Solusi Latihan 3 · Zustand 5 + `useShallow` Isolasi Render

Menunjukkan pemakaian `useShallow` pada Zustand 5 agar komponen hanya re-render saat slice yang dibacanya berubah.


Mengapa pola ini dipakai: tanpa `useShallow`, selector objek Zustand selalu membuat referensi baru setiap pembaruan store sehingga komponen ikut re-render tanpa alasan.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
