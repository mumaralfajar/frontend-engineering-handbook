# Solusi Latihan 1 — Guard Serialisasi Props Server → Client

## Mengapa Pendekatan Ini Dipilih

Props yang dikirim dari Server Component ke Client Component harus melewati batas jaringan melalui protokol serialisasi RSC. Fungsi biasa, class instance, maupun `Symbol` tidak dapat diserialisasi dan akan memicu error build/runtime Next.js.
