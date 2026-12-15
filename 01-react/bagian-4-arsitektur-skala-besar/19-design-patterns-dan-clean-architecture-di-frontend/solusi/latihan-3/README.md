<!-- File: README.md -->
# Solusi Latihan 3 · Command Pattern Undo/Redo

Latihan ini mengimplementasikan stack Command Pattern (`execute`, `undo`, `redo`) dengan batas kapasitas riwayat agar memori browser tetap terkendali.

## Kenapa solusi ini dibuat seperti ini

1. **Aksi reversibel:** Membungkus mutasi ke pasangan `execute`/`undo` memungkinkan resepsionis membatalkan salah klik dengan aman.
2. **Penghapusan cabang `future`:** Menjalankan perintah baru setelah `undo` mengosongkan antrean `redo` agar linimasa state tetap konsisten.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
