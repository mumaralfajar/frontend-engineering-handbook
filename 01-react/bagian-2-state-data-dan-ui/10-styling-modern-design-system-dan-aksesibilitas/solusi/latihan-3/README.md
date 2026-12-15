<!-- File: README.md -->
# Solusi Latihan 3 · Roving Tabindex untuk Toolbar Slot Keyboard-Friendly

Menunjukkan navigasi `ArrowRight`, `ArrowLeft`, `Home`, dan `End` pada `role="radiogroup"` agar hanya satu tombol aktif yang memiliki `tabIndex={0}`.


Mengapa pola ini dipakai: roving tabindex menghemat puluhan kali tekan `Tab` bagi pengguna keyboard sambil tetap memenuhi pola W3C APG `radiogroup`.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
