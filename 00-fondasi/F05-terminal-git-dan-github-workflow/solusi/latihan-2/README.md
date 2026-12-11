# Solusi Latihan 2 · Auditor `.gitignore` & `.gitattributes` Lintas OS

Solusi untuk **Latihan 2 · [Menengah]** pada [materi modul F05](../../README.md).

## Kenapa solusinya begini

Tim campuran Windows dan macOS/Linux sering terkena diff palsu ribuan baris atau skrip PowerShell error parsing karena `core.autocrlf` mengubah akhir baris secara otomatis tanpa kesepakatan repository. Mendefinisikan `.gitattributes` eksplisit (`* text=auto eol=lf` untuk kode sumber dan `*.ps1 text eol=crlf` khusus PowerShell) serta menjaga `.gitignore` memblokir `.env` tanpa ikut menyembunyikan `.env.example` mengunci konsistensi di level Git itu sendiri.

## Menguji

```powershell
npm test
```
