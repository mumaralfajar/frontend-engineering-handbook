# Solusi Latihan 4 · Branded ID Domain & Mapped Validation Schema

## Mengapa solusi ini dirancang demikian

Structural typing membuat `accountId: string` dan `transferId: string` bebas tertukar di parameter fungsi tanpa peringatan compiler. Branded type dengan `unique symbol` memberi batas nominal pada waktu kompilasi tanpa biaya objek tambahan saat runtime, sementara mapped type `FieldErrors<T>` memastikan daftar pesan validasi selalu selaras dengan field formulir domain.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
