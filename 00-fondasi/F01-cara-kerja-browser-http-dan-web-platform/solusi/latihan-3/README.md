# Solusi Latihan 3 · Kebijakan CORS & Preflight OPTIONS

Solusi untuk **Latihan 3 · [Menengah]** pada [materi modul F01](../../README.md).

## Kenapa solusinya begini

Browser memblokir CORS di sisi client jika server membalas `Access-Control-Allow-Origin: *` bersamaan dengan `Access-Control-Allow-Credentials: true`. Selain itu, CDN/proxy bisa keliru menyajikan header CORS milik Origin A ke Origin B bila server lupa menyertakan `Vary: Origin`. Middleware ini menegakkan allow-list eksplisit sejak awal dan menangani preflight `OPTIONS` secara terprediksi.

## Menguji

```powershell
npm test
```
