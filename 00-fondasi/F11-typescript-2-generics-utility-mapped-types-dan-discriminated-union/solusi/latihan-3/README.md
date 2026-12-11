# Solusi Latihan 3 · Turunan DTO API via Utility Type

## Mengapa solusi ini dirancang demikian

Mendefinisikan ulang interface baru untuk request create, patch, maupun card ringkasan sering membuat tipe terputus ketika entitas utama berubah. Memakai `Pick`, `Omit`, `Partial`, `Readonly`, serta mengekstrak tipe kembalian fungsi asinkron lewat `Awaited<ReturnType<typeof fetchProductRecord>>` menjaga satu sumber kebenaran agar perubahan field otomatis menjalar ke seluruh proyek saat `tsc --noEmit`.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
