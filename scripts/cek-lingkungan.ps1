<#
.SYNOPSIS
    Memeriksa tool yang dibutuhkan materi belajar frontend (React, Next.js, Angular).

.DESCRIPTION
    Skrip ini hanya MEMBACA keadaan sistem: tidak menginstal, tidak mengubah
    environment variable, dan tidak menyalakan atau menghentikan apa pun.

    Untuk setiap tool, skrip melaporkan versi yang terdeteksi, versi minimum,
    status (OK / PERLU UPDATE / TIDAK ADA / GAGAL / PERINGATAN), apakah tool itu
    wajib, dan kapan tool itu mulai dibutuhkan (fase penulisan di SILABUS.md).

    Exit code 0 bila semua pemeriksaan wajib lulus, 1 bila ada yang kurang.

    Kompatibel dengan PowerShell 7 (pwsh) dan Windows PowerShell 5.1.
    Pesan sengaja ditulis dengan karakter ASCII saja agar aman di PS 5.1.

.PARAMETER Track
    Track yang dipelajari: Semua (default), React, NextJS, atau Angular.

.PARAMETER TanpaOpsional
    Lewati pemeriksaan tool opsional/fase lanjut (docker, ng, playwright, gh).

.EXAMPLE
    pwsh -NoProfile -File .\scripts\cek-lingkungan.ps1

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\cek-lingkungan.ps1 -Track NextJS
#>
[CmdletBinding()]
param(
    [ValidateSet('Semua', 'React', 'NextJS', 'Angular')]
    [string]$Track = 'Semua',

    [switch]$TanpaOpsional
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

# ---------------------------------------------------------------------------
# Versi minimum yang dipakai materi. Ubah di sini bila baseline berubah.
# ---------------------------------------------------------------------------
$Min = @{
    Git        = '2.40'
    Node       = 26
    Pnpm       = '10.0'
    Docker     = '27.0'
    Compose    = '2.20'
    AngularCli = '22.0'
    Gh         = '2.40'
}

$TrackCode = @{ Semua = '*'; React = 'R'; NextJS = 'N'; Angular = 'A' }[$Track]
$All = @('R', 'N', 'A')

$Results = New-Object System.Collections.Generic.List[object]
$Notes = New-Object System.Collections.Generic.List[string]

function Find-App {
    param([string]$Name)
    $cmd = Get-Command -Name $Name -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if ($cmd) { return $cmd.Source }
    return $null
}

function Invoke-Tool {
    param(
        [string]$Name,
        [string[]]$Arguments = @(),
        [int]$TimeoutSec = 30,
        [string]$Path
    )

    if (-not $Path) { $Path = Find-App $Name }
    if (-not $Path -or -not (Test-Path -LiteralPath $Path)) { return $null }

    $quoted = foreach ($a in $Arguments) {
        if ($a -match '[\s"]') { '"' + ($a -replace '"', '\"') + '"' } else { $a }
    }
    $argLine = ($quoted -join ' ')

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $ext = [System.IO.Path]::GetExtension($Path).ToLowerInvariant()
    if ($ext -eq '.cmd' -or $ext -eq '.bat') {
        $psi.FileName = $env:ComSpec
        $psi.Arguments = '/d /c ""' + $Path + '" ' + $argLine + '"'
    } else {
        $psi.FileName = $Path
        $psi.Arguments = $argLine
    }
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.RedirectStandardInput = $true
    $psi.CreateNoWindow = $true
    $psi.EnvironmentVariables['NG_CLI_ANALYTICS'] = 'false'

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    try {
        [void]$proc.Start()
    } catch {
        return [pscustomobject]@{ Path = $Path; ExitCode = -1; Output = "$($_.Exception.Message)"; TimedOut = $false }
    }
    $proc.StandardInput.Close()
    $outTask = $proc.StandardOutput.ReadToEndAsync()
    $errTask = $proc.StandardError.ReadToEndAsync()

    $timedOut = $false
    if (-not $proc.WaitForExit($TimeoutSec * 1000)) {
        $timedOut = $true
        try { $proc.Kill() } catch { }
        [void]$proc.WaitForExit(5000)
    } else {
        $proc.WaitForExit()
    }

    $out = ''
    try { $out = $outTask.Result + "`n" + $errTask.Result } catch { }
    $code = -1
    if (-not $timedOut) { $code = $proc.ExitCode }
    $proc.Dispose()

    return [pscustomobject]@{ Path = $Path; ExitCode = $code; Output = $out; TimedOut = $timedOut }
}

function Get-VersionText {
    param([string]$Text, [string]$Pattern = '(\d+(\.\d+){1,3})')
    if (-not $Text) { return $null }
    $m = [regex]::Match($Text, $Pattern)
    if ($m.Success) { return $m.Groups[1].Value }
    return $null
}

function ConvertTo-Version {
    param([string]$Text)
    if (-not $Text) { return $null }
    $m = [regex]::Match($Text, '\d+(\.\d+){0,3}')
    if (-not $m.Success) { return $null }
    $v = $m.Value
    if ($v -notmatch '\.') { $v = "$v.0" }
    try { return [version]$v } catch { return $null }
}

function Test-MinVersion {
    param([string]$Found, [string]$Minimum)
    $f = ConvertTo-Version $Found
    $m = ConvertTo-Version $Minimum
    if (-not $f -or -not $m) { return $false }
    return ($f -ge $m)
}

function Test-IsRequired {
    param([bool]$Wajib, [string[]]$Tracks)
    if (-not $Wajib) { return $false }
    if ($TrackCode -eq '*') { return $true }
    return ($Tracks -contains $TrackCode)
}

function Add-Result {
    param(
        [string]$Check,
        [string]$Found,
        [string]$Minimum,
        [string]$Status,
        [bool]$Wajib,
        [string]$Fase,
        [string[]]$Tracks
    )
    if (-not $Found) { $Found = '-' }
    if (-not $Minimum) { $Minimum = '-' }
    $required = Test-IsRequired -Wajib $Wajib -Tracks $Tracks
    $trackText = ($Tracks | ForEach-Object {
            switch ($_) { 'R' { 'React' } 'N' { 'Next' } 'A' { 'Angular' } default { $_ } }
        }) -join ','
    if ($Tracks.Count -eq 3) { $trackText = 'Semua' }
    $Results.Add([pscustomobject]@{
            Check    = $Check
            Found    = $Found
            Minimum  = $Minimum
            Status   = $Status
            Required = $required
            Fase     = $Fase
            Track    = $trackText
        })
}

function Add-Note {
    param([string]$Text)
    $Notes.Add($Text)
}

function Test-SimpleTool {
    param(
        [string]$Check,
        [string]$Name,
        [string[]]$Arguments,
        [string]$Minimum,
        [bool]$Wajib,
        [string]$Fase,
        [string[]]$Tracks,
        [string]$Pattern = '(\d+(\.\d+){1,3})',
        [string]$Hint = '',
        [int]$TimeoutSec = 30
    )
    $res = Invoke-Tool -Name $Name -Arguments $Arguments -TimeoutSec $TimeoutSec
    if ($null -eq $res) {
        Add-Result -Check $Check -Found '' -Minimum $Minimum -Status 'TIDAK ADA' -Wajib $Wajib -Fase $Fase -Tracks $Tracks
        if ((Test-IsRequired -Wajib $Wajib -Tracks $Tracks) -and $Hint) { Add-Note "${Check}: $Hint" }
        return $null
    }
    if ($res.TimedOut) {
        Add-Result -Check $Check -Found '(timeout)' -Minimum $Minimum -Status 'GAGAL' -Wajib $Wajib -Fase $Fase -Tracks $Tracks
        return $res
    }
    $ver = Get-VersionText -Text $res.Output -Pattern $Pattern
    if ($res.ExitCode -ne 0 -or -not $ver) {
        Add-Result -Check $Check -Found '(tak terbaca)' -Minimum $Minimum -Status 'GAGAL' -Wajib $Wajib -Fase $Fase -Tracks $Tracks
        if ((Test-IsRequired -Wajib $Wajib -Tracks $Tracks) -and $Hint) { Add-Note "${Check}: $Hint" }
        return $res
    }
    if (Test-MinVersion -Found $ver -Minimum $Minimum) {
        Add-Result -Check $Check -Found $ver -Minimum $Minimum -Status 'OK' -Wajib $Wajib -Fase $Fase -Tracks $Tracks
    } else {
        Add-Result -Check $Check -Found $ver -Minimum $Minimum -Status 'PERLU UPDATE' -Wajib $Wajib -Fase $Fase -Tracks $Tracks
        if ((Test-IsRequired -Wajib $Wajib -Tracks $Tracks) -and $Hint) { Add-Note "${Check}: ditemukan $ver, butuh >= $Minimum. $Hint" }
    }
    return $res
}

function Format-Cell {
    param([string]$Text, [int]$Width)
    if ($null -eq $Text) { $Text = '' }
    if ($Text.Length -ge $Width) { return $Text.Substring(0, $Width) }
    return $Text.PadRight($Width)
}

# ---------------------------------------------------------------------------
# Header
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host "Memeriksa lingkungan kerja (Track: $Track)..."
Write-Host ''

# ---------------------------------------------------------------------------
# 1. Git
# ---------------------------------------------------------------------------
[void](Test-SimpleTool -Check 'Git' -Name 'git' -Arguments @('--version') -Minimum $Min.Git `
        -Wajib $true -Fase 'Fase 1' -Tracks $All -Hint 'Pasang: winget install -e --id Git.Git (lihat SETUP.md).')

# ---------------------------------------------------------------------------
# 2. Node.js dan pnpm
# ---------------------------------------------------------------------------
$node = Invoke-Tool -Name 'node' -Arguments @('--version') -TimeoutSec 30
if ($null -eq $node) {
    Add-Result -Check 'Node.js' -Found '' -Minimum "$($Min.Node)" -Status 'TIDAK ADA' -Wajib $true -Fase 'Fase 1' -Tracks $All
    Add-Note 'Node.js: tidak ditemukan. Pasang Node.js 26 LTS via nvm-windows atau winget (lihat SETUP.md).'
} else {
    $nodeVer = Get-VersionText -Text $node.Output -Pattern 'v?(\d+\.\d+\.\d+)'
    if (-not $nodeVer) {
        Add-Result -Check 'Node.js' -Found '(tak terbaca)' -Minimum "$($Min.Node)" -Status 'GAGAL' -Wajib $true -Fase 'Fase 1' -Tracks $All
    } else {
        $major = [int](($nodeVer -split '\.')[0])
        if ($major -lt $Min.Node) {
            Add-Result -Check 'Node.js' -Found $nodeVer -Minimum "$($Min.Node)" -Status 'PERLU UPDATE' -Wajib $true -Fase 'Fase 1' -Tracks $All
            Add-Note "Node.js: versi $nodeVer. Materi memakai Node.js 26 LTS."
        } else {
            $lts = Invoke-Tool -Name 'node' -Arguments @('-p', 'process.release.lts') -TimeoutSec 30
            $ltsName = ''
            if ($null -ne $lts -and $lts.Output) { $ltsName = ([string]$lts.Output).Trim() }
            if ($ltsName -eq 'undefined') {
                Add-Result -Check 'Node.js' -Found "$nodeVer (Current)" -Minimum "$($Min.Node)" -Status 'PERINGATAN' -Wajib $true -Fase 'Fase 1' -Tracks $All
                Add-Note "PERINGATAN Node.js: $nodeVer belum berstatus LTS (masih Current). Materi memakai Node.js 26 LTS."
            } else {
                Add-Result -Check 'Node.js' -Found $nodeVer -Minimum "$($Min.Node)" -Status 'OK' -Wajib $true -Fase 'Fase 1' -Tracks $All
            }
        }
    }
}

[void](Test-SimpleTool -Check 'pnpm' -Name 'pnpm' -Arguments @('--version') -Minimum $Min.Pnpm `
        -Wajib $true -Fase 'Fase 1' -Tracks $All -Hint 'Pasang: winget install -e --id pnpm.pnpm (lihat SETUP.md).')

# ---------------------------------------------------------------------------
# 3. Tool opsional / fase lanjut (mulai Bagian III)
# ---------------------------------------------------------------------------
if (-not $TanpaOpsional) {
    $dockerCli = Test-SimpleTool -Check 'Docker CLI' -Name 'docker' -Arguments @('--version') -Minimum $Min.Docker `
        -Wajib $false -Fase 'Fase 4' -Tracks $All
    if ($null -ne $dockerCli -and $dockerCli.ExitCode -eq 0) {
        [void](Test-SimpleTool -Check 'Docker Compose' -Name 'docker' -Arguments @('compose', 'version') -Minimum $Min.Compose `
                -Wajib $false -Fase 'Fase 4' -Tracks $All)
        $daemon = Invoke-Tool -Name 'docker' -Arguments @('info', '--format', '{{.ServerVersion}}') -TimeoutSec 20
        if ($null -eq $daemon -or $daemon.ExitCode -ne 0) {
            Add-Result -Check 'Docker Daemon' -Found '(tidak berjalan)' -Minimum '-' -Status 'PERINGATAN' -Wajib $false -Fase 'Fase 4' -Tracks $All
            Add-Note 'Docker Daemon belum berjalan (baru dibutuhkan mulai Bagian III untuk infra/ dan container).'
        } else {
            Add-Result -Check 'Docker Daemon' -Found 'running' -Minimum '-' -Status 'OK' -Wajib $false -Fase 'Fase 4' -Tracks $All
        }
    }

    [void](Test-SimpleTool -Check 'Angular CLI (global)' -Name 'ng' -Arguments @('version') -Minimum $Min.AngularCli `
            -Wajib $false -Fase 'Fase 2' -Tracks @('A') -Pattern 'Angular CLI:\s*(\d+\.\d+\.\d+)')

    # Cek cache browser Chromium Playwright di Windows (%LOCALAPPDATA%\ms-playwright atau PLAYWRIGHT_BROWSERS_PATH)
    $pwCustom = [Environment]::GetEnvironmentVariable('PLAYWRIGHT_BROWSERS_PATH')
    $localApp = [Environment]::GetEnvironmentVariable('LOCALAPPDATA')
    $pwCache = if ($pwCustom) { $pwCustom } elseif ($localApp) { Join-Path $localApp 'ms-playwright' } else { '' }
    $hasChromium = $false
    if ($pwCache -and (Test-Path -LiteralPath $pwCache)) {
        $chromDirs = Get-ChildItem -LiteralPath $pwCache -Directory -Filter 'chromium*' -ErrorAction SilentlyContinue
        if ($chromDirs) { $hasChromium = $true }
    }
    if ($hasChromium) {
        Add-Result -Check 'Playwright Chromium' -Found 'terpasang' -Minimum '-' -Status 'OK' -Wajib $false -Fase 'Fase 4' -Tracks $All
    } else {
        Add-Result -Check 'Playwright Chromium' -Found 'belum diunduh' -Minimum '-' -Status 'TIDAK ADA' -Wajib $false -Fase 'Fase 4' -Tracks $All
    }

    [void](Test-SimpleTool -Check 'GitHub CLI (gh)' -Name 'gh' -Arguments @('--version') -Minimum $Min.Gh `
            -Wajib $false -Fase 'Opsional' -Tracks $All)
}

# ---------------------------------------------------------------------------
# Tabel hasil
# ---------------------------------------------------------------------------
$w = @{ Check = 24; Found = 18; Minimum = 10; Status = 13; Wajib = 6; Fase = 9; Track = 16 }
$header = (Format-Cell 'Pemeriksaan' $w.Check) + ' ' + (Format-Cell 'Terdeteksi' $w.Found) + ' ' +
    (Format-Cell 'Minimum' $w.Minimum) + ' ' + (Format-Cell 'Status' $w.Status) + ' ' +
    (Format-Cell 'Wajib' $w.Wajib) + ' ' + (Format-Cell 'Kapan' $w.Fase) + ' ' + 'Track'
Write-Host $header
Write-Host ('-' * ($header.Length + 6))

foreach ($r in $Results) {
    $wajibText = 'tidak'
    if ($r.Required) { $wajibText = 'ya' }
    $line = (Format-Cell $r.Check $w.Check) + ' ' + (Format-Cell $r.Found $w.Found) + ' ' +
        (Format-Cell $r.Minimum $w.Minimum) + ' '
    Write-Host $line -NoNewline

    $color = 'Gray'
    switch ($r.Status) {
        'OK' { $color = 'Green' }
        'PERINGATAN' { $color = 'Yellow' }
        'PERLU UPDATE' { if ($r.Required) { $color = 'Red' } else { $color = 'Yellow' } }
        'TIDAK ADA' { if ($r.Required) { $color = 'Red' } else { $color = 'DarkGray' } }
        'GAGAL' { if ($r.Required) { $color = 'Red' } else { $color = 'Yellow' } }
    }
    Write-Host (Format-Cell $r.Status $w.Status) -ForegroundColor $color -NoNewline
    Write-Host (' ' + (Format-Cell $wajibText $w.Wajib) + ' ' + (Format-Cell $r.Fase $w.Fase) + ' ' + $r.Track)
}

# ---------------------------------------------------------------------------
# Catatan dan ringkasan
# ---------------------------------------------------------------------------
if ($Notes.Count -gt 0) {
    Write-Host ''
    Write-Host 'Catatan:'
    foreach ($n in $Notes) { Write-Host ("  - " + $n) }
}

$failed = @($Results | Where-Object { $_.Required -and $_.Status -ne 'OK' -and $_.Status -ne 'PERINGATAN' })
$warned = @($Results | Where-Object { $_.Status -eq 'PERINGATAN' })
$optionalMissing = @($Results | Where-Object { -not $_.Required -and $_.Status -ne 'OK' -and $_.Status -ne 'PERINGATAN' })

Write-Host ''
Write-Host 'Keterangan "Kapan": fase penulisan di SILABUS.md (Fase 1 = 00-fondasi, Fase 4 = Bagian III Production).'
Write-Host ''
if ($failed.Count -eq 0) {
    Write-Host ("HASIL: semua pemeriksaan wajib lulus ({0} peringatan, {1} pemeriksaan non-wajib belum siap)." -f $warned.Count, $optionalMissing.Count) -ForegroundColor Green
    exit 0
} else {
    Write-Host ("HASIL: {0} pemeriksaan wajib belum lulus: {1}" -f $failed.Count, (($failed | ForEach-Object { $_.Check }) -join ', ')) -ForegroundColor Red
    Write-Host 'Perbaiki sesuai catatan di atas dan SETUP.md, lalu buka terminal baru dan jalankan skrip ini lagi.'
    exit 1
}
