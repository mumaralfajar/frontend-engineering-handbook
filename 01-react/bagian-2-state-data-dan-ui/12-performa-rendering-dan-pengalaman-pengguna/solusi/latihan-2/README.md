<!-- File: README.md -->
# Solusi Latihan 2 · Pembentuk CSV RFC 4180 + Masking Telepon (`BR-05`)

Meng-escape koma dan tanda kutip sesuai RFC 4180 sekaligus me-mask nomor telepon pelanggan sebelum di-export di luar main thread.


Mengapa pola ini dipakai: memisahkan pembentuk CSV murni beserta masking telepon (`BR-05`) membuat UI tetap bebas blokir dan aman dijalankan di Web Worker.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
