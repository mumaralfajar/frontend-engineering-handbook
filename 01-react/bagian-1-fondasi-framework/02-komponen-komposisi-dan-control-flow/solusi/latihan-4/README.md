# Solusi Latihan 4 · Kestabilan Identitas `key` saat Urutan Berubah (`reorderable-queue.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Mengganti `key={index}` dengan ID bisnis stabil (`bookingId`):** Ketika baris VIP baru disisipkan ke indeks `0`, `key={index}` menipu Fiber sehingga mengira input Rina yang lama kini milik VIP Baru.
2. **Identitas konsisten di DOM:** Memakai `bookingId` membuat Fiber memindahkan node DOM milik Rina ke posisi baru sambil menciptakan input kosong segar bagi VIP Baru.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
