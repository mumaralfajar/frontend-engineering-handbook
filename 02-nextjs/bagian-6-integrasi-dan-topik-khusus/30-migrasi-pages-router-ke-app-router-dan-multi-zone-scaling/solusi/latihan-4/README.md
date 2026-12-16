# Solusi Latihan 4 · Pembangun Header Cookie Sesi Lintas Zona

`buildSharedSessionCookieHeader` menyusun atribut `Set-Cookie` (`Domain=.nusamarket.test`, `HttpOnly`, `SameSite=Lax`) agar sesi tetap aktif saat `pages/` dan `app/` hidup berdampingan.

```powershell
pnpm test
```
