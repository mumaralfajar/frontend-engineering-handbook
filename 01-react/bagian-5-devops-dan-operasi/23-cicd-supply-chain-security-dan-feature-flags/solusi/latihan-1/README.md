# Solusi Latihan 1 — Rollout Bertahap Deterministik (Percentage Rollout)

## Mengapa Pendekatan Ini Dipilih

Menggunakan `Math.random()` untuk feature flag membuat satu tenant bisa melihat UI lama lalu UI baru secara acak setiap refresh. Fungsi hash FNV-1a pada `tenantSlug:flagKey` menjamin evaluasi deterministik yang stabil di semua tab browser maupun server tanpa perlu menyimpan status rollout per user di database.
