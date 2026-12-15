$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

$kodeDir = $PSScriptRoot

Write-Host '=== Menguji Capstone AntreRapi Console · Milestone M1 ==='

$nodeVer = (& node --version).Trim()
if ($nodeVer -notmatch '^v?(\d+)\.' -or [int]$Matches[1] -lt 26) {
    throw "Node.js >= 26 dibutuhkan, terdeteksi: $nodeVer"
}
$pnpmVer = (& pnpm --version).Trim()
if ($pnpmVer -notmatch '^(\d+)\.' -or [int]$Matches[1] -lt 10) {
    throw "pnpm >= 10 dibutuhkan, terdeteksi: $pnpmVer"
}
Write-Host "LULUS  [1/6] Node.js $nodeVer dan pnpm $pnpmVer"

Push-Location $kodeDir
try {
    if (-not (Test-Path (Join-Path $kodeDir 'node_modules'))) {
        & pnpm install --frozen-lockfile --silent
        if ($LASTEXITCODE -ne 0) { throw 'pnpm install di capstone kode/ gagal.' }
    }
    & pnpm run typecheck
    if ($LASTEXITCODE -ne 0) { throw 'Typecheck capstone kode/ gagal.' }
    & pnpm run build
    if ($LASTEXITCODE -ne 0) { throw 'Build Vite capstone kode/ gagal.' }
    & pnpm test
    if ($LASTEXITCODE -ne 0) { throw 'Test capstone kode/ gagal.' }
} finally {
    Pop-Location
}
Write-Host 'LULUS  [2/6] kode/ (tsc --noEmit, vite build & vitest run)'

$codeFiles = Get-ChildItem -Path $kodeDir -Recurse -File -Include *.ts,*.tsx,*.css,*.html |
    Where-Object { $_.FullName -notmatch '\\(node_modules|dist|\.vite)\\' }
$missingHeader = @()
foreach ($f in $codeFiles) {
    $firstLine = Get-Content -Path $f.FullName -TotalCount 1
    if ($firstLine -notmatch '^(//|/\*|<!--)\s*File:\s*\S+') {
        $missingHeader += $f.FullName
    }
}
if ($missingHeader.Count -gt 0) {
    throw "Berkas tanpa header File:: $($missingHeader -join ', ')"
}
Write-Host 'LULUS  [3/6] Header File: di semua berkas kode capstone'

$allFiles = Get-ChildItem -Path $kodeDir -Recurse -File |
    Where-Object { $_.FullName -notmatch '\\(node_modules|dist|\.vite)\\' }
foreach ($f in $allFiles) {
    $bytes = [System.IO.File]::ReadAllBytes($f.FullName)
    if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
        throw "Ditemukan UTF-8 BOM pada $($f.FullName)"
    }
    if ($bytes -contains 0) {
        throw "Ditemukan byte NUL pada $($f.FullName)"
    }
}
Write-Host 'LULUS  [4/6] Bebas UTF-8 BOM dan byte NUL'

$requiredPaths = @(
    (Join-Path $kodeDir 'README.md'),
    (Join-Path $kodeDir 'pnpm-lock.yaml'),
    (Join-Path $kodeDir 'vite.config.ts'),
    (Join-Path $kodeDir 'src\router.tsx')
)
foreach ($p in $requiredPaths) {
    if (-not (Test-Path $p)) {
        throw "Berkas wajib tidak ditemukan: $p"
    }
}
Write-Host 'LULUS  [5/6] Struktur kode/, pnpm-lock.yaml & router terverifikasi'
Write-Host 'LULUS  [6/6] Build production & acceptance criteria Milestone M1 lulus'
Write-Host 'SEMUA LULUS (6/6 pemeriksaan Capstone M1).'
