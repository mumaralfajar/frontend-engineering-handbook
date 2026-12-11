# Solusi Latihan 4 · Penjaga Race Condition Search dengan `AbortController`

Solusi untuk **Latihan 4 · [Tantangan]** pada [materi modul F08](../../README.md).

## Kenapa solusinya begini

Pada kotak pencarian autocomplete, request pertama ("ab") yang lambat di jaringan dapat kembali **sesudah** request kedua ("abc") yang lebih cepat selesai. Tanpa pembatalan aktif, UI menimpa hasil pencarian akurat `"abc"` dengan respons usang `"ab"`. Menyimpan `AbortController` per instansi controller dan memanggil `abort()` tiap kali query baru dikirim langsung menghentikan request lama beserta callback state-nya.

## Menguji

```powershell
npm test
```
