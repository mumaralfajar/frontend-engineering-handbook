# Solusi Latihan 1 · Commit Linter & Kalkulator Release Bump

Solusi untuk **Latihan 1 · [Dasar]** pada [materi modul F05](../../README.md).

## Kenapa solusinya begini

Mesin rilis otomatis (seperti release-please atau semantic-release) menentukan kenaikan versi SemVer langsung dari riwayat commit Conventional Commits. Dengan memisahkan parsing `type(scope)!: description` dari pemindaian footer `BREAKING CHANGE:` lalu mengambil prioritas bump tertinggi (`major > minor > patch > none`), tim dapat menghindari keputusan naik versi yang subjektif sebelum deployment.

## Menguji

```powershell
npm test
```
