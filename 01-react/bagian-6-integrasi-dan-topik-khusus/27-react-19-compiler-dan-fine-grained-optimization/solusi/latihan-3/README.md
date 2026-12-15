# Solusi Latihan 3 — Isolasi Akses `ref.current` ke Effect / Event Handler

## Mengapa Pendekatan Ini Dipilih

Membaca atau menulis `ref.current` langsung di badan komponen saat render membuat hasil render bergantung pada state eksternal yang tidak dilacak React Compiler. Memindahkannya ke `useEffect` atau event handler menjaga kemurnian render.
