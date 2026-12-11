# Solusi Latihan 2 · Propagasi Event & Delegasi `[data-action]`

Solusi untuk **Latihan 2 · [Menengah]** pada [materi modul F09](../../README.md).

## Kenapa solusinya begini

Memasang `addEventListener` pada ratusan baris daftar memboroskan memori serta gagal menangkap baris baru hasil penambahan dinamis. Dengan memasang **satu** listener pada container induk dan mencari `[data-action]` dari `event.target` ke atas (perilaku `closest()`), klik pada `<span>` ikon di dalam tombol tetap memicu aksi yang benar, sekaligus menghormati aturan fase Capture -> Target -> Bubble dan `stopPropagation`.

## Menguji

```powershell
npm test
```
