# Solusi Latihan 3 · Perbaikan Konteks `this` pada Callback Terlepas

Solusi untuk **Latihan 3 · [Menengah]** pada [materi modul F06](../../README.md).

## Kenapa solusinya begini

Di mode strict ES Modules, mengoper method objek secara langsung (`const fn = svc.notify`) menghapus ikatan `this`, sehingga `this` bernilai `undefined` saat dipanggil sebagai callback event listener atau `Promise.then`. Dengan mendefinisikan method handler sebagai arrow function (`class field arrow`) atau mengikatnya secara eksplisit lewat `.bind(this)`, nilai `this` tetap menunjuk instansi service tersebut meski dilepas menjadi variabel fungsi terpisah.

## Menguji

```powershell
npm test
```
