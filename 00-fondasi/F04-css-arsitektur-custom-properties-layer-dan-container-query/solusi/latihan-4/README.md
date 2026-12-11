# Solusi Latihan 4 · Komponen Adaptif `@container`, `:has()`, & Animasi Aman 60fps

Solusi untuk **Latihan 4 · [Tantangan]** pada [materi modul F04](../../README.md).

## Kenapa solusinya begini

Komponen yang bergantung pada `@media (min-width: ...)` akan gagal menyesuaikan diri saat ditaruh di kolom sempit meskipun layar desktop sedang lebar. Membungkus host dengan `container-type: inline-size` + `@container` membuat kartu beradaptasi terhadap lebar wadahnya sendiri, `:has(input:invalid)` menangani highlight error induk tanpa kode JavaScript, sementara transisi hanya dibatasi pada `transform` + `opacity` (compositor-safe) dan dimatikan oleh `@media (prefers-reduced-motion: reduce)` bagi pengguna yang sensitif terhadap gerak.

## Menguji

```powershell
npm test
```
