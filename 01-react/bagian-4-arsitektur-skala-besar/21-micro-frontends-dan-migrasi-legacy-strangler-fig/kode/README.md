<!-- File: README.md -->
# Kode Modul 21 · Micro-Frontends & Migrasi Legacy (Strangler Fig)

Proyek pendamping AntreRapi Console untuk Modul 21 (Vite 8 + React 19.3 + Kontrak MF 2.0 Shared Singleton + Remote Fallback `react-error-boundary` + Web Components Bridge + Strangler Fig Router + Vitest 5).

## Prasyarat

- Node.js `>= 26`
- pnpm `>= 10`

## Versi dependency

| Paket | Versi terpasang | Peran |
|---|---|---|
| `react` / `react-dom` | `19.3.1` | Host runtime singleton |
| `react-error-boundary` | `6.1.7` | Isolasi error bila remote MFE gagal dimuat |
| `@testing-library/react` / `user-event` | `16.3.3` / `14.6.15` | Pengujian host-remote fallback |
| `jsdom` | `31.3.0` | DOM & `customElements` test environment |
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

## Hasil yang diharapkan

- `pnpm run typecheck` dan `pnpm run build` selesai dengan exit code 0.
- `pnpm test` lulus 4/4 test pada `test/mfe-strangler.test.tsx`.
- `pwsh -NoProfile -File .\uji.ps1` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 21 React).`.
