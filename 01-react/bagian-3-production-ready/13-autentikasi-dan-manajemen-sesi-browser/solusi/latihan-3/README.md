<!-- File: README.md -->
# Solusi Latihan 3 · In-Memory Token Vault dengan Skew Buffer

Menyimpan access token hanya di closure memori beserta `expiresAtMs` dan buffer aman `30_000 ms` sebelum kedaluwarsa.

Mengapa pola ini dipakai: token di memori terlindungi dari ekstraksi `localStorage` oleh XSS, dan clock-skew buffer mencegah pengiriman token yang baru saja kedaluwarsa di server.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
