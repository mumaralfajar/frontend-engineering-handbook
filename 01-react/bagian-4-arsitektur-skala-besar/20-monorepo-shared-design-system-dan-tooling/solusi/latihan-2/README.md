<!-- File: README.md -->
# Solusi Latihan 2 · Shared Zod 4 Contract (`@antrerapi/contracts`)

Latihan ini memastikan kontrak DTO lintas aplikasi (`BookingContractSchema`) memvalidasi `tenantSlug` (`BR-01`) dan nominal integer IDR (`BR-02`) di satu paket bersama.

## Kenapa solusi ini dibuat seperti ini

1. **Single Source of Truth:** Tipe TypeScript dan validator runtime Zod berasal dari satu skema bersama sehingga konsol admin dan widget reservasi tidak pernah berselisih skema.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
