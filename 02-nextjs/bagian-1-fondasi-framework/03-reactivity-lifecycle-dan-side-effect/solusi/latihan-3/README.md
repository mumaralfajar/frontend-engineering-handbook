# Solusi Latihan 3 — Isolasi Interaktivitas Browser di Daun `'use client'`

## Mengapa Pendekatan Ini Dipilih

State lokal murni seperti buka/tutup rincian cepat tidak perlu disimpan di URL maupun memicu round-trip server. Mengisolasinya di komponen daun `'use client'` menjaga interaktivitas tetap instan.
