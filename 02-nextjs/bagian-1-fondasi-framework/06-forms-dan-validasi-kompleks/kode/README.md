# Kode Modul 06 Next.js — Forms & Validasi Kompleks

Proyek referensi NusaMarket untuk mutasi aman berbasis Server Actions (`'use server'`), validasi skema Zod 4 di server, perhitungan ulang subtotal integer IDR (`BR-01`/`BR-02`), serta `useActionState` untuk pending state dan error per-field.

## Struktur Berkas

- [src/app/actions.ts](src/app/actions.ts) — Server Action `addToCartAction` dengan validasi Zod 4 dan perhitungan harga dari katalog server.
- [src/components/cart-action-form.tsx](src/components/cart-action-form.tsx) — Client Form memakai React 19 `useActionState`.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
.\uji.ps1
```
