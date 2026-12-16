# Solusi Latihan 1 · Serialisasi JSON-LD Anti-XSS

`serializeSafeJsonLd` meng-escape `<` dan `>` ke Unicode escape `\u003c` dan `\u003e` agar payload JSON-LD tidak bisa menyuntikkan tag `<script>` baru.

```powershell
pnpm test
```
