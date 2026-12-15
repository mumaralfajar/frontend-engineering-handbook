# Solusi Latihan 3 — Reorder Slot Aksesibel via Keyboard

## Mengapa Pendekatan Ini Dipilih

Drag-and-drop berbasis pointer saja tidak dapat dioperasikan oleh pengguna keyboard atau screen reader. Menyediakan fungsi `moveItemByDirection` yang dipicu oleh tombol panah beserta pengumuman `aria-live="polite"` memenuhi kriteria aksesibilitas WCAG 2.2 AA.
