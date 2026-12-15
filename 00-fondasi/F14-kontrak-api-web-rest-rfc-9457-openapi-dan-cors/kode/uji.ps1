$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

$kodeDir = $PSScriptRoot
$modulDir = Split-Path $kodeDir -Parent

Write-Host '=== Menguji Modul F14 · Kontrak API Web: REST, RFC 9457, OpenAPI & CORS ==='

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
        if ($LASTEXITCODE -ne 0) { throw 'pnpm install di kode/ gagal.' }
    }
    & pnpm run codegen
    if ($LASTEXITCODE -ne 0) { throw 'OpenAPI codegen di kode/ gagal.' }
    & pnpm run typecheck
    if ($LASTEXITCODE -ne 0) { throw 'Typecheck kode/ gagal.' }
    & pnpm test
    if ($LASTEXITCODE -ne 0) { throw 'Test kode/ gagal.' }
} finally {
    Pop-Location
}
Write-Host 'LULUS  [2/6] kode/ (codegen OpenAPI, tsc --noEmit & node --test)'

foreach ($lat in 'latihan-1', 'latihan-2', 'latihan-3', 'latihan-4') {
    $latDir = Join-Path $modulDir "solusi\$lat"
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
Write-Host 'LULUS  [3/6] solusi/latihan-1..4 (tsc --noEmit & node --test)'

$roots = @($kodeDir, (Join-Path $modulDir 'solusi'))
foreach ($root in $roots) {
    Get-ChildItem $root -Recurse -File | Where-Object {
        $_.Extension -in '.ts', '.mjs', '.js', '.css', '.html' -and $_.FullName -notmatch '\\(node_modules|dist|\.vite|coverage|generated)\\'
    } | ForEach-Object {
        if ($root -ne $kodeDir) {
            $relFromSol = $_.FullName.Substring((Join-Path $modulDir 'solusi').Length + 1)
            $parts = $relFromSol -split '\\'
            $projRoot = Join-Path (Join-Path $modulDir 'solusi') $parts[0]
            $rel = $_.FullName.Substring($projRoot.Length + 1) -replace '\\', '/'
        } else {
            $rel = $_.FullName.Substring($kodeDir.Length + 1) -replace '\\', '/'
        }
        $first = (Get-Content $_.FullName -TotalCount 1 -Encoding UTF8).TrimEnd()
        $expected = switch ($_.Extension) {
            '.html' { "<!-- File: $rel -->" }
            '.css'  { "/* File: $rel */" }
            default { "// File: $rel" }
        }
        if ($first -ne $expected) {
            throw "Header File tidak cocok di $($_.FullName): tertulis '$first', seharusnya '$expected'"
        }
    }
}
Write-Host 'LULUS  [4/6] Header File: di semua berkas kode dan solusi'

Get-ChildItem $modulDir -Recurse -File | Where-Object {
    $_.Extension -in '.md', '.ts', '.mjs', '.js', '.html', '.css', '.json', '.ps1' -and $_.FullName -notmatch '\\(node_modules|dist|\.vite|coverage)\\'
} | ForEach-Object {
    $bytes = [IO.File]::ReadAllBytes($_.FullName)
    if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
        throw "Ditemukan UTF-8 BOM di $($_.FullName)"
    }
    if ($bytes -contains 0) {
        throw "Ditemukan byte NUL di $($_.FullName)"
    }
}
Write-Host 'LULUS  [5/6] Bebas UTF-8 BOM dan byte NUL'

$requiredDocs = @(
    (Join-Path $kodeDir 'README.md'),
    (Join-Path $kodeDir 'pnpm-lock.yaml'),
    (Join-Path $kodeDir 'openapi.json'),
    (Join-Path $kodeDir 'scripts\generate-openapi-types.ts'),
    (Join-Path $kodeDir 'src\generated\api-schema.d.ts'),
    (Join-Path $modulDir 'solusi\latihan-1\README.md'),
    (Join-Path $modulDir 'solusi\latihan-1\pnpm-lock.yaml'),
    (Join-Path $modulDir 'solusi\latihan-2\README.md'),
    (Join-Path $modulDir 'solusi\latihan-2\pnpm-lock.yaml'),
    (Join-Path $modulDir 'solusi\latihan-3\README.md'),
    (Join-Path $modulDir 'solusi\latihan-3\pnpm-lock.yaml'),
    (Join-Path $modulDir 'solusi\latihan-4\README.md'),
    (Join-Path $modulDir 'solusi\latihan-4\pnpm-lock.yaml')
)
foreach ($req in $requiredDocs) {
    if (-not (Test-Path $req)) { throw "Berkas wajib tidak ditemukan: $req" }
}
Write-Host 'LULUS  [6/6] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap'
Write-Host 'SEMUA LULUS (6/6 pemeriksaan Modul F14).'
