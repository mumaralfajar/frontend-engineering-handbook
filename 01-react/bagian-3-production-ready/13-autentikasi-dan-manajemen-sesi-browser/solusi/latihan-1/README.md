<!-- File: README.md -->
# Solusi Latihan 1 · Generator PKCE `S256` & Verifikasi `state`

Menghasilkan `code_challenge` SHA-256 berformat base64url sesuai RFC 7636 serta memverifikasi parameter `state` pada callback OAuth 2.0.

Mengapa pola ini dipakai: PKCE `S256` mencegah pencurian authorization code oleh pihak ketiga di public SPA, sedangkan pemeriksaan `state` mencegah serangan Login CSRF.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
