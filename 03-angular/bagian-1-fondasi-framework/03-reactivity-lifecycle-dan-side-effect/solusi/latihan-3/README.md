# Solusi Latihan 3 · Pembacaan Non-Reaktif dengan `untracked()`

`buildAuditSnapshot` membaca `operatorSignal` menggunakan `untracked()` agar perubahan operator tidak memicu komputasi ulang yang tidak perlu.

```powershell
pnpm test
```
