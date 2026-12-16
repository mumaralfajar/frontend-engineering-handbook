# Cheat Sheet CLI

> **Status:** Selesai · Referensi perintah harian untuk Node.js 26 LTS, pnpm 10, Git/GitHub CLI, React 19 + Vite 8, Next.js 16, Angular 22, Docker, dan skrip verifikasi handbook.

---

## 1. Runtime, Package Manager & Git

```powershell
# Verifikasi versi toolchain minimum handbook
node -v          # >= 26.x
pnpm -v          # >= 10.x
git --version
gh --version

# Instalasi & pembaruan lockfile
pnpm install --frozen-lockfile   # Mode ketat CI
pnpm install                     # Regenerasi pnpm-lock.yaml setelah edit package.json

# Git & GitHub CLI
git status -s
git add -A && git commit -m "feat(scope): ringkasan perubahan"
git push origin main
gh run list --limit 5
gh run watch <run-id> --exit-status
```

---

## 2. Track React 19 + Vite 8

```powershell
pnpm dev                 # Jalankan Vite 8 dev server (HMR)
pnpm run typecheck       # tsc --noEmit (TypeScript 7)
pnpm run build           # Production bundle Vite 8 (Rolldown/Oxc)
pnpm test                # Vitest 5 + Testing Library + MSW 3
pnpm run test:e2e        # Playwright E2E
```

---

## 3. Track Next.js 16 (App Router)

```powershell
pnpm dev                 # Next.js 16 dev server (Turbopack)
pnpm run typecheck       # tsc --noEmit
pnpm run build           # Production build (.next + standalone)
pnpm start               # Jalankan server produksi (target Playwright E2E)
pnpm test                # Vitest 5 unit test
pnpm run test:e2e        # Playwright E2E terhadap next start
```

---

## 4. Track Angular 22 (Signals / Zoneless)

```powershell
pnpm start                           # ng serve dev server
pnpm run build                       # ng build (@angular/build:application + budgets)
pnpm run typecheck                   # tsc --noEmit (TypeScript 6 strictTemplates)
pnpm test                            # ng test --no-watch --no-progress (Vitest 5)
pnpm run lint:boundaries             # Validasi batas modul Nx (Capstone FinCore)

# Schematic migrasi resmi Angular CLI (Modul 29)
ng generate @angular/core:standalone
ng generate @angular/core:control-flow
ng generate @angular/core:inject
ng generate @angular/core:signal-input-migration
```

---

## 5. Docker Non-Root & Verifikasi Handbook

```powershell
# Build & inspeksi container non-root
docker build -t app-frontend:local .
docker run --rm -p 8080:8080 app-frontend:local

# Verifikasi integritas seluruh handbook (dari root repo)
node scripts/generate-kerangka.mjs --check
node .github/scripts/verify-markdown.mjs

# Uji satu modul atau capstone secara menyeluruh (dari folder kode/)
pwsh -NoProfile -File ./uji.ps1
```

---

← [Lampiran](README.md) · [Silabus](../SILABUS.md)
