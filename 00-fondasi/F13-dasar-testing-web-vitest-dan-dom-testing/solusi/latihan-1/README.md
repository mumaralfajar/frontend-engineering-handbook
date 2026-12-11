# Solusi Latihan 1 · Unit Test Kalkulator Angsuran IDR (Vitest 5)

## Mengapa solusi ini dirancang demikian

Menguji logika finansial murni seperti cicilan IDR tanpa ketergantungan DOM maupun server HTTP membuat test berjalan dalam milidetik (unit test cepat). Mengembalikan sisa pembulatan pada cicilan terakhir menjaga jumlah seluruh angsuran selalu sama persis dengan pokok pinjaman dalam satuan integer Rupiah tanpa kebocoran pecahan float.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
