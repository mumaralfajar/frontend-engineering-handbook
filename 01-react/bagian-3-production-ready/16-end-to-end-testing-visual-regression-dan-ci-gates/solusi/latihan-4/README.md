<!-- File: README.md -->
# Solusi Latihan 4 · Gate Aksesibilitas Axe untuk CI

Menyaring hasil audit Axe agar pelanggaran `critical` dan `serious` menggagalkan pipeline CI sambil melaporkan daftar rule ID.

Mengapa pola ini dipakai: tanpa automated gate pada pelanggaran `critical`/`serious`, regresi kontras warna atau label hilang dapat masuk ke production tanpa disadari.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
