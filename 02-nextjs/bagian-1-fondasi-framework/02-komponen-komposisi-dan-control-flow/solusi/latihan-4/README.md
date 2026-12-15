# Solusi Latihan 4 — Memecah Wrapper `'use client'` Monolitik

## Mengapa Pendekatan Ini Dipilih

Membungkus seluruh halaman di dalam komponen `'use client'` membuang seluruh keuntungan Server Components. Memetakan bagian statis ke Server shell dan bagian interaktif ke Client islands memperkecil JavaScript yang dikirim ke browser.
