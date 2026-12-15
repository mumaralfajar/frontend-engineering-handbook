$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

$modulDir = Split-Path -Parent $PSScriptRoot
$kodeDir = $PSScriptRoot
$solusiDir = Join-Path $modulDir 'solusi'

Write-Host '=== Menguji Modul 12 Next.js · Performa Rendering & Pengalaman Pengguna ==='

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
    & pnpm run build
    if ($LASTEXITCODE -ne 0) { throw 'Build Next.js kode/ gagal.' }
    & pnpm run typecheck
    if ($LASTEXITCODE -ne 0) { throw 'Typecheck kode/ gagal.' }
    & pnpm test
    if ($LASTEXITCODE -ne 0) { throw 'Test kode/ gagal.' }
} finally {
    Pop-Location
}
Write-Host 'LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)'

foreach ($lat in @('latihan-1', 'latihan-2', 'latihan-3', 'latihan-4')) {
    $latPath = Join-Path $solusiDir $lat
    if (-not (Test-Path $latPath)) { throw "Folder solusi/$lat tidak ditemukan." }
    Push-Location $latPath
    try {
        if (-not (Test-Path (Join-Path $latPath 'node_modules'))) {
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
    $skipDirs = @('node_modules', 'dist', '.next', '.vite', 'coverage')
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

$roots = @($kodeDir) + (@('latihan-1', 'latihan-2', 'latihan-3', 'latihan-4') | ForEach-Object { Join-Path $solusiDir $_ })
$missingHeader = @()
foreach ($r in $roots) {
    $files = Get-ScopedFiles -Root $r -Extensions @('.ts', '.tsx', '.css', '.html', '.js', '.mjs')
    foreach ($f in $files) {
        if ($f.Name -eq 'next-env.d.ts') { continue }
        $firstLine = (Get-Content -LiteralPath $f.FullName -TotalCount 1 -Encoding UTF8).TrimEnd()
        $expectedRel = $f.FullName.Substring($r.Length).TrimStart('\', '/') -replace '\\', '/'
        if ($firstLine -notmatch '^(//|/\*|<!--)\s*File:\s*(\S+)') {
            $missingHeader += $f.FullName
        } elseif ($Matches[2] -ne $expectedRel) {
            $missingHeader += "$($f.FullName) (header '$($Matches[2])' != '$expectedRel')"
        }
    }
}
if ($missingHeader.Count -gt 0) {
    throw "Berkas tanpa header File: valid: $($missingHeader -join ', ')"
}
Write-Host 'LULUS  [4/7] Header File: di semua berkas kode dan solusi'

foreach ($r in $roots) {
    $allFiles = Get-ScopedFiles -Root $r
    foreach ($f in $allFiles) {
        $bytes = [System.IO.File]::ReadAllBytes($f.FullName)
        if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
            throw "UTF-8 BOM ditemukan di: $($f.FullName)"
        }
        if ($bytes -contains 0x00 -and $f.Extension -ne '.png') {
            throw "Byte NUL ditemukan di: $($f.FullName)"
        }
    }
}
Write-Host 'LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL'

$requiredLocks = @((Join-Path $kodeDir 'pnpm-lock.yaml')) + (@('latihan-1', 'latihan-2', 'latihan-3', 'latihan-4') | ForEach-Object { Join-Path (Join-Path $solusiDir $_) 'pnpm-lock.yaml' })
foreach ($lk in $requiredLocks) {
    if (-not (Test-Path $lk)) { throw "pnpm-lock.yaml hilang: $lk" }
}
if (-not (Test-Path (Join-Path $kodeDir 'public\images\hero-gayo.png'))) {
    throw 'Aset public/images/hero-gayo.png tidak ditemukan.'
}
Write-Host 'LULUS  [6/7] Struktur kode/, pnpm-lock.yaml, public/images & solusi/ lengkap'

$cfgSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'next.config.ts') -Raw -Encoding UTF8
$heroSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'src\components\hero-banner.tsx') -Raw -Encoding UTF8
$scriptSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'src\components\analytics-script.tsx') -Raw -Encoding UTF8
if ($cfgSrc -notmatch 'cacheComponents:\s*true' -or $heroSrc -notmatch 'next/image' -or $heroSrc -notmatch 'priority' -or $heroSrc -notmatch 'sizes' -or $scriptSrc -notmatch 'next/script') {
    throw 'Konfigurasi cacheComponents, next/image (priority/sizes), atau next/script belum lengkap.'
}
Write-Host 'LULUS  [7/7] PPR (cacheComponents), next/image & next/script terverifikasi'
Write-Host 'SEMUA LULUS (7/7 pemeriksaan Modul 12 Next.js).'
