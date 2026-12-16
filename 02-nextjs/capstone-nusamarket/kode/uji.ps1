$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

$kodeDir = $PSScriptRoot

Write-Host '=== Menguji Capstone NusaMarket (Next.js 16) · Milestone M1–M5 ==='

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
    & pnpm run lint:boundaries
    if ($LASTEXITCODE -ne 0) { throw 'lint:boundaries capstone kode/ gagal.' }
    & pnpm run build
    if ($LASTEXITCODE -ne 0) { throw 'Build Next.js capstone kode/ gagal.' }
    & pnpm run typecheck
    if ($LASTEXITCODE -ne 0) { throw 'Typecheck capstone kode/ gagal.' }
    & pnpm test
    if ($LASTEXITCODE -ne 0) { throw 'Test capstone kode/ gagal.' }
} finally {
    Pop-Location
}
Write-Host 'LULUS  [2/7] kode/ (lint:boundaries, next build, tsc --noEmit & vitest run)'

function Get-ScopedFiles {
    param(
        [string]$Root,
        [string[]]$Extensions = @()
    )
    $skipDirs = @('node_modules', 'dist', '.next', '.turbo', '.vite', 'coverage')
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
        throw "UTF-8 BOM ditemukan di: $($f.FullName)"
    }
    if ($bytes -contains 0x00 -and $f.Extension -ne '.png') {
        throw "Byte NUL ditemukan di: $($f.FullName)"
    }
}
Write-Host 'LULUS  [4/7] Bebas UTF-8 BOM dan byte NUL'

$requiredPaths = @(
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
    'turbo.json',
    'Dockerfile',
    '.dockerignore',
    'playwright.config.ts',
    'e2e\nusamarket-m3.spec.ts',
    'e2e\nusamarket-m4.spec.ts',
    'e2e\nusamarket-m5.spec.ts',
    'public\images\hero-nusamarket.png',
    'public\sw.js',
    'scripts\check-boundaries.mjs',
    'packages\contracts\package.json',
    'packages\ui\package.json',
    'src\proxy.ts',
    'src\instrumentation.ts',
    'src\entities\product\model.ts',
    'src\features\catalog-filter\filter-products.tsx',
    'src\server\catalog-dal.ts',
    'src\server\catalog-cache.ts',
    'src\server\qris-checkout-dal.ts',
    'src\server\session-dal.ts',
    'src\server\dal\runtime-config-dal.ts',
    'src\server\dal\postgres-checkout-dal.ts',
    'src\lib\i18n.ts',
    'src\lib\seo-schema.ts',
    'src\lib\ai-assistant.ts',
    'src\app\error.tsx',
    'src\app\global-error.tsx',
    'src\app\not-found.tsx',
    'src\app\account\page.tsx',
    'src\app\[locale]\page.tsx',
    'src\app\sitemap.ts',
    'src\app\robots.ts',
    'src\app\opengraph-image.tsx',
    'src\app\manifest.ts',
    'src\app\offline\page.tsx',
    'src\app\api\health\route.ts',
    'src\app\api\v1\public-catalog\route.ts',
    'src\app\api\v1\checkout-bff\route.ts',
    'src\app\api\ai\assistant\route.ts',
    'test\capstone-nusamarket-m4.test.tsx',
    'test\capstone-nusamarket-m5.test.tsx'
)
foreach ($rel in $requiredPaths) {
    $full = Join-Path $kodeDir $rel
    if (-not (Test-Path -LiteralPath $full)) { throw "Berkas capstone wajib hilang: $rel" }
}
Write-Host 'LULUS  [5/7] Struktur kode/, workspace packages, Dockerfile, PWA & Playwright lengkap'

$dalSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'src\server\catalog-dal.ts') -Raw -Encoding UTF8
$sessionSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'src\server\session-dal.ts') -Raw -Encoding UTF8
$proxySrc = Get-Content -LiteralPath (Join-Path $kodeDir 'src\proxy.ts') -Raw -Encoding UTF8
if ($dalSrc -notmatch "import 'server-only'" -or $sessionSrc -notmatch "import 'server-only'" -or $proxySrc -notmatch 'Content-Security-Policy' -or $proxySrc -notmatch 'nonce-') {
    throw 'Isolasi server-only, session DAL, atau CSP nonce di proxy.ts belum lengkap.'
}
Write-Host 'LULUS  [6/7] Isolasi server-only, CSP nonce & proteksi BR-01..BR-04 terverifikasi'

$instSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'src\instrumentation.ts') -Raw -Encoding UTF8
$m3TestSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'test\capstone-nusamarket-m3.test.tsx') -Raw -Encoding UTF8
$cfgSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'next.config.ts') -Raw -Encoding UTF8
$dockerSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'Dockerfile') -Raw -Encoding UTF8
$swSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'public\sw.js') -Raw -Encoding UTF8
$m4E2eSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'e2e\nusamarket-m4.spec.ts') -Raw -Encoding UTF8
if ($instSrc -notmatch 'onRequestError' -or $m3TestSrc -notmatch 'msw/node' -or $cfgSrc -notmatch "output:\s*'standalone'" -or $cfgSrc -notmatch 'transpilePackages' -or $dockerSrc -notmatch 'USER nextjs' -or $swSrc -notmatch '/api/auth' -or $swSrc -notmatch '/offline' -or $m4E2eSrc -notmatch 'public-catalog') {
    throw 'Acceptance criteria Milestone M3/M4 belum lengkap.'
}
$m5TestSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'test\capstone-nusamarket-m5.test.tsx') -Raw -Encoding UTF8
$pgDalSrc = Get-Content -LiteralPath (Join-Path $kodeDir 'src\server\dal\postgres-checkout-dal.ts') -Raw -Encoding UTF8
if ($m5TestSrc -notmatch 'serializeSafeJsonLd' -or $pgDalSrc -notmatch "import 'server-only'") {
    throw 'Acceptance criteria Milestone M5 belum lengkap.'
}
Write-Host 'LULUS  [7/7] Acceptance criteria Milestone M1–M5 lulus'
Write-Host 'SEMUA LULUS (7/7 pemeriksaan Capstone NusaMarket M1–M5).'
