<!-- File: README.md -->
# Solusi Latihan 3 · Deteksi Circular Dependency (DFS)

Latihan ini mendeteksi siklus ketergantungan antar modul menggunakan penelusuran DFS (*depth-first search*) sebelum bundel produksi rusak oleh `undefined` import.

## Kenapa solusi ini dibuat seperti ini

1. **Deteksi jalur persis:** Mengembalikan daftar node siklus (`['a', 'b', 'a']`) memudahkan engineer memutus lingkaran ketergantungan.
2. **Kompleksitas linear `O(V + E)`:** Set `visiting` dan `visited` menjaga traversal cepat di repository besar.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
