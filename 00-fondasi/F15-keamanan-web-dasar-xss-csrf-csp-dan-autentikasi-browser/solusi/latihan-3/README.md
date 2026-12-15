# Solusi Latihan 3 · Auditor Header Content Security Policy (`csp-auditor.ts`)

## Mengapa pendekatannya seperti ini?

1. **Mengaudit `script-src` dengan fallback ke `default-src`:** Sesuai spesifikasi W3C CSP Level 3, bila `script-src` tidak dicantumkan secara eksplisit, browser mewarisi aturan `default-src`. Auditor meniru mekanisme fallback ini agar kebijakan longgar di `default-src` tetap tertangkap.
2. **Penolakan kombinasi mematikan:** `'unsafe-inline'`, `'unsafe-eval'`, dan `*` pada `script-src` langsung melemahkan pertahanan XSS dari CSP; sedangkan `object-src 'none'` menutup plugin warisan dan `frame-ancestors 'none'` melindungi halaman sensitif dari clickjacking.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
