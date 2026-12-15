<!-- File: README.md -->
# Solusi Latihan 2 · Strategy Pattern Tarif Integer IDR (`BR-02`)

Latihan ini mengganti rangkaian `if/else` penentuan diskon menjadi peta strategi bertipe ketat untuk `regular`, `vip`, dan `promo`.

## Kenapa solusi ini dibuat seperti ini

1. **Terbuka untuk ekstensi:** Menambah paket harga baru cukup mendaftarkan entri baru di map strategi tanpa memodifikasi logika komponen UI.
2. **Bebas floating-point drift:** Seluruh perhitungan tetap memakai integer rupiah (`BR-02`).

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
