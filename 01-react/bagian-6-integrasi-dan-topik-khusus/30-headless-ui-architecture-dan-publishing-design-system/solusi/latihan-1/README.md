# Solusi Latihan 1 — `useControllableState` (Controlled vs Uncontrolled)

## Mengapa Pendekatan Ini Dipilih

Komponen design system harus fleksibel: pemanggil sederhana cukup memakai `defaultOpen`, sedangkan alur kompleks membutuhkan kontrol penuh lewat `open` dan `onOpenChange`. Hook `useToggleState` menyatukan kedua mode tersebut tanpa warning React tentang pergantian controlled/uncontrolled.
