# Solusi Latihan 1 · Headless UI Hook `useDisclosure` (`use-disclosure.ts`)

## Mengapa pendekatannya seperti ini?

1. **Pemisahan penuh logika vs markup visual:** `useDisclosure` menyediakan status `isOpen`, pengendali (`open`, `close`, `toggle`), serta prop helper (`getTriggerProps`, `getPanelProps`) tanpa memaksakan tag HTML maupun CSS tertentu.
2. **Aksesibilitas otomatis lewat `useId()`:** Atribut `aria-controls` pada tombol pemicu selalu mengarah tepat ke `id` panel yang dikendalikannya bahkan saat ada beberapa komponen disclosure di layar yang sama.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
