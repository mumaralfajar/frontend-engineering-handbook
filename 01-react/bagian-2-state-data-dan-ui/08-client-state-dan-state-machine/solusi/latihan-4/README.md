<!-- File: README.md -->
# Solusi Latihan 4 · Zustand 5 `persist` & Reset Konteks Tenant (`BR-01`)

Menunjukkan penyimpanan preferensi ke `localStorage` memakai middleware `persist` sekaligus membersihkan filter staf saat perpindahan tenant.


Mengapa pola ini dipakai: `partialize` mencegah state sementara tersimpan ke `localStorage`, sedangkan `switchTenant` mencegah filter staf tenant lama bocor ke cabang baru (`BR-01`).
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
