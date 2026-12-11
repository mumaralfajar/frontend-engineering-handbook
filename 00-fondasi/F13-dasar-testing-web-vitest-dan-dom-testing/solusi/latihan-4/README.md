# Solusi Latihan 4 · Integration Test Pencarian Asinkron + `fetch` Mock + Race Condition

## Mengapa solusi ini dirancang demikian

Integration test widget asinkron harus memastikan UI benar-benar menampilkan status loading, pulih ketika server sempat mengembalikan `503` lalu diulang, serta tidak pernah menimpa hasil pencarian terbaru oleh respons permintaan lama yang datang terlambat (race condition dicegah melalui `AbortController`).

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
