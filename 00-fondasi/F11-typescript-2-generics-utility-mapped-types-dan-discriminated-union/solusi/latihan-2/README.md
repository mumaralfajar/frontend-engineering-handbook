# Solusi Latihan 2 · State Machine Form Checkout dengan Discriminated Union

## Mengapa solusi ini dirancang demikian

Memakai tiga boolean terpisah (`isSubmitting`, `isPaid`, `hasError`) mengizinkan kombinasi status mustahil seperti `isSubmitting: true` sekaligus `isPaid: true`. Memodelkan alur sebagai `CheckoutState` discriminated union (`editing` | `submitting` | `paid` | `failed`) memastikan data hanya eksis pada tahap yang relevan serta dilindungi `assertNever` ketika event baru ditambahkan.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
