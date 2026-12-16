# Troubleshooting Windows

> **Status:** Selesai · Panduan mengatasi kendala umum pengembangan frontend modern di Windows 11 + PowerShell 7 (`pwsh`).

---

## 1. Execution Policy saat Menjalankan `uji.ps1` atau pnpm

Jika PowerShell menolak menjalankan skrip lokal:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
# Atau jalankan eksplisit per perintah tanpa mengubah policy global:
pwsh -NoProfile -File ./uji.ps1
```

---

## 2. Error UTF-8 BOM pada JSON, TypeScript, atau `uji.ps1`

Editor atau cmdlet Windows PowerShell (`Out-File` / `Set-Content` versi lama) sering menyisipkan 3 byte UTF-8 BOM (`0xEF 0xBB 0xBF`) yang memicu error parser atau ditolak oleh `uji.ps1`. Gunakan fungsi pembersih BOM berikut:

```powershell
Get-ChildItem -Path . -Recurse -File |
  Where-Object { $_.FullName -notmatch '\\(node_modules|dist|\.next|\.angular)\\' } |
  ForEach-Object {
    $b = [IO.File]::ReadAllBytes($_.FullName)
    if ($b.Length -ge 3 -and $b[0] -eq 0xEF -and $b[1] -eq 0xBB -and $b[2] -eq 0xBF) {
      [IO.File]::WriteAllBytes($_.FullName, $b[3..($b.Length - 1)])
      Write-Host "BOM dibersihkan: $($_.FullName)"
    }
  }
```

---

## 3. Path Panjang (`Filename too long`) di Git & `node_modules`

Aktifkan dukungan path panjang pada Git dan gunakan hardlink/store terpusat milik pnpm:

```powershell
git config --global core.longpaths true
```

---

## 4. Perbedaan Line Ending CRLF vs LF (Docker, Shell Script & CI Linux)

File `.sh`, `Dockerfile`, dan skrip `check` yang berjalan di runner Linux/Docker sebaiknya tetap memakai LF. Pastikan Git tidak merusak eksekusi dengan mengandalkan `.gitattributes` repo atau memeriksa status `git diff` sebelum commit.

---

## 5. Port `3000` / `4200` / `5173` Sudah Terpakai

Cari PID proses yang memegang port dan hentikan secara bersih:

```powershell
Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | Select-Object OwningProcess
Stop-Process -Id <PID> -Force
```

---

## 6. Reset Cache Build (`.next`, `.angular`, `.vite`, `node_modules`)

```powershell
Remove-Item -Recurse -Force .next, .angular, dist, node_modules -ErrorAction SilentlyContinue
pnpm store prune
pnpm install --frozen-lockfile
```

---

## 7. Browser Playwright Tidak Ditemukan

```powershell
pnpm exec playwright install chromium
```

---

← [Lampiran](README.md) · [Silabus](../SILABUS.md)
