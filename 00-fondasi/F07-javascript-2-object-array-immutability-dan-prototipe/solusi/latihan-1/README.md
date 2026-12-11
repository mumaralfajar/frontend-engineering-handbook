# Solusi Latihan 1 · Pipeline Katalog Non-Mutating (`toSorted`, `Object.groupBy`, `Map`)

Solusi untuk **Latihan 1 · [Dasar]** pada [materi modul F07](../../README.md).

## Kenapa solusinya begini

Memakai `Array.prototype.sort()` langsung memutasi array asal yang bisa saja sedang diobservasi React, Angular, maupun kode modul lain. Menggantinya dengan `.filter()` + `.toSorted()` lalu mengelompokkan via `Object.groupBy()` menjaga input awal tetap utuh, sementara indeks `Map` mengamankan lookup SKU dari bentrok properti objek seperti `toString` atau `constructor`.

## Menguji

```powershell
npm test
```
