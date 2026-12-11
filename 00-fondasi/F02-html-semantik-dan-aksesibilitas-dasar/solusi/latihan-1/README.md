# Solusi Latihan 1 · Refaktor Div Soup ke Landmark Semantik

Solusi untuk **Latihan 1 · [Dasar]** pada [materi modul F02](../../README.md).

## Kenapa solusinya begini

Screen reader menavigasi halaman menggunakan daftar landmark (`<header>`, `<nav aria-label>`, `<main>`, `<footer>`) dan daftar heading (`h1` → `h2` → `h3`). Memakai `<div class="title">` atau melompati `h1` langsung ke `h3` membuat pengguna keyboard dan screen reader kehilangan peta struktur dokumen. Skip link di elemen pertama `<body>` juga mengizinkan pengguna keyboard melewati daftar tautan header secara instan.

## Menguji

```powershell
npm test
```
