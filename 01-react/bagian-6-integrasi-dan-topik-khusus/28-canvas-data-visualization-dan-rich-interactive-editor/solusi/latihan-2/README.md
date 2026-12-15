# Solusi Latihan 2 — Engine Snap-to-Grid 15 Menit

## Mengapa Pendekatan Ini Dipilih

Selama drag slot jadwal, event `pointermove` menembak hingga 60–120 kali per detik. Mengonversi delta piksel langsung via `Math.round` ke kelipatan 15 menit memungkinkan posisi visual di-preview via `transform: translateY(...)` tanpa memanggil `setState` di setiap piksel.
