# Solusi Latihan 2 · Parser & Auditor Variabel Lingkungan `VITE_*`

## Mengapa solusi ini dirancang demikian

Variabel berawalan `VITE_` di-inline langsung ke berkas JavaScript hasil `vite build` sebagai teks statis agar browser dapat membacanya tanpa koneksi server tambahan. Menaruh kata kunci seperti `VITE_PAYMENT_SECRET_KEY` atau `VITE_DB_PASSWORD` membocorkan kredensial ke publik melalui DevTools, sementara parsing terstruktur memisahkan konfigurasi publik build-time dari secret sisi server.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
