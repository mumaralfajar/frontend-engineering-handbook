<!-- File: README.md -->
# Solusi Latihan 4 · Dialog Pembatalan Aksesibel Berbasis `@radix-ui/react-dialog`

Menunjukkan dialog modal aksesibel dengan focus trap, `Dialog.Title`, `Dialog.Description`, penutupan tombol `Escape`, serta pengumuman `role="status"`.


Mengapa pola ini dipakai: memakai primitif headless Radix menghindari bug focus trap, penutupan `Escape`, dan pengembalian fokus yang sering terlewat pada modal buatan sendiri.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
