# Solusi Latihan 2 · Nested Layout `<Outlet />` & `<NavLink>` (`nested-console-routes.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Prop `end` pada rute indeks `'/'`:** Tanpa `end`, `<NavLink to="/">` akan selalu dianggap cocok saat pengguna membuka `/services`. Menambahkan `end` memastikan `aria-current="page"` hanya aktif pada rute beranda persis.
2. **Impor `react-router` vs `react-router/dom`:** Pada React Router v8, `NavLink`, `Outlet`, dan `createMemoryRouter` diimpor langsung dari `'react-router'`, sementara `RouterProvider` berada di `'react-router/dom'`.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
