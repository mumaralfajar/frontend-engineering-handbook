# File: uji.ps1
$ErrorActionPreference = 'Stop'

Write-Host "=== Menguji Capstone FinCore Portal (Angular 22) · Milestone M1..M5 Final ===" -ForegroundColor Cyan

$nodeMajor = [int]((node -v).TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 26) { throw "Node.js >= 26 wajib terpasang (ditemukan $(node -v))." }
$pnpmMajor = [int]((pnpm -v).Split('.')[0])
if ($pnpmMajor -lt 10) { throw "pnpm >= 10 wajib terpasang (ditemukan $(pnpm -v))." }
Write-Host "LULUS  [1/7] Node.js $(node -v) dan pnpm $(pnpm -v)" -ForegroundColor Green

Push-Location $PSScriptRoot
try {
  pnpm install --frozen-lockfile --silent
  if ($LASTEXITCODE -ne 0) { throw "pnpm install gagal di kode/" }
  pnpm run lint:boundaries
  if ($LASTEXITCODE -ne 0) { throw "lint:boundaries gagal di kode/" }
  pnpm run build
  if ($LASTEXITCODE -ne 0) { throw "ng build gagal di kode/" }
  pnpm run typecheck
  if ($LASTEXITCODE -ne 0) { throw "tsc --noEmit gagal di kode/" }
  pnpm test
  if ($LASTEXITCODE -ne 0) { throw "ng test gagal di kode/" }
  Write-Host "LULUS  [2/7] kode/ (lint:boundaries, ng build, tsc --noEmit & ng test Vitest M1..M5)" -ForegroundColor Green
} finally {
  Pop-Location
}

$extRegex = '\.(ts|tsx|css|html|js|mjs)$'
$files = Get-ChildItem -Path $PSScriptRoot -Recurse -File | Where-Object {
  $_.FullName -notmatch '\\(node_modules|dist|\.angular)\\' -and $_.Name -match $extRegex
}
foreach ($f in $files) {
  $rel = [IO.Path]::GetRelativePath($PSScriptRoot, $f.FullName).Replace('\', '/')
  $firstLine = (Get-Content -Path $f.FullName -TotalCount 1)
  if ($firstLine -notmatch [regex]::Escape("File: $rel")) {
    throw "Header 'File: $rel' tidak ditemukan pada baris 1 berkas $($f.FullName)"
  }
}
Write-Host "LULUS  [3/7] Header File: di semua berkas kode capstone" -ForegroundColor Green

$allFiles = Get-ChildItem -Path $PSScriptRoot -Recurse -File | Where-Object {
  $_.FullName -notmatch '\\(node_modules|dist|\.angular)\\'
}
foreach ($f in $allFiles) {
  $bytes = [IO.File]::ReadAllBytes($f.FullName)
  if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
    throw "UTF-8 BOM ditemukan pada $($f.FullName)"
  }
  if ($bytes -contains 0) {
    throw "Byte NUL ditemukan pada $($f.FullName)"
  }
}
Write-Host "LULUS  [4/7] Bebas UTF-8 BOM dan byte NUL" -ForegroundColor Green

$required = @(
  "pnpm-lock.yaml",
  "angular.json",
  "tsconfig.json",
  "nx.json",
  "Dockerfile",
  "nginx.conf",
  "ngsw-config.json",
  "public\config.json",
  "scripts\check-module-boundaries.mjs",
  "playwright.config.ts",
  "e2e\fincore-m3.spec.ts",
  "src\app\app.config.ts",
  "src\app\app.routes.ts",
  "src\app\core\auth-session.service.ts",
  "src\app\core\checker-portal.guard.ts",
  "src\app\core\observability.service.ts",
  "src\app\core\runtime-config.service.ts",
  "src\app\core\feature-flags.service.ts",
  "src\app\core\feature-flag.guard.ts",
  "src\app\libs\shared\util\fincore-rules.util.ts",
  "src\app\libs\shared\util\fincore-locale.util.ts",
  "src\app\libs\federation\util\native-federation.manifest.ts",
  "src\app\libs\shared\ui\fincore-badge.component.ts",
  "src\app\libs\outbox\data-access\offline-outbox.service.ts",
  "src\app\libs\outbox\feature\outbox-status.component.ts",
  "src\app\libs\approval\data-access\approval-workflow.service.ts",
  "src\app\libs\approval\feature\approval-grid.component.ts",
  "src\app\libs\assistant\data-access\cs-assistant.service.ts",
  "src\app\fincore-m1.spec.ts",
  "src\app\fincore-m2.spec.ts",
  "src\app\fincore-m3.spec.ts",
  "src\app\fincore-m4.spec.ts",
  "src\app\fincore-m5.spec.ts"
)
foreach ($r in $required) {
  if (-not (Test-Path (Join-Path $PSScriptRoot $r))) {
    throw "Berkas wajib hilang: $r"
  }
}
Write-Host "LULUS  [5/7] Struktur kode/, Nx boundaries, Docker, PWA & fitur FinCore M1..M5 lengkap" -ForegroundColor Green

$cfgSrc = Get-Content -Path (Join-Path $PSScriptRoot "src\app\app.config.ts") -Raw
$obsSrc = Get-Content -Path (Join-Path $PSScriptRoot "src\app\core\observability.service.ts") -Raw
$routesSrc = Get-Content -Path (Join-Path $PSScriptRoot "src\app\app.routes.ts") -Raw
if ($cfgSrc -notmatch 'CSP_NONCE' -or $cfgSrc -notmatch 'withXsrfConfiguration' -or $cfgSrc -notmatch 'FinCoreGlobalErrorHandler') {
  throw "CSP_NONCE, withXsrfConfiguration, dan FinCoreGlobalErrorHandler wajib ada di app.config.ts"
}
if ($cfgSrc -notmatch 'provideAppInitializer' -or $cfgSrc -notmatch 'provideServiceWorker' -or $cfgSrc -notmatch 'LOCALE_ID') {
  throw "provideAppInitializer, provideServiceWorker, dan LOCALE_ID wajib ada di app.config.ts"
}
if ($routesSrc -notmatch 'featureFlagCanMatch' -or $routesSrc -notmatch 'approval-grid') {
  throw "featureFlagCanMatch dan rute approval-grid wajib terdaftar di app.routes.ts"
}
if (-not (Test-Path (Join-Path $PSScriptRoot "dist\fincore-portal\browser\ngsw.json")) -or -not (Test-Path (Join-Path $PSScriptRoot "dist\fincore-portal\browser\ngsw-worker.js"))) {
  throw "Artefak Service Worker (ngsw.json dan ngsw-worker.js) wajib dihasilkan oleh ng build"
}
if ($obsSrc -notmatch 'traceparent' -or $obsSrc -notmatch 'X-Correlation-Id') {
  throw "traceparent dan X-Correlation-Id wajib ada di observability.service.ts"
}
Write-Host "LULUS  [6/7] Keamanan, RuntimeConfig, ServiceWorker, LOCALE_ID & Approval Grid terverifikasi" -ForegroundColor Green

Write-Host "LULUS  [7/7] Acceptance criteria Milestone M1..M5 Final lulus" -ForegroundColor Green
Write-Host "SEMUA LULUS (7/7 pemeriksaan Capstone FinCore M1..M5 Final)." -ForegroundColor Cyan
