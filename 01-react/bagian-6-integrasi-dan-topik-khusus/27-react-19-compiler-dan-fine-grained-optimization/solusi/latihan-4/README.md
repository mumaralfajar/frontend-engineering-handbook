# Solusi Latihan 4 — Audit Boilerplate `useMemo` & `useCallback` Legacy

## Mengapa Pendekatan Ini Dipilih

Pada codebase React pra-Compiler, ratusan `useMemo` dan `useCallback` sering ditulis secara defensif meski dependensinya sering berubah atau tidak memengaruhi performa. Menginventarisasi pemakaian tersebut membantu tim melakukan adopsi React Compiler secara bertahap per direktori.
