# Solusi Latihan 4 · Kebijakan Branch (`merge` vs `rebase`) & Env Var Shell

Solusi untuk **Latihan 4 · [Tantangan]** pada [materi modul F05](../../README.md).

## Kenapa solusinya begini

Aturan emas Git adalah melarang keras `git rebase` pada branch bersama yang sudah di-push dan dipakai rekan tim (`main`, `release/*`), karena rebase menulis ulang hash commit dan merusak sinkronisasi riwayat rekan kerja. Rebase tepat digunakan secara lokal sebelum Pull Request di-merge atau memakai `--force-with-lease` hanya di branch fitur pribadi. Konversi variabel lingkungan antara PowerShell (`$env:NAME = 'val'`) dan Bash (`export NAME="val"`) juga mencegah kesalahpahaman perintah saat membaca dokumentasi tim multi-platform.

## Menguji

```powershell
npm test
```
