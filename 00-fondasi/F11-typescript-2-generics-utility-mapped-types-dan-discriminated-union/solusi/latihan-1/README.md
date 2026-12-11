# Solusi Latihan 1 · Utilitas Koleksi Generic dengan Constraint `extends` & `keyof`

## Mengapa solusi ini dirancang demikian

Tanpa constraint `K extends keyof T`, fungsi pengelompokan atau pengurutan menerima nama properti sembarang yang berisiko menghasilkan `undefined` diam-diam saat nama kolom berubah. Menulis `groupByKey<T extends object, K extends keyof T>` mengikat tipe kunci ke properti asli item dan menghasilkan `Map<T[K], T[]>` yang presisi, sedangkan `NumericKeys<T>` menjamin `sortByNumericKey` hanya mau menerima field bertipe `number`.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
