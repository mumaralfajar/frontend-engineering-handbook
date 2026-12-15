# Solusi Latihan 1 · Cursor Pagination Stabil (Base64URL)

## Mengapa solusi ini dirancang demikian

Offset pagination (`?page=2&limit=10`) meleset ketika baris baru masuk di tengah proses baca pengguna sehingga item akhir halaman 1 bergeser muncul ulang sebagai item awal halaman 2. Cursor pagination menyematkan penanda ID item terakhir ke token base64url agar halaman berikutnya selalu mulai persis sesudah ID tersebut tanpa duplikasi.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
