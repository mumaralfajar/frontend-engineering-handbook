# Solusi Latihan 1 · Pemindai Kebocoran Secret di Bundel Klien

`hasSecretLeak` memindai teks chunk hasil build untuk mendeteksi pola kredensial sensitif seperti `sk_live_...`, `DATABASE_URL=`, atau kunci privat PEM sebelum artifact di-deploy.

```powershell
pnpm test
```
