# Solusi Latihan 3 · Akses Indeks Aman (`noUncheckedIndexedAccess` & `exactOptionalPropertyTypes`)

## Mengapa solusi ini dirancang demikian

Mengaktifkan `noUncheckedIndexedAccess: true` membuat setiap akses `array[i]` dan `record[key]` bertipe `T | undefined`, menangkap bug out-of-bounds saat compile. Sementara `exactOptionalPropertyTypes: true` membedakan antara properti opsional yang tidak ada sama sekali dan properti yang secara sadar bernilai `undefined`.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
