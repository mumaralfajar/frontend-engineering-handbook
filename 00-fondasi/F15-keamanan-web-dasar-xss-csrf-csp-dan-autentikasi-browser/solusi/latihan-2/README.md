# Solusi Latihan 2 · Verifikasi CSRF Berlapis & Session Cookie (`csrf-guard.ts`)

## Mengapa pendekatannya seperti ini?

1. **Pertahanan berlapis (Defense in Depth):** Cookie `SameSite=Lax` tidak cukup sendirian bila terdapat kerentanan subdomain takeover atau form redirect lama. Kombinasi `Sec-Fetch-Site`, allowlist `Origin`, serta perbandingan token anti-CSRF secara waktu konstan (`timingSafeEqual` di atas hash SHA-256 berpanjang tetap) mencegah serangan timing side-channel sekaligus request cross-site palsu.
2. **Validasi karakter cookie & atribut wajib:** `HttpOnly` menutup akses `document.cookie`, `Secure` memastikan transmisi terenkripsi TLS, sementara penolakan spasi/`\r`/`\n`/`;` pada `value` mencegah injeksi header cookie.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
