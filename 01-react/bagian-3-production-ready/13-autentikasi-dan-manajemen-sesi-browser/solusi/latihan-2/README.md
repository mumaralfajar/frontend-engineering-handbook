<!-- File: README.md -->
# Solusi Latihan 2 · Pure Single-Flight Refresher

Menggabungkan seluruh pemanggilan refresh serentak ke satu Promise aktif lalu mereset slot setelah selesai atau gagal.

Mengapa pola ini dipakai: tanpa Single-Flight lock, 5 request API paralel yang menerima `401` akan memicu 5 kali rotasi refresh token secara bersamaan dan membatalkan sesi pengguna.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
