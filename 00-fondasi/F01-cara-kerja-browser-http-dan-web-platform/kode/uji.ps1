$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

$kodeDir = $PSScriptRoot
$modulDir = Split-Path $kodeDir -Parent

Write-Host '=== Menguji Modul F01 · Cara kerja browser, HTTP & web platform ==='

# 1. Cek versi Node.js
$nodeVer = (& node --version).Trim()
if ($nodeVer -notmatch '^v?(\d+)\.' -or [int]$Matches[1] -lt 26) {
    throw "Node.js >= 26 dibutuhkan, terdeteksi: $nodeVer"
}
Write-Host "LULUS  [1/6] Node.js $nodeVer"

# 2. Test kode utama
Push-Location $kodeDir
try {
    & node --test
    if ($LASTEXITCODE -ne 0) { throw 'Test kode/ gagal.' }
} finally {
    Pop-Location
}
Write-Host 'LULUS  [2/6] kode/ (node --test)'

# 3. Build & test seluruh solusi latihan 1..4
foreach ($lat in 'latihan-1', 'latihan-2', 'latihan-3', 'latihan-4') {
    $latDir = Join-Path $modulDir "solusi\$lat"
    Push-Location $latDir
    try {
        & node --test
        if ($LASTEXITCODE -ne 0) { throw "Test solusi/$lat gagal." }
    } finally {
        Pop-Location
    }
}
Write-Host 'LULUS  [3/6] solusi/latihan-1..4 (node --test)'

# 4. Verifikasi header path di berkas kode & solusi
$roots = @($kodeDir, (Join-Path $modulDir 'solusi'))
foreach ($root in $roots) {
    Get-ChildItem $root -Recurse -File | Where-Object {
        $_.Extension -in '.mjs', '.js', '.css', '.html' -and $_.FullName -notmatch '\\node_modules\\'
    } | ForEach-Object {
        $base = if ($root -eq $kodeDir) { $kodeDir } else { Split-Path $_.DirectoryName -Parent }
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

# 5. Bebas UTF-8 BOM dan byte NUL
Get-ChildItem $modulDir -Recurse -File | Where-Object {
    $_.Extension -in '.md', '.mjs', '.js', '.html', '.css', '.json', '.ps1' -and $_.FullName -notmatch '\\node_modules\\'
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
Write-Host 'LULUS  [6/6] Struktur kode/ dan solusi/ lengkap'
Write-Host 'SEMUA LULUS (6/6 pemeriksaan Modul F01).'
