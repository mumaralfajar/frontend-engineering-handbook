<!-- File: README.md -->
# Solusi Latihan 4 · Daftar Tervirtualisasi 2.000 Item (`@tanstack/react-virtual`)

Menjaga node DOM di layar tetap di bawah 30 baris meski daftar sumber berisi 2.000 item antrean menggunakan `useVirtualizer`.


Mengapa pola ini dipakai: me-render ribuan node DOM sekaligus memicu layout thrashing dan lonjakan INP, sedangkan virtualizer hanya me-render baris di viewport.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
