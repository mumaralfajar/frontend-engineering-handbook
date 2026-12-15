# Solusi Latihan 4 · Migrasi Legacy Class Component & `ReactDOM.render` (`modern-booking-banner.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Mengganti Class Component dengan Function Component murni:** Menghilangkan `class ... extends Component` dan `this.props` sehingga lebih ringkas, aman terhadap mutasi instance, serta siap menerima fitur concurrent React 19.
2. **Migrasi ke `createRoot` + `<StrictMode>`:** `ReactDOM.render` resmi dihapus di React 19; membungkus aplikasi dengan `createRoot(container).render(<StrictMode>...</StrictMode>)` mengaktifkan concurrent scheduling dan memvalidasi kemurnian komponen secara otomatis saat development.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
