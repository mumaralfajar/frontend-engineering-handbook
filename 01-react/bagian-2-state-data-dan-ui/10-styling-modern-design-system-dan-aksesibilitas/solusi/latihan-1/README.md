<!-- File: README.md -->
# Solusi Latihan 1 · `cn()` + `cva` untuk Status Badge

Menunjukkan pencegahan konflik class Tailwind memakai `tailwind-merge` + `clsx` serta pemetaan varian memakai `class-variance-authority`.


Mengapa pola ini dipakai: menggabungkan string class Tailwind mentah berisiko kalah oleh urutan CSS, sedangkan `tailwind-merge` menyelesaikan konflik utilitas secara deterministik.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
