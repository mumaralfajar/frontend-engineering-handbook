# Solusi Latihan 2 · Strategi Cache-Control & ETag/304

Solusi untuk **Latihan 2 · [Menengah]** pada [materi modul F01](../../README.md).

## Kenapa solusinya begini

Memakai satu kebijakan cache untuk semua file menyebabkan bug klasik SPA: jika `index.html` di-cache berhari-hari, pengguna masih meminta hash `main.old.js` yang sudah dihapus setelah deploy (`ChunkLoadError`). Sebaliknya, jika bundle ber-hash memakai `no-store`, browser terus mengunduh ratusan kilobyte berulang kali. Pemisahan tiga profil (`no-cache, must-revalidate` + `ETag` untuk HTML, `immutable` 1 tahun untuk asset ber-hash, dan `private, no-store` untuk data sensitif) menyelesaikan keduanya sekaligus.

## Menguji

```powershell
npm test
```
