# Solusi Latihan 4 · Auditor Kontrol Interaktif & Media

Solusi untuk **Latihan 4 · [Tantangan]** pada [materi modul F02](../../README.md).

## Kenapa solusinya begini

Nilai default `<button>` di dalam `<form>` adalah `submit`. Tombol sekunder seperti "Batal" atau "Tutup modal" yang lupa menyertakan `type="button"` sering tanpa sengaja men-submit form saat ditekan! Demikian juga `<svg>` ikon dekoratif di dalam tombol tidak boleh diumumkan sebagai simbol tak bermakna oleh screen reader (`aria-hidden="true"`), sedangkan `<img>` informatif wajib membawa `alt` deskriptif.

## Menguji

```powershell
npm test
```
