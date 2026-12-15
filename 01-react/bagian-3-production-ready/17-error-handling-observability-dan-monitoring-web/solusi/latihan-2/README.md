<!-- File: README.md -->
# Solusi Latihan 2 · Redaksi PII Event Telemetry (`BR-05`)

Latihan ini memastikan payload error yang dikirim ke Sentry/telemetry bebas dari NIK, nomor telepon, email, maupun token Bearer.

## Kenapa solusi ini dibuat seperti ini

1. **Pencegahan kebocoran di log:** Pesan exception sering menyertakan query atau parameter pengguna. Redaksi di satu titik batas mencegah pelanggaran UU PDP sebelum payload keluar dari browser.
2. **Penghapusan header rahasia:** Token otorisasi tidak boleh ikut terekam di breadcrumb maupun metadata error.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
