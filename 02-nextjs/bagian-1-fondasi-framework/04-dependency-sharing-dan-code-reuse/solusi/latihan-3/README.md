# Solusi Latihan 3 — Context Provider Tanpa Memblokir SSR

## Mengapa Pendekatan Ini Dipilih

Menempatkan `CurrencyProvider` (`'use client'`) di `layout.tsx` sambil meneruskan `{children}` memungkinkan komponen anak tetap di-render di server sementara komponen daun client dapat membaca `useContext`.
