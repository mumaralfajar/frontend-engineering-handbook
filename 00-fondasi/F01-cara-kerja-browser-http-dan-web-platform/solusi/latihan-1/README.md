# Solusi Latihan 1 · Pemeriksa Same-Origin

Solusi untuk **Latihan 1 · [Dasar]** pada [materi modul F01](../../README.md).

## Kenapa solusinya begini

Banyak bug autentikasi dan CORS muncul karena developer membandingkan URL hanya dengan string matching (`url.startsWith(...)`) atau membandingkan `url.host` tanpa menormalisasi port default (`:80` untuk HTTP dan `:443` untuk HTTPS). Dengan mem-parse lewat Web Standard `new URL()`, normalisasi hostname (lowercase) serta port default menjadi eksplisit, dan skema selain `http:`/`https:` aman ditolak.

## Menguji

```powershell
npm test
```
