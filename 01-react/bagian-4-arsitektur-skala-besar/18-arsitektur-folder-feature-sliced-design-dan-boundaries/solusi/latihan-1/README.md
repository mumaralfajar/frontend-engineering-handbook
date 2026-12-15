<!-- File: README.md -->
# Solusi Latihan 1 · Validasi Arah Layer FSD

Latihan ini memastikan modul pada layer lebih rendah (misalnya `entities`) tidak pernah meng-import layer di atasnya (`features` atau `widgets`).

## Kenapa solusi ini dibuat seperti ini

1. **Dependensi searah:** Peringkat numerik (`shared=0` sampai `app=5`) membuat pengecekan aturan FSD menjadi perbandingan satu baris yang deterministik.
2. **Mencegah spaghetti graph:** Menolak import ke atas sejak dini mencegah ketergantungan sirkular antar fitur.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
