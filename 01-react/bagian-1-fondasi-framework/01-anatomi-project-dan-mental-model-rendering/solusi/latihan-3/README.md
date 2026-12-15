# Solusi Latihan 3 · Header Tenant AntreRapi & Aturan Bisnis (`outlet-header.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Penegakan aturan bisnis sejak batas komponen:** Validasi slug tenant (`BR-01`) dan nominal integer Rupiah (`BR-02`) memastikan bug float seperti `50.5` gagal seketika di level render dibanding lolos ke layar pembayaran.
2. **Format zona waktu deterministik (`BR-03`):** Memakai `Intl.DateTimeFormat('id-ID', { timeZone })` secara eksplisit mencegah ketergantungan pada zona waktu mesin pengguna atau container test.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
