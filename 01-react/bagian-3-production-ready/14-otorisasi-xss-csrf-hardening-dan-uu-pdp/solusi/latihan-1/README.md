<!-- File: README.md -->
# Solusi Latihan 1 · Evaluator RBAC + ABAC Lintas Tenant (`BR-01`)

Memeriksa kecocokan `tenantSlug` sekaligus hierarki peran `STAFF < ADMIN < OWNER` sebelum menampilkan aksi sensitif.

Mengapa pola ini dipakai: pengecekan role saja tanpa memeriksa atribut `tenantSlug` dapat membocorkan kontrol admin lintas cabang (`BR-01`), meskipun otorisasi mutlak tetap harus ditegakkan di backend.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
