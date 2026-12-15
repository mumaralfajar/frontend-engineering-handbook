# Solusi Latihan 1 · Sanitasi HTML & Allowlist URL XSS (`xss-guard.ts`)

## Mengapa pendekatannya seperti ini?

1. **Penolakan karakter kontrol ASCII di awal (`[\u0000-\u001F\u007F]`):** Penyerang kerap menyelipkan tab (`\t`), newline (`\n`), atau null byte ke tengah skema `jav&#x09;ascript:` sehingga pemeriksaan string naif `startsWith('javascript:')` lolos. Membersihkan karakter kontrol sebelum parsing `URL` menutup celah pengelabuan parser browser.
2. **Allowlist eksplisit dibanding blocklist:** Alih-alih mendaftar satu per satu skema berbahaya (`javascript:`, `vbscript:`, `data:`, `blob:`, `file:`), fungsi `sanitizeLinkHref` hanya mengizinkan `https:`, `http:`, dan path relatif `/` yang tidak dimulai `//` maupun `/\`. Browser modern dapat memperlakukan `/\` sebagai URL protocol-relative jika dinormalisasi.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
