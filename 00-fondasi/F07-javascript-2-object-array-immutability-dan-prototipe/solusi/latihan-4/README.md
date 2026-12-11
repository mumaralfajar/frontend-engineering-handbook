# Solusi Latihan 4 · Prototype Chain & Metadata Cache `WeakMap`

Solusi untuk **Latihan 4 · [Tantangan]** pada [materi modul F07](../../README.md).

## Kenapa solusinya begini

Setiap pewarisan `class B extends A` di JavaScript sebenarnya hanyalah penyambungan prototype chain yang dapat ditelusuri dengan `Object.getPrototypeOf()`. Sementara itu, saat kita perlu menempelkan hasil komputasi metadata per objek entitas (atau elemen DOM) tanpa memodifikasi objek aslinya maupun menahan garbage collector saat objek dihapus, `WeakMap` memberi penyimpanan lemah (weak reference) yang membebaskan memori secara otomatis begitu objek kunci tidak lagi dipakai.

## Menguji

```powershell
npm test
```
