<!-- File: README.md -->
# Solusi Latihan 4 · `useMutation` Optimistic Update & Rollback `409 Conflict`

Menunjukkan alur `onMutate` (cancelQueries + snapshot + update cache lokal) dan `onError` (rollback snapshot saat server membalas `409 Conflict`).

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
