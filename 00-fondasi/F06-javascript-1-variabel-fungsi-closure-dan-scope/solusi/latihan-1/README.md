# Solusi Latihan 1 · Enkapsulasi Brankas Privat Berbasis Closure

Solusi untuk **Latihan 1 · [Dasar]** pada [materi modul F06](../../README.md).

## Kenapa solusinya begini

Dengan menyimpan `balance` dan `history` di dalam scope fungsi pabrik `createBankVault()`, tidak ada kode luar yang dapat menulis `vault.balance = 9999999` secara langsung. Selain itu, `getHistory()` mengembalikan salinan dangkal baru (`history.map(...)`) supaya mutasi array oleh pemanggil luar tidak merusak catatan asli di dalam closure.

## Menguji

```powershell
npm test
```
