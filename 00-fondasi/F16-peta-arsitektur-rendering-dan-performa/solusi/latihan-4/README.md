# Solusi Latihan 4 · Simulasi Timeline CSR vs Blocking SSR vs Streaming SSR (`rendering-timeline.ts`)

## Mengapa pendekatannya seperti ini?

1. **Menampakkan trade-off waterfall CSR:** Pada jaringan seluler dengan `jsDownloadAndParseMs` besar, CSR mengalami waterfall serial: baru memanggil API produk sesudah bundle JS selesai diunduh dan dieksekusi (`lcpMs` melewati batas 2500 ms).
2. **Menampakkan perbedaan Blocking SSR vs Streaming SSR:** Blocking SSR mengirim HTML penuh sekaligus sehingga query lambat menahan TTFB maupun FCP seluruh halaman, sedangkan Streaming SSR melepaskan shell header/hero seketika dan menyisipkan bagian lambat paralel dengan unduhan JavaScript hydration.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
