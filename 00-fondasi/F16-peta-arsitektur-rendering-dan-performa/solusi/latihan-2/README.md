# Solusi Latihan 2 · Matriks Strategi Rendering Lintas Track (`architecture-matrix.ts`)

## Mengapa pendekatannya seperti ini?

1. **Keputusan berbasis kebutuhan produk, bukan fanatisme framework:** Aplikasi kasir internal terautentikasi (`requiresSeo: false`) lebih sederhana dijalankan sebagai **CSR**, sedangkan halaman produk publik yang mencampur deskripsi statis dan harga/stok langsung (`mixesFastShellAndSlowData: true`) memetik manfaat terbesar dari **PPR** atau **Streaming SSR**.
2. **Peta konseptual tunggal untuk 3 track:** Tabel `GUIDE_MAP` memperlihatkan bahwa strategi seperti Streaming SSR atau PPR terwujud dengan primitif berbeda di React 19 + Vite 8, Next.js 16 App Router, dan Angular 22 (`@defer`), namun sasaran perbaikannya sama-sama menurunkan TTFB serta INP.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
