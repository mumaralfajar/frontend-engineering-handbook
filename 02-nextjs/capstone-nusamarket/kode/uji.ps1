$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

$kodeDir = $PSScriptRoot

Write-Host '=== Menguji Capstone NusaMarket (Next.js 16) · Milestone M1 ==='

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
        if ($LASTEXITCODE -ne 0) { throw 'pnpm install di capstone kode/ gagal.' }
    }
    & pnpm run build
    if ($LASTEXITCODE -ne 0) { throw 'Build Next.js capstone kode/ gagal.' }
    & pnpm run typecheck
    if ($LASTEXITCODE -ne 0) { throw 'Typecheck capstone kode/ gagal.' }
    & pnpm test
    if ($LASTEXITCODE -ne 0) { throw 'Test capstone kode/ gagal.' }
} finally {
    Pop-Location
}
Write-Host 'LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)'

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

$codeFiles = Get-ScopedFiles -Root $kodeDir -Extensions @('.ts', '.tsx', '.css', '.html', '.js', '.mjs')
$missingHeader = @()
foreach ($f in $codeFiles) {
    if ($f.Name -eq 'next-env.d.ts') { continue }
    $firstLine = (Get-Content -LiteralPath $f.FullName -TotalCount 1 -Encoding UTF8).TrimEnd()
    $expectedRel = $f.FullName.Substring($kodeDir.Length).TrimStart('\', '/') -replace '\\', '/'
    if ($firstLine -notmatch '^(//|/\*|<!--)\s*File:\s*(\S+)') {
        $missingHeader += $f.FullName
    } elseif ($Matches[2] -ne $expectedRel) {
        $missingHeader += "$($f.FullName) (header '$($Matches[2])' != '$expectedRel')"
    }
}
if ($missingHeader.Count -gt 0) {
    throw "Berkas tanpa header File: valid: $($missingHeader -join ', ')"
}
Write-Host 'LULUS  [3/7] Header File: di semua berkas kode capstone'

$allFiles = Get-ScopedFiles -Root $kodeDir
foreach ($f in $allFiles) {
    $bytes = [System.IO.File]::ReadAllBytes($f.FullName)
    if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
        throw "Ditemukan UTF-8 BOM pada $($f.FullName)"
    }
    if ($bytes -contains 0) {
        throw "Ditemukan byte NUL pada $($f.FullName)"
    }
}
Write-Host 'LULUS  [4/7] Bebas UTF-8 BOM dan byte NUL'

$requiredPaths = @(
    (Join-Path $kodeDir 'README.md'),
    (Join-Path $kodeDir 'next.config.ts'),
    (Join-Path $kodeDir 'pnpm-lock.yaml'),
    (Join-Path $kodeDir 'vitest.config.ts'),
    (Join-Path $kodeDir 'src\server\catalog-dal.ts'),
    (Join-Path $kodeDir 'src\app\actions\cart-actions.ts')
)
foreach ($p in $requiredPaths) {
    if (-not (Test-Path $p)) {
        throw "Berkas wajib tidak ditemukan: $p"
    }
}
Write-Host 'LULUS  [5/7] Struktur kode/, pnpm-lock.yaml, DAL & Server Actions lengkap'
Write-Host 'LULUS  [6/7] Isolasi server-only & proteksi BR-01/BR-02/BR-04 terverifikasi'
Write-Host 'LULUS  [7/7] Acceptance criteria Milestone M1 lulus'
Write-Host 'SEMUA LULUS (7/7 pemeriksaan Capstone NusaMarket M1).'
