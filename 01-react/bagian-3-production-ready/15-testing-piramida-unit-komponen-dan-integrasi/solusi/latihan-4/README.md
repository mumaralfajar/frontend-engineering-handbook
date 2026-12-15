<!-- File: README.md -->
# Solusi Latihan 4 · Audit Aksesibilitas Otomatis dengan `axe-core`

Menjalankan `axe.run(container)` pada komponen React di Vitest (`jsdom`) untuk memastikan form bebas pelanggaran WCAG 2.2 AA.

Mengapa pola ini dipakai: pengecekan `axe-core` sejak unit/component test menangkap input tanpa `<label>` atau tombol tanpa accessible name jauh lebih cepat sebelum tahap E2E.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
