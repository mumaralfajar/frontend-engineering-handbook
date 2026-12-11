# Kode · Modul F05 · Terminal, Git & GitHub workflow

Project contoh untuk [materi modul ini](../README.md) guna memvalidasi Conventional Commits, mengaudit kebersihan `.gitattributes` (LF vs CRLF `.ps1` di Windows) serta `.gitignore`, mendeteksi conflict marker, dan menjalankan simulasi merge conflict Git secara aman pada direktori sementara.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| Git | 2.x | `git --version` |
| PowerShell | 7.x (`pwsh`) atau 5.1 | `$PSVersionTable.PSVersion` |

## Menjalankan

```powershell
npm start
```

Perintah di atas membuat repository sementara di direktori temporary sistem, memicu merge conflict antarcabang, mencetak isi penanda konflik ke terminal, lalu menghapus direktori sementara tersebut otomatis.

## Menguji

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F05).
```

## Struktur

```text
kode/
├── src/
│   ├── conventional-commit.mjs  # parser header & footer BREAKING CHANGE Conventional Commits
│   ├── git-hygiene.mjs          # auditor .gitattributes, .gitignore, marker konflik, normalisasi path
│   └── git-sandbox.mjs          # simulasi git init/branch/merge conflict terisolasi di os.tmpdir()
├── test/
│   └── git-workflow.test.mjs    # suite unit + integrasi Git berbasis node:test
└── uji.ps1                      # skrip verifikasi otomatis Modul F05
```

## Versi dependency

Tidak ada package pihak ketiga. Hanya modul bawaan Node.js 26 dan CLI Git sistem.
