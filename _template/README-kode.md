<!--
  TEMPLATE README FOLDER kode/ (dan solusi/latihan-N/)
  Salin ke kode/README.md lalu isi. Hapus komentar ini.
  Untuk solusi/latihan-N: ganti tautan materi menjadi ../../README.md, sebutkan latihan yang dijawab
  (Latihan N · judul), dan isi bagian "Kenapa solusinya begini". Untuk kode/, hapus bagian itu.
-->
# Kode · Modul NN · Judul Modul

Project contoh untuk [materi modul ini](../README.md).

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| pnpm | 10.x | `pnpm --version` |
| Browser Playwright (bila modul memakai E2E) | Chromium | `pnpm exec playwright --version` |
| Docker Desktop + service dari `infra/` (bila perlu, mulai Bagian III) | Docker Compose v2 | `docker compose version` |

## Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

## Menguji

```powershell
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
...
```

## Struktur

```text
kode/
├── ...
```

## Kenapa solusinya begini

<!-- Khusus solusi/latihan-N: jelaskan alasan desain solusi, bukan hanya apa yang dibuat. -->

## Versi dependency

| Package | Versi |
|---|---|
| ... | ... |
