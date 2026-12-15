<!-- File: README.md -->
# Solusi Latihan 2 · Query Key Factory Terisolasi Per Tenant (`BR-01`)

Menunjukkan query key factory deterministik yang mengisolasi seluruh cache TanStack Query berdasarkan `tenantSlug`.


Mengapa pola ini dipakai: awalan `tenantSlug` pada setiap query key mempermudah penghapusan seluruh cache tenant lama dengan satu panggilan `removeQueries` (`BR-01`).
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
