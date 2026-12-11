# Solusi Latihan 3 · Integration Test DOM Semantik (Filter & Konfirmasi)

## Mengapa solusi ini dirancang demikian

Menguji komponen lewat class CSS (`.btn-danger` atau `.list-row:nth-child(2)`) membuat test rapuh setiap kali styling diubah meskipun perilaku bagi pengguna tetap benar. Memakai `@testing-library/dom` (`getByLabelText`, `getByRole`, `queryByRole`, `getAllByRole`) memverifikasi langsung label, peran semantik `dialog`, dan teks yang benar-benar dibaca pengguna serta screen reader.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
