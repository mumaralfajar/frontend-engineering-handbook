# Solusi Latihan 1 · Conditional Rendering Bebas Bocor Angka `0` (`queue-badge.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Mengganti `{pendingCount && ...}` dengan ekspresi boolean eksplisit atau ternary:** Di JSX, React tetap me-render angka `0` ke DOM apabila sisi kiri operator `&&` bernilai `0` (sementara `false`, `null`, dan `undefined` diabaikan).
2. **Ternary `pendingCount > 0 ? ... : null`:** Eksplisit menyatakan dua cabang tampilan sehingga tidak pernah meninggalkan teks `'0'` nyasar di UI.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
