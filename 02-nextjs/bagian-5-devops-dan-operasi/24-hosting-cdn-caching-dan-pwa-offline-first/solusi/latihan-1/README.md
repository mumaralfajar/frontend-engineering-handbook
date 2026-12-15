# Solusi Latihan 1 · Kebijakan Header `Cache-Control` CDN

`resolveCdnCacheControl` menetapkan `private, no-store` untuk `/api/auth`, `/checkout`, dan `/api/private`, `immutable` untuk `/_next/static/`, serta `s-maxage` + `stale-while-revalidate` untuk katalog publik.

```powershell
pnpm test
```
