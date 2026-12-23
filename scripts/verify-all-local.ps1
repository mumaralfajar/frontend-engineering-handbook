<#
.SYNOPSIS
    Agregator verifikasi lokal untuk frontend-engineering-handbook (kode, solusi, dan uji.ps1).
.DESCRIPTION
    Menjalankan pemeriksaan lokal agar pembaca dan kontributor dapat memvalidasi seluruh
    proyek kode/, solusi/, dan skrip uji.ps1 tanpa menghabiskan kuota GitHub Actions.
.PARAMETER Scope
    Cakupan verifikasi: kode, solusi, uji, atau all (default: all).
.PARAMETER Track
    Filter track: fondasi, react, nextjs, angular, atau all (default: all).
.PARAMETER StopOnError
    Hentikan eksekusi segera saat satu target gagal.
#>
[CmdletBinding()]
param(
    [ValidateSet('kode', 'solusi', 'uji', 'all')]
    [string]$Scope = 'all',

    [ValidateSet('fondasi', 'react', 'nextjs', 'angular', 'all')]
    [string]$Track = 'all',

    [switch]$StopOnError
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

$repoRoot = Split-Path -Parent $PSScriptRoot
$trackMap = @{
    fondasi = '00-fondasi'
    react   = '01-react'
    nextjs  = '02-nextjs'
    angular = '03-angular'
}

$selectedTrackDirs = if ($Track -eq 'all') {
    @('00-fondasi', '01-react', '02-nextjs', '03-angular')
} else {
    @($trackMap[$Track])
}

$skipDirs = @('node_modules', '.next', 'dist', '.angular', '.turbo', '.vite', 'coverage', '.git')

function Get-HandbookTargets {
    param(
        [string]$BaseDir,
        [string]$Kind
    )
    $results = New-Object 'System.Collections.Generic.List[string]'
    $stack = New-Object 'System.Collections.Generic.Stack[string]'
    $stack.Push($BaseDir)

    while ($stack.Count -gt 0) {
        $dir = $stack.Pop()
        $dirName = [System.IO.Path]::GetFileName($dir)

        if ($Kind -eq 'uji') {
            $ujiPath = Join-Path $dir 'uji.ps1'
            if (Test-Path -LiteralPath $ujiPath) {
                $results.Add($ujiPath)
            }
        } else {
            $pkgPath = Join-Path $dir 'package.json'
            if (Test-Path -LiteralPath $pkgPath) {
                $rel = $dir.Substring($repoRoot.Length).TrimStart('\', '/') -replace '\\', '/'
                $isKode = $rel -match '/kode$'
                $isSolusi = $rel -match '/solusi/'
                if (($Kind -eq 'kode' -and $isKode) -or ($Kind -eq 'solusi' -and $isSolusi)) {
                    $results.Add($dir)
                    continue
                }
            }
        }

        foreach ($sub in [System.IO.Directory]::GetDirectories($dir)) {
            $subName = [System.IO.Path]::GetFileName($sub)
            if ($skipDirs -notcontains $subName) {
                $stack.Push($sub)
            }
        }
    }

    $sorted = $results.ToArray()
    [Array]::Sort($sorted, [System.StringComparer]::Ordinal)
    return $sorted
}

function Invoke-PackageCheck {
    param([string]$ProjectDir)

    $rel = $ProjectDir.Substring($repoRoot.Length).TrimStart('\', '/') -replace '\\', '/'
    Write-Host ">>> Memeriksa $rel"
    Push-Location $ProjectDir
    try {
        if (-not (Test-Path -LiteralPath (Join-Path $ProjectDir 'node_modules'))) {
            if (Test-Path -LiteralPath (Join-Path $ProjectDir 'pnpm-lock.yaml')) {
                & pnpm install --frozen-lockfile --silent
            } else {
                & pnpm install --silent
            }
            if ($LASTEXITCODE -ne 0) { throw "pnpm install gagal di $rel" }
        }

        $pkg = Get-Content -LiteralPath (Join-Path $ProjectDir 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json
        $scripts = $pkg.scripts
        $hasScript = {
            param([string]$Name)
            return ($null -ne $scripts) -and ($null -ne ($scripts.PSObject.Properties[$Name]))
        }

        if (& $hasScript 'typecheck') {
            & pnpm run typecheck
            if ($LASTEXITCODE -ne 0) { throw "typecheck gagal di $rel" }
        }
        if (& $hasScript 'lint:boundaries') {
            & pnpm run lint:boundaries
            if ($LASTEXITCODE -ne 0) { throw "lint:boundaries gagal di $rel" }
        }
        if (& $hasScript 'build') {
            & pnpm run build
            if ($LASTEXITCODE -ne 0) { throw "build gagal di $rel" }
        }
        if (& $hasScript 'budget') {
            & pnpm run budget
            if ($LASTEXITCODE -ne 0) { throw "budget gagal di $rel" }
        }
        if (& $hasScript 'test') {
            & pnpm test
            if ($LASTEXITCODE -ne 0) { throw "test gagal di $rel" }
        }
    } finally {
        Pop-Location
    }
}

$passed = 0
$failed = New-Object 'System.Collections.Generic.List[string]'

$kinds = if ($Scope -eq 'all') { @('kode', 'solusi', 'uji') } else { @($Scope) }

foreach ($trackDirName in $selectedTrackDirs) {
    $trackPath = Join-Path $repoRoot $trackDirName
    if (-not (Test-Path -LiteralPath $trackPath)) { continue }

    foreach ($kind in $kinds) {
        $targets = Get-HandbookTargets -BaseDir $trackPath -Kind $kind
        Write-Host "=== [$trackDirName / $kind] $($targets.Count) target ==="

        foreach ($target in $targets) {
            $rel = $target.Substring($repoRoot.Length).TrimStart('\', '/') -replace '\\', '/'
            try {
                if ($kind -eq 'uji') {
                    Write-Host ">>> Menjalankan $rel"
                    & pwsh -NoProfile -File $target
                    if ($LASTEXITCODE -ne 0) { throw "uji.ps1 exit code $LASTEXITCODE" }
                } else {
                    Invoke-PackageCheck -ProjectDir $target
                }
                $passed += 1
            } catch {
                $failed.Add("$rel :: $($_.Exception.Message)")
                Write-Host "GAGAL  $rel : $($_.Exception.Message)" -ForegroundColor Red
                if ($StopOnError) {
                    throw
                }
            }
        }
    }
}

Write-Host ''
Write-Host "=== RINGKASAN VERIFIKASI LOKAL ==="
Write-Host "Lulus : $passed"
Write-Host "Gagal : $($failed.Count)"
if ($failed.Count -gt 0) {
    foreach ($f in $failed) {
        Write-Host " - $f" -ForegroundColor Red
    }
    exit 1
}
