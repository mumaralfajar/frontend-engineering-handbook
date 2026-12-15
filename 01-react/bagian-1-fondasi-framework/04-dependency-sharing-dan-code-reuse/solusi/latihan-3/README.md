# Solusi Latihan 3 · Compound Component `<Accordion>` (`accordion.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Berbagi state implisit tanpa prop drilling:** `<Accordion.Trigger>` dan `<Accordion.Content>` membaca `openId` bersama melalui Context privat tanpa memaksa pemanggil mengirim `isOpen` dan `onToggle` manual di setiap item.
2. **Validasi hierarki jelas:** Hook internal `useAccordionCtx` dan `useItemId` langsung melempar pesan error jelas apabila subkomponen diletakkan di luar wadah induknya.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
