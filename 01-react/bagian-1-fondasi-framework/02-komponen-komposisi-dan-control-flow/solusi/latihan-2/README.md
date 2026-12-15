# Solusi Latihan 2 · Meneruskan `ref` Langsung sebagai Prop React 19 (`focusable-field.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Menghapus pembungkus `forwardRef`:** Mulai React 19, `ref` diperlakukan sebagai prop reguler pada Function Component (`ref?: Ref<HTMLInputElement>`). Kode jauh lebih ringkas dan tipe TypeScript langsung terhubung tanpa parameter generik `forwardRef<El, Props>` terpisah.
2. **Aksesibilitas form sejak level komponen:** Menghubungkan `aria-invalid` dan `aria-describedby` secara kondisional membantu pembaca layar menavigasi error form secara akurat.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
