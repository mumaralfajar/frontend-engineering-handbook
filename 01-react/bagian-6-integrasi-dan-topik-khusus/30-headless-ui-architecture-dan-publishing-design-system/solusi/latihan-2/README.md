# Solusi Latihan 2 — Primitif Polimorfik `Slot` (`asChild`)

## Mengapa Pendekatan Ini Dipilih

Prop `as="a"` polimorfik di TypeScript sering menimbulkan union tipe prop yang kompleks atau error inferensi saat dikomposisikan. Pola `Slot` (`asChild`) menggabungkan `className` dan event/ARIA props langsung ke elemen anak tanpa menambah elemen DOM pembungkus.
