<!-- File: README.md -->
# Kode Modul 13 · Autentikasi & Manajemen Sesi Browser

Proyek pendamping AntreRapi Console untuk Modul 13 (Vite 8 + React 19.3 + Web Crypto PKCE + Single-Flight Refresh + MSW 3 + Vitest 5).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Versi dependency

| Paket | Versi terpasang | Peran |
|---|---|---|
| `@tanstack/react-query` | `5.108.7` | Cache sesi & pembersihan saat logout (`BR-01`) |
| `react` / `react-dom` | `19.3.1` | Runtime UI |
| `msw` | `3.0.11` | Mock auth & endpoint `401` deterministik |
| `typescript` / `vite` / `vitest` | `7.0.2` / `8.4.2` / `5.1.2` | Tooling, bundler, dan test runner |

## Menjalankan lokal

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm run typecheck
pnpm test
pnpm run build
```

Atau jalankan seluruh pemeriksaan modul sekaligus:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

> **Catatan:** Endpoint `https://auth.antrerapi.test` dan `https://api.antrerapi.test` diintersep oleh `msw/node` saat `pnpm test`. Untuk eksperimen login OIDC PKCE nyata secara opsional, nyalakan Keycloak lokal di `infra/` (`docker compose --profile auth up -d --wait`) dan impor [`antrerapi-realm.json`](../../../../infra/keycloak/realms/antrerapi-realm.json).

## Hasil yang diharapkan

- `pnpm run typecheck` dan `pnpm run build` selesai dengan exit code 0.
- `pnpm test` lulus 5/5 test pada `test/auth-session.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 13 React).`.
