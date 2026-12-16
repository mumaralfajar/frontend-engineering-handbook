# File: uji.ps1
$ErrorActionPreference = 'Stop'

Write-Host "=== Menguji Modul 30 Angular (Schematics, Builders & CDK Overlay) ===" -ForegroundColor Cyan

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
  Write-Host "LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)" -ForegroundColor Green
} finally {
  Pop-Location
}

$modulDir = Split-Path $PSScriptRoot -Parent
1..4 | ForEach-Object {
  $dir = Join-Path $modulDir "solusi\latihan-$_"
  Push-Location $dir
  try {
    pnpm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "typecheck gagal di solusi/latihan-$_" }
    pnpm test
    if ($LASTEXITCODE -ne 0) { throw "vitest gagal di solusi/latihan-$_" }
  } finally {
    Pop-Location
  }
}
Write-Host "LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)" -ForegroundColor Green

$extRegex = '\.(ts|tsx|css|html|js|mjs)$'
$roots = @($PSScriptRoot) + (1..4 | ForEach-Object { Join-Path $modulDir "solusi\latihan-$_" })
foreach ($root in $roots) {
  $files = Get-ChildItem -Path $root -Recurse -File | Where-Object {
    $_.FullName -notmatch '\\(node_modules|dist|\.angular)\\' -and $_.Name -match $extRegex
  }
  foreach ($f in $files) {
    $rel = [IO.Path]::GetRelativePath($root, $f.FullName).Replace('\', '/')
    $firstLine = (Get-Content -Path $f.FullName -TotalCount 1)
    if ($firstLine -notmatch [regex]::Escape("File: $rel")) {
      throw "Header 'File: $rel' tidak ditemukan pada baris 1 berkas $($f.FullName)"
    }
  }
}
Write-Host "LULUS  [4/7] Header File: di semua berkas kode" -ForegroundColor Green

foreach ($root in $roots) {
  $allFiles = Get-ChildItem -Path $root -Recurse -File | Where-Object {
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
}
Write-Host "LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL" -ForegroundColor Green

$required = @(
  "pnpm-lock.yaml",
  "angular.json",
  "tsconfig.json",
  "src\app\core\schematic-blueprint.service.ts",
  "src\app\core\fincore-overlay.service.ts",
  "src\app\shared\overlay-confirm-panel.component.ts",
  "src\app\app.config.ts",
  "src\app\app.component.spec.ts"
)
foreach ($r in $required) {
  if (-not (Test-Path (Join-Path $PSScriptRoot $r))) {
    throw "Berkas wajib hilang: $r"
  }
}
Write-Host "LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap" -ForegroundColor Green

$ovSrc = Get-Content -Path (Join-Path $PSScriptRoot "src\app\core\fincore-overlay.service.ts") -Raw
if ($ovSrc -notmatch "@angular/cdk/overlay" -or $ovSrc -notmatch "ComponentPortal") {
  throw "FincoreOverlayService wajib memakai @angular/cdk/overlay dan ComponentPortal"
}
Write-Host "LULUS  [7/7] Schematics blueprint & CDK Overlay terverifikasi" -ForegroundColor Green
Write-Host "SEMUA LULUS (7/7 pemeriksaan Modul 30 Angular)." -ForegroundColor Cyan
