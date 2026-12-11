# Solusi Latihan 1 · Urutan Eksekusi Event Loop (Sync, Microtask, Macrotask)

Solusi untuk **Latihan 1 · [Dasar]** pada [materi modul F08](../../README.md).

## Kenapa solusinya begini

Setiap kali Call Stack JavaScript kosong, Event Loop **menguras seluruh Microtask Queue sampai habis** (termasuk microtask baru yang dijadwalkan di tengah fase microtask) sebelum mengambil satu Macrotask (`setTimeout`) atau masuk ke siklus Render Frame browser berikutnya. Karena itulah `Promise.resolve().then(...)` bersarang selalu berjalan lebih dulu daripada `setTimeout(fn, 0)`.

## Menguji

```powershell
npm test
```
