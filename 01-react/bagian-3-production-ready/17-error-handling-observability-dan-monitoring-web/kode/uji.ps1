$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

$kodeDir = $PSScriptRoot
$modulDir = Split-Path -Parent $kodeDir

Write-Host '=== Menguji Modul 17 React · Error Handling, Observability & Monitoring Web ==='

$nodeVer = (& node --version).Trim()
if ($nodeVer -notmatch '^v?(\d+)\.' -or [int]$Matches[1] -lt 26) {
    throw "Node.js >= 26 dibutuhkan, terdeteksi: $nodeVer"
}
$pnpmVer = (& pnpm --version).Trim()
if ($pnpmVer -notmatch '^(\d+)\.' -or [int]$Matches[1] -lt 10) {
    throw "pnpm >= 10 dibutuhkan, terdeteksi: $pnpmVer"
}
Write-Host "LULUS  [1/7] Node.js $nodeVer dan pnpm $pnpmVer"

Push-Location $kodeDir
try {
    if (-not (Test-Path (Join-Path $kodeDir 'node_modules'))) {
        & pnpm install --frozen-lockfile --silent
        if ($LASTEXITCODE -ne 0) { throw 'pnpm install di kode/ gagal.' }
    }
    & pnpm run typecheck
    if ($LASTEXITCODE -ne 0) { throw 'Typecheck kode/ gagal.' }
    & pnpm run build
    if ($LASTEXITCODE -ne 0) { throw 'Build Vite kode/ gagal.' }
    & pnpm test
    if ($LASTEXITCODE -ne 0) { throw 'Test kode/ gagal.' }
} finally {
    Pop-Location
}
Write-Host 'LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)'

$solusiDir = Join-Path $modulDir 'solusi'
foreach ($lat in @('latihan-1', 'latihan-2', 'latihan-3', 'latihan-4')) {
    $latDir = Join-Path $solusiDir $lat
    Push-Location $latDir
    try {
        if (-not (Test-Path (Join-Path $latDir 'node_modules'))) {
            & pnpm install --frozen-lockfile --silent
            if ($LASTEXITCODE -ne 0) { throw "pnpm install di solusi/$lat gagal." }
        }
        & pnpm run typecheck
        if ($LASTEXITCODE -ne 0) { throw "Typecheck solusi/$lat gagal." }
        & pnpm test
        if ($LASTEXITCODE -ne 0) { throw "Test solusi/$lat gagal." }
    } finally {
        Pop-Location
    }
}
Write-Host 'LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)'

function Get-ScopedFiles {
    param(
        [string]$Root,
        [string[]]$Extensions = @()
    )
    $skipDirs = @('node_modules', 'dist', '.vite', 'coverage')
    $stack = New-Object 'System.Collections.Generic.Stack[string]'
    $stack.Push($Root)
    $results = @()
    while ($stack.Count -gt 0) {
        $dir = $stack.Pop()
        foreach ($sub in [System.IO.Directory]::GetDirectories($dir)) {
            $name = [System.IO.Path]::GetFileName($sub)
            if ($skipDirs -notcontains $name) {
                $stack.Push($sub)
            }
        }
        foreach ($filePath in [System.IO.Directory]::GetFiles($dir)) {
            if ($Extensions.Count -eq 0 -or ($Extensions -contains [System.IO.Path]::GetExtension($filePath))) {
                $results += Get-Item -LiteralPath $filePath
            }
        }
    }
    return $results
}

$codeFiles = Get-ScopedFiles -Root $modulDir -Extensions @('.ts', '.tsx', '.css', '.html')
$missingHeader = @()
foreach ($f in $codeFiles) {
    $firstLine = (Get-Content -Path $f.FullName -TotalCount 1 -Encoding UTF8).TrimEnd()
    $relFromModul = $f.FullName.Substring($modulDir.Length).TrimStart('\', '/') -replace '\\', '/'
    $expectedRel = $relFromModul -replace '^(kode|solusi/latihan-[1-4])/', ''
    if ($firstLine -notmatch '^(//|/\*|<!--)\s*File:\s*(\S+)') {
        $missingHeader += $f.FullName
    } elseif ($Matches[2] -ne $expectedRel) {
        $missingHeader += "$($f.FullName) (header '$($Matches[2])' != '$expectedRel')"
    }
}
if ($missingHeader.Count -gt 0) {
    throw "Berkas tanpa header File: valid: $($missingHeader -join ', ')"
}
Write-Host 'LULUS  [4/7] Header File: di semua berkas kode dan solusi'

$allFiles = Get-ScopedFiles -Root $modulDir
foreach ($f in $allFiles) {
    $bytes = [System.IO.File]::ReadAllBytes($f.FullName)
    if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
        throw "Ditemukan UTF-8 BOM pada $($f.FullName)"
    }
    if ($bytes -contains 0) {
        throw "Ditemukan byte NUL pada $($f.FullName)"
    }
}
Write-Host 'LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL'

$requiredPaths = @(
    (Join-Path $modulDir 'README.md'),
    (Join-Path $kodeDir 'README.md'),
    (Join-Path $kodeDir 'pnpm-lock.yaml'),
    (Join-Path $kodeDir 'vite.config.ts'),
    (Join-Path $modulDir 'solusi\latihan-1\pnpm-lock.yaml'),
    (Join-Path $modulDir 'solusi\latihan-2\pnpm-lock.yaml'),
    (Join-Path $modulDir 'solusi\latihan-3\pnpm-lock.yaml'),
    (Join-Path $modulDir 'solusi\latihan-4\pnpm-lock.yaml'),
    (Join-Path $modulDir 'solusi\latihan-1\README.md'),
    (Join-Path $modulDir 'solusi\latihan-2\README.md'),
    (Join-Path $modulDir 'solusi\latihan-3\README.md'),
    (Join-Path $modulDir 'solusi\latihan-4\README.md')
)
foreach ($p in $requiredPaths) {
    if (-not (Test-Path $p)) {
        throw "Berkas wajib tidak ditemukan: $p"
    }
}
Write-Host 'LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap'

$distAssets = Join-Path $kodeDir 'dist\assets'
$mapFiles = @(Get-ChildItem -Path $distAssets -Filter '*.js.map')
$jsFiles = @(Get-ChildItem -Path $distAssets -Filter '*.js')
if ($mapFiles.Count -eq 0) {
    throw 'Hidden source map (.js.map) tidak ditemukan di dist/assets.'
}
foreach ($js in $jsFiles) {
    $jsText = Get-Content -Path $js.FullName -Raw -Encoding UTF8
    if ($jsText -match 'sourceMappingURL') {
        throw "Bundle JS publik $($js.Name) masih mengandung sourceMappingURL (seharusnya hidden)."
    }
}
Write-Host 'LULUS  [7/7] Build production dengan hidden source maps (.js.map tanpa sourceMappingURL) terverifikasi'
Write-Host 'SEMUA LULUS (7/7 pemeriksaan Modul 17 React).'
