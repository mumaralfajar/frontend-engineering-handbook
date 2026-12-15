<!-- File: README.md -->
# Solusi Latihan 1 · Pure Anti-Corruption Layer (DTO snake_case → Domain camelCase)

Menunjukkan validasi DTO backend memakai Zod 4 dan normalisasi payload error RFC 9457 (`ProblemDetails`).


Mengapa pola ini dipakai: memvalidasi DTO dan `ProblemDetails` di satu titik batas ACL mencegah perubahan nama field backend mematahkan komponen UI.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
