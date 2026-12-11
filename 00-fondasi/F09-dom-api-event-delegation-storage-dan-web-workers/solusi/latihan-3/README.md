# Solusi Latihan 3 · Safe Storage Berversi dengan TTL & Guardrail Keamanan

Solusi untuk **Latihan 3 · [Menengah]** pada [materi modul F09](../../README.md).

## Kenapa solusinya begini

`localStorage` bersifat sinkron, berbagi seluruh origin tab yang sama, dan dapat melempar `SyntaxError` jika entri diubah manual atau `QuotaExceededError` saat kapasitas 5–10 MB penuh. Dengan membungkus pembacaan dan penulisan menggunakan nomor `schemaVersion`, batas kedaluwarsa `ttlMs`, penangkapan error kuota, serta guardrail menolak penyimpanan kata kunci sensitif (`token`, `jwt`, `password`), state UI ringan seperti draft form tetap tahan banting tanpa membuka celah pencurian sesi XSS.

## Menguji

```powershell
npm test
```
