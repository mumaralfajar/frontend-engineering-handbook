# Solusi Latihan 3 · Resilient `fetch` Wrapper (`res.ok`, Retry Transien, & `AbortSignal`)

Solusi untuk **Latihan 3 · [Menengah]** pada [materi modul F08](../../README.md).

## Kenapa solusinya begini

Fungsi native `fetch()` hanya me-reject bila jaringan terputus atau dibatalkan `AbortController` — respons HTTP `404` dan `500` tetap ter-resolve normal. Dengan membungkus `fetch` untuk memeriksa `!res.ok` terlebih dahulu, aplikasi gagal secara eksplisit dengan membawa status code HTTP. Sementara itu, mekanisme retry ber-backoff hanya mengulang error transien (`429`, `5xx`, dan kegagalan jaringan) dan langsung berhenti pada `400`/`404` atau saat `AbortSignal` dipicu supaya tidak memperparah beban backend.

## Menguji

```powershell
npm test
```
