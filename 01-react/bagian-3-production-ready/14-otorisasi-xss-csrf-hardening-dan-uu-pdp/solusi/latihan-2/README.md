<!-- File: README.md -->
# Solusi Latihan 2 · Komponen `SafeRichNote` dengan DOMPurify

Membersihkan markup HTML catatan pelanggan dengan daftar tag aman terbatas sebelum merender di DOM.

Mengapa pola ini dipakai: menyisipkan HTML mentah lewat `dangerouslySetInnerHTML` langsung membuka celah Stored/Reflected XSS lewat atribut `onerror` atau tag `<script>`.

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
