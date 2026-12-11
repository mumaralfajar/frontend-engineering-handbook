# Solusi Latihan 2 · Parser Boundary `unknown` Formulir Pelanggan

## Mengapa solusi ini dirancang demikian

Data dari input pengguna atau `JSON.parse()` berada di luar jaminan statis TypeScript. Menerimanya sebagai `unknown` (bukan `any`) memaksa fungsi `parseCustomerIntake` mempersempit setiap field secara eksplisit melalui `typeof`, `in`, dan custom type predicate `isCustomerIntakeInput` sebelum dikembalikan ke domain aplikasi.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
