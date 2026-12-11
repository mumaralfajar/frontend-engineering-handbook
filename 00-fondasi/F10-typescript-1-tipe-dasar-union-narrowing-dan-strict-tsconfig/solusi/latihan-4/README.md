# Solusi Latihan 4 · Validator Webhook Multi-Channel dengan `instanceof` & `never`

## Mengapa solusi ini dirancang demikian

Menggabungkan assertion function `assertValidSignature`, narrowing `instanceof WebhookValidationError`, dan penjagaan exhaustiveness `never` pada handler union `'qris' | 'va' | 'card'` memaksa compiler memastikan setiap kanal baru ditangani tuntas dan error domain dibedakan secara bersih dari kegagalan sistem.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
