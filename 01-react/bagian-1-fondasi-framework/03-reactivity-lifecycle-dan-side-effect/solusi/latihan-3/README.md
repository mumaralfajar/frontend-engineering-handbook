# Solusi Latihan 3 · Hook Eksternal `useSyncExternalStore` (`use-online-status.ts`)

## Mengapa pendekatannya seperti ini?

1. **Sinkronisasi aman tanpa visual tearing:** `useSyncExternalStore` menyambungkan store eksternal browser (`navigator.onLine` + event `online`/`offline`) dengan cara yang kompatibel dengan React 19 concurrent rendering.
2. **Menyediakan `getServerSnapshot`:** Wajib disertakan agar hook tetap aman apabila suatu saat komponen ikut di-render atau di-pre-render di lingkungan server (SSR).

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
