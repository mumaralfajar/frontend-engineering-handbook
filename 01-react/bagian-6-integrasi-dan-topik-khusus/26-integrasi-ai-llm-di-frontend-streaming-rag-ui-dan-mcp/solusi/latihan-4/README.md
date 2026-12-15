# Solusi Latihan 4 — Migrasi Request-Response Blocking ke Progressive Stream

## Mengapa Pendekatan Ini Dipilih

Menunggu respons penuh LLM dengan spinner selama 15 detik membuat pengguna mengira aplikasi macet. Adapter `streamWithLegacyFallback` memungkinkan UI memproses token bertahap begitu endpoint streaming aktif sambil menjaga kompatibilitas endpoint JSON lama.
