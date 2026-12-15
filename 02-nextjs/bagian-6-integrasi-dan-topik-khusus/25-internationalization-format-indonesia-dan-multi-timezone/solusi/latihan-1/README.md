# Solusi Latihan 1 · Detektor Locale dari Cookie & Header

`detectPreferredLocale` memprioritaskan nilai cookie `nm_locale` yang valid (`id`/`en`) sebelum memeriksa header `Accept-Language`, dengan fallback aman ke `'id'`.

```powershell
pnpm test
```
