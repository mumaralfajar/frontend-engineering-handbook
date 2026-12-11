# Solusi Latihan 2 · Formulir Aksesibel & Live Region

Solusi untuk **Latihan 2 · [Menengah]** pada [materi modul F02](../../README.md).

## Kenapa solusinya begini

Placeholder bukan pengganti `<label>` karena teks placeholder hilang saat pengguna mulai mengetik dan sering tidak terbaca sebagai label kontrol. Menghubungkan `<label for="...">`, `aria-describedby` ke elemen error, `aria-invalid="true"`, dan menyediakan live region `aria-live="polite"` / `role="alert"` memastikan screen reader langsung mengabarkan kesalahan maupun keberhasilan tanpa memaksa pengguna menebak-nebak.

## Menguji

```powershell
npm test
```
