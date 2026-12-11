# Setup lingkungan kerja di Windows 11

Panduan ini menyiapkan semua tool yang dipakai materi untuk [00-fondasi](00-fondasi/README.md) dan ketiga track: React (Vite), Next.js, dan Angular. Untuk Fondasi serta Bagian I–II setiap track, Anda **hanya** membutuhkan Git, Node.js 26 LTS, pnpm, dan VS Code. Browser Playwright dan Docker Desktop (`infra/`) baru dibutuhkan mulai Bagian III.

Di akhir panduan ada skrip [`scripts/cek-lingkungan.ps1`](scripts/cek-lingkungan.ps1) yang memeriksa semua kebutuhan tersebut tanpa mengubah konfigurasi mesin Anda.

> [!NOTE]
> Versi di panduan ini dicek pada Desember 2026. Nomor patch bergerak cepat, jadi anggap angka patch sebagai contoh. Yang penting adalah major version: Node.js 26 LTS dan pnpm 10+. Perhatikan juga bahwa project Angular 22 mengunci TypeScript `6.0.x` di `package.json` lokalnya sesuai peer dependency resmi `@angular/compiler-cli`.

---

## Daftar isi

1. [Ringkasan kebutuhan](#1-ringkasan-kebutuhan)
2. [Persiapan terminal dan winget](#2-persiapan-terminal-dan-winget)
3. [Git, VS Code, dan line ending](#3-git-vs-code-dan-line-ending)
4. [Node.js 26 LTS dan pnpm 10+](#4-nodejs-26-lts-dan-pnpm-10)
5. [Playwright dan Docker Desktop (opsional / Bagian III+)](#5-playwright-dan-docker-desktop-opsional--bagian-iii)
6. [Extension VS Code dan IDE opsional](#6-extension-vs-code-dan-ide-opsional)
7. [Verifikasi akhir dengan cek-lingkungan.ps1](#7-verifikasi-akhir-dengan-cek-lingkunganps1)
8. [Troubleshooting di Windows](#8-troubleshooting-di-windows)
9. [Referensi resmi](#9-referensi-resmi)

---

## 1. Ringkasan kebutuhan

Kolom **Dibutuhkan sejak** memakai nomor fase pada [SILABUS.md](SILABUS.md).

### 1.1 Wajib sejak awal (Fase 1–3)

| Tool | Versi yang dipakai materi | Dibutuhkan sejak | Track |
|---|---|---|---|
| Git | 2.40+ (pakai rilis stabil terbaru) | Fase 1 (`F05`) | Semua |
| Node.js | 26.x LTS | Fase 1 (`F06`) | Semua |
| pnpm | 10.x atau lebih baru | Fase 1 (`F12`) | Semua |
| VS Code | Versi stabil terbaru | Fase 1 | Semua |

### 1.2 Dibutuhkan di fase lanjutan (boleh ditunda)

| Tool | Dibutuhkan sejak | Track | Dipakai untuk |
|---|---|---|---|
| Playwright Chromium (`pnpm dlx playwright install chromium`) | Bagian III (Modul 16) | Semua | End-to-end testing & visual regression |
| Docker Desktop (backend WSL 2) + Compose v2 | Bagian III (Modul 13) & V | Semua | Keycloak OIDC, PostgreSQL/Redis untuk Next.js, OpenTelemetry/Grafana di `infra/`, container build |
| Angular CLI (`ng`, opsional global atau via `pnpm dlx`) | Bagian I (`03-angular`) | Angular | Scaffolding & build tooling Angular 22 |
| GitHub CLI (`gh`, opsional) | Fase 1 / Opsional | Semua | Pull request dan manajemen repo dari terminal |

---

## 2. Persiapan terminal dan winget

1. Pastikan **PowerShell 7** (`pwsh`) tersedia sebagai shell utama Anda (Windows PowerShell 5.1 bawaan Windows tetap kompatibel dengan `cek-lingkungan.ps1`):

   ```powershell
   winget install -e --id Microsoft.PowerShell
   ```

2. Bila meng-clone repository di Windows, letakkan di path yang pendek dan tidak mengandung spasi (mis. `C:\Users\<user>\projects\frontend-engineering-handbook`) agar cache `node_modules`/.pnpm tidak terhambat batas path lama atau symlink lambat.

> [!WARNING]
> **Jebakan:** setiap kali Anda memasang tool baru atau mengubah PATH, **tutup terminal dan buka terminal baru** (serta restart VS Code bila memakai integrated terminal) agar environment variable terbaca ulang.

---

## 3. Git, VS Code, dan line ending

```powershell
winget install -e --id Git.Git
winget install -e --id Microsoft.VisualStudioCode
```

Atur identitas Git dan biarkan Git mengikuti aturan `.gitattributes` di repository (LF untuk source TypeScript/Markdown/CSS/JSON, CRLF untuk `.ps1`):

```powershell
git config --global user.name "Nama Anda"
git config --global user.email "email@example.com"
git config --global core.autocrlf false
git config --global init.defaultBranch main
```

---

## 4. Node.js 26 LTS dan pnpm 10+

Untuk memudahkan perpindahan versi Node.js di masa depan, Anda bisa memasang **nvm-windows** atau **fnm** lewat winget, atau memasang langsung Node.js LTS:

```powershell
# Opsi A: menggunakan nvm-windows (dianjurkan)
winget install -e --id CoreyButler.NVMforWindows
# Tutup terminal lalu buka terminal baru (Run as Administrator bila perlu untuk symlink):
nvm install 26
nvm use 26

# Pasang pnpm 10+
winget install -e --id pnpm.pnpm
```

Verifikasi di terminal baru:

```powershell
node --version   # v26.x.x
pnpm --version   # 10.x.x atau 11.x
```

> [!TIP]
> **Perbedaan versi TypeScript di repository ini:** setiap folder `kode/` dan `solusi/` memiliki `package.json` sendiri sehingga Anda tidak perlu memasang TypeScript secara global. Project di `00-fondasi`, `01-react`, dan `02-nextjs` memakai TypeScript `7.0.x`, sedangkan project `03-angular` memakai TypeScript `6.0.x` sesuai peer dependency resmi Angular 22.

---

## 5. Playwright dan Docker Desktop (opsional / Bagian III+)

Anda dapat melewati bagian ini sampai memasuki Modul 13 (Authentication/Keycloak) dan Modul 16 (End-to-End Testing):

```powershell
# Docker Desktop (opsional untuk infra/ dan container module)
winget install -e --id Docker.DockerDesktop

# Browser Chromium untuk Playwright (cukup dijalankan sekali saat menyentuh Modul 16)
pnpm dlx playwright@latest install chromium
```

Untuk menyalakan service pendukung tanpa bentrok dengan `backend-engineering-handbook`, baca [infra/README.md](infra/README.md).

---

## 6. Extension VS Code dan IDE opsional

Extension VS Code yang dianjurkan:

- **Biome** (`biomejs.biome`) atau **ESLint** (`dbaeumer.vscode-eslint`) + **Prettier** (`esbenp.prettier-vscode`)
- **Tailwind CSS IntelliSense** (`bradlc.vscode-tailwindcss`)
- **Angular Language Service** (`Angular.ng-template`) — khusus track Angular
- **Playwright Test for VSCode** (`ms-playwright.playwright`)
- **Markdown Preview Mermaid Support** (`bierner.markdown-mermaid`) — agar diagram di handbook ter-render di preview VS Code

IDE opsional selain VS Code: **JetBrains WebStorm** (gratis untuk penggunaan non-komersial; berbayar untuk penggunaan komersial).

---

## 7. Verifikasi akhir dengan cek-lingkungan.ps1

Dari root repository, jalankan:

```powershell
# PowerShell 7
pwsh -NoProfile -File .\scripts\cek-lingkungan.ps1

# Atau hanya untuk syarat wajib awal (lewati tool opsional seperti Docker)
pwsh -NoProfile -File .\scripts\cek-lingkungan.ps1 -TanpaOpsional
```

Di Windows PowerShell 5.1 bawaan Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\cek-lingkungan.ps1
```

Skrip mengembalikan exit code `0` apabila semua pemeriksaan wajib (`git`, `node` >= 26, `pnpm` >= 10) lulus.

---

## 8. Troubleshooting di Windows

- **ExecutionPolicy menolak skrip `.ps1`:** jalankan dengan `-NoProfile -ExecutionPolicy Bypass -File ...` atau atur sekali per user lewat `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **Port bentrok / WinNAT reserved port range di Windows:** beberapa rentang port TCP (misalnya sekitar `5341–5440` di mesin dengan Hyper-V/WSL2) bisa masuk `ExcludedPortRange`. Karena itu `infra/` memakai port default tergeser (`55433`, `16379`, `18180`) dan Anda tetap dapat mengecek port terpesan lewat `netsh interface ipv4 show excludedportrange protocol=tcp`.
- **Error symlink atau `EPERM` saat `pnpm install`:** pastikan path folder tidak terlalu panjang dan tutup dev server / VS Code watcher yang masih mengunci folder `node_modules` sebelum menjalankan instalasi ulang.
- **`ng` tidak ditemukan secara global:** setiap project Angular memanggil CLI lokalnya lewat `pnpm ng ...` (`pnpm build`, `pnpm test`), jadi pemasangan global `@angular/cli` bersifat opsional.

---

## 9. Referensi resmi

- [Node.js Releases & Documentation](https://nodejs.org/en/about/previous-releases)
- [pnpm Installation](https://pnpm.io/installation)
- [Playwright Browsers Installation](https://playwright.dev/docs/browsers)
- [Docker Desktop on Windows](https://docs.docker.com/desktop/setup/install/windows-install/)
- [Visual Studio Code Documentation](https://code.visualstudio.com/docs)
