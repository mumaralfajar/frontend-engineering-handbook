# Solusi Latihan 3 · Detektor Kebocoran Build-Time

`assertNoSensitivePublicVars` menolak setiap variabel environment berawalan `NEXT_PUBLIC_` yang namanya mengandung kata sensitif (`SECRET`, `TOKEN`, `KEY`, `PASSWORD`, `PRIVATE`) sebelum bundel klien dibangun.

```powershell
pnpm test
```
