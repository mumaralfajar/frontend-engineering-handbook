<!-- File: README.md -->
# Solusi Latihan 3 · `useQuery` Paginasi & Deduplikasi Request dengan MSW 3

Menunjukkan pengambilan daftar berpaginasi memakai `useQuery` (`staleTime: 30_000`) dan pengujian dengan MSW 3 `setupServer`.


Mengapa pola ini dipakai: kombinasi `staleTime: 30_000` dan pemeriksaan `res.ok` membuat paginasi bolak-balik hemat bandwidth sekaligus gagal eksplisit pada error HTTP 4xx/5xx.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
