<!-- File: README.md -->
# Solusi Latihan 4 · Custom Element Web Components Bridge

Latihan ini mendaftarkan elemen HTML kustom (`HTMLElement`) yang memancarkan `CustomEvent` sehingga widget React/modern dapat disematkan ke halaman aplikasi legacy lintas framework.

## Kenapa solusi ini dibuat seperti ini

1. **Kontrak standar DOM:** Memakai atribut HTML dan `CustomEvent` membuat host legacy tidak perlu mengenal React maupun library state internal widget.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
