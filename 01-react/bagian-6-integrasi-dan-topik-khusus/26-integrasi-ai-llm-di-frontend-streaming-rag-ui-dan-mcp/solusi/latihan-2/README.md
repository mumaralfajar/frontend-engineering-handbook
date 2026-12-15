# Solusi Latihan 2 — Validator Preview Tool Call dengan Zod 4

## Mengapa Pendekatan Ini Dipilih

Output JSON dari LLM bersifat tidak tepercaya dan dapat mengalami halusinasi atau prompt injection. Validasi Zod 4 serta kewajiban `requiresUserConfirmation: true` memastikan UI hanya menampilkan tombol konfirmasi eksplisit untuk aksi yang diizinkan.
