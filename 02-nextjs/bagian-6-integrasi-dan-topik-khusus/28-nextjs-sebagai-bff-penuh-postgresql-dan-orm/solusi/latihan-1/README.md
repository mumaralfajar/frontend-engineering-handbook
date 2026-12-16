# Solusi Latihan 1 · Singleton Pool Guard

`getSingletonPool` menyimpan instance pool di `globalThis` agar hot-reload development tidak membuka koneksi PostgreSQL baru berulang kali.

```powershell
pnpm test
```
