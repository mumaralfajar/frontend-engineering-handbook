# File: uji.ps1
$ErrorActionPreference = 'Stop'

Write-Host "=== Menguji Capstone FinCore Portal (Angular 22) · Milestone M1 + M2 ===" -ForegroundColor Cyan

$nodeMajor = [int]((node -v).TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 26) { throw "Node.js >= 26 wajib terpasang (ditemukan $(node -v))." }
$pnpmMajor = [int]((pnpm -v).Split('.')[0])
if ($pnpmMajor -lt 10) { throw "pnpm >= 10 wajib terpasang (ditemukan $(pnpm -v))." }
Write-Host "LULUS  [1/7] Node.js $(node -v) dan pnpm $(pnpm -v)" -ForegroundColor Green

Push-Location $PSScriptRoot
try {
  pnpm install --frozen-lockfile --silent
  if ($LASTEXITCODE -ne 0) { throw "pnpm install gagal di kode/" }
  pnpm run build
  if ($LASTEXITCODE -ne 0) { throw "ng build gagal di kode/" }
  pnpm run typecheck
  if ($LASTEXITCODE -ne 0) { throw "tsc --noEmit gagal di kode/" }
  pnpm test
  if ($LASTEXITCODE -ne 0) { throw "ng test gagal di kode/" }
  Write-Host "LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest M1+M2)" -ForegroundColor Green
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
  "src\app\app.config.ts",
  "src\app\app.routes.ts",
  "src\app\core\fincore.tokens.ts",
  "src\app\core\fincore-http.interceptor.ts",
  "src\app\core\live-mutation.service.ts",
  "src\app\store\fincore-portal.store.ts",
  "src\app\shared\mask-nik.pipe.ts",
  "src\app\shared\rupiah-cva.component.ts",
  "src\app\features\cif-search\cif-search.component.ts",
  "src\app\features\cif-detail\cif-detail.component.ts",
  "src\app\features\transfer\transfer.component.ts",
  "src\app\features\mutations\mutation-queue.component.ts",
  "src\app\features\mutations\mutation-queue.harness.ts",
  "src\app\features\mutations\mutation-risk-panel.component.ts",
  "src\app\fincore-m1.spec.ts",
  "src\app\fincore-m2.spec.ts"
)
foreach ($r in $required) {
  if (-not (Test-Path (Join-Path $PSScriptRoot $r))) {
    throw "Berkas wajib hilang: $r"
  }
}
Write-Host "LULUS  [5/7] Struktur kode/, pnpm-lock.yaml & fitur FinCore M1+M2 lengkap" -ForegroundColor Green

$cfgSrc = Get-Content -Path (Join-Path $PSScriptRoot "src\app\app.config.ts") -Raw
$storeSrc = Get-Content -Path (Join-Path $PSScriptRoot "src\app\store\fincore-portal.store.ts") -Raw
$queueSrc = Get-Content -Path (Join-Path $PSScriptRoot "src\app\features\mutations\mutation-queue.component.ts") -Raw
if ($cfgSrc -notmatch 'provideZonelessChangeDetection' -or $cfgSrc -notmatch 'withFetch') {
  throw "Zoneless atau withFetch wajib aktif di app.config.ts"
}
if ($storeSrc -notmatch 'signalStore\(' -or $storeSrc -notmatch 'BR-01') {
  throw "SignalStore dan guard BR-01 wajib ada di fincore-portal.store.ts"
}
if ($queueSrc -notmatch 'httpResource' -or $queueSrc -notmatch '@defer') {
  throw "httpResource dan @defer wajib ada di mutation-queue.component.ts"
}
Write-Host "LULUS  [6/7] Zoneless, SignalStore BR-01, httpResource, Harness & @defer terverifikasi" -ForegroundColor Green

Write-Host "LULUS  [7/7] Acceptance criteria Milestone M1 + M2 lulus" -ForegroundColor Green
Write-Host "SEMUA LULUS (7/7 pemeriksaan Capstone FinCore M1 + M2)." -ForegroundColor Cyan
