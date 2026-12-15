# Solusi Latihan 4 · Alur OAuth 2.0 Authorization Code + PKCE S256 (`pkce-flow.ts`)

## Mengapa pendekatannya seperti ini?

1. **Verifikasi `state` anti-CSRF login sebelum pertukaran kode:** Tanpa pencocokan `state`, penyerang dapat memaksa browser korban menukar kode otorisasi milik akun penyerang (login CSRF). Verifikasi memakai `timingSafeEqual` di atas hash SHA-256.
2. **Satu kali pakai untuk `authorization code`:** Sesuai RFC 6749 dan RFC 9700 (OAuth 2.0 Security Best Current Practice), `record.consumed` langsung ditandai `true` sebelum mengecek verifier sehingga kode curian tidak dapat dicoba ulang (replay attack), lalu sesi akhir dikembalikan sebagai cookie BFF `HttpOnly; Secure; SameSite=Lax`.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
