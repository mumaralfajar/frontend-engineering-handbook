# Solusi Latihan 4 · Store `Idempotency-Key` & Kebijakan Header CORS Aman

## Mengapa solusi ini dirancang demikian

Mengizinkan retry otomatis pada endpoint mutasi `POST /checkout` tanpa `Idempotency-Key` berisiko menciptakan dua transaksi terpotong, sedangkan memakai key yang sama untuk nominal berbeda dapat menyelipkan bug serius tanpa deteksi hash body. Sementara itu di lapisan CORS, mengombinasikan wildcard `*` dengan cookie kredensial atau memantulkan seluruh header `Origin` secara membabi buta melanggar spesifikasi keamanan browser dan membahayakan cache CDN bila `Vary: Origin` terlewat.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
