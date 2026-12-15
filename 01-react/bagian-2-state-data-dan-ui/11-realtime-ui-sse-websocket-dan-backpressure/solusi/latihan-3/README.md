<!-- File: README.md -->
# Solusi Latihan 3 · Hook SSE Peka Page Visibility API

Menutup koneksi SSE saat `document.visibilityState === 'hidden'` dan menyambungkan ulang saat tab kembali `visible`.


Mengapa pola ini dipakai: menjeda koneksi latar belakang menghemat kuota baterai pengguna mobile dan batas koneksi browser.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
