<!-- File: README.md -->
# Solusi Latihan 2 · Validasi Public API (`index.ts`)

Latihan ini menolak deep import lintas slice seperti `entities/booking/model/booking` dan mewajibkan akses melalui barrel `entities/booking`.

## Kenapa solusi ini dibuat seperti ini

1. **Enkapsulasi internal slice:** Struktur folder `model/`, `ui/`, atau `api/` di dalam satu slice bisa di-refactor bebas selama kontrak `index.ts` tetap stabil.
2. **Audit statis ringan:** Pengecekan segmen path import mencegah kebocoran detail implementasi.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
