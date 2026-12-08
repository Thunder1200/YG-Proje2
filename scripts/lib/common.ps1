# YG-Proje2 - Ortak Windows PowerShell Yardimci Kutuphanesi (PowerShell 5.1+ / 7+)
# Sabit yol icermez; gizlilik korumali log, ilerleme cubugu, onay ve yol koruma saglar.

Set-StrictMode -Version Latest

$script:RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$script:LogDir = Join-Path $script:RepoRoot 'logs'
$script:LogFile = Join-Path $script:LogDir 'last-run.log'
$script:ManifestFile = Join-Path $script:RepoRoot '.install-manifest.json'
$script:RollbackItems = New-Object System.Collections.Generic.List[string]

function Get-RepoRoot {
    return $script:RepoRoot
}

function Read-EnvMap {
    $map = @{}
    $envPath = Join-Path $script:RepoRoot 'src\backend\.env'
    if (-not (Test-Path -LiteralPath $envPath)) {
        return $map
    }
    foreach ($rawLine in (Get-Content -LiteralPath $envPath -Encoding UTF8)) {
        $line = $rawLine.Trim()
        if ([string]::IsNullOrWhiteSpace($line) -or $line.StartsWith('#')) { continue }
        $idx = $line.IndexOf('=')
        if ($idx -lt 1) { continue }
        $k = $line.Substring(0, $idx).Trim()
        $v = $line.Substring($idx + 1).Trim()
        if (($v.StartsWith('"') -and $v.EndsWith('"')) -or ($v.StartsWith("'") -and $v.EndsWith("'"))) {
            if ($v.Length -ge 2) { $v = $v.Substring(1, $v.Length - 2) }
        }
        $map[$k] = $v
    }
    return $map
}

function Protect-LogText {
    param([AllowEmptyString()][string]$Text = '')
    if ([string]::IsNullOrEmpty($Text)) { return '' }

    $out = $Text
    $envMap = Read-EnvMap
    $secrets = @()
    if ($env:PGPASSWORD) { $secrets += $env:PGPASSWORD }
    if ($env:JWT_SECRET) { $secrets += $env:JWT_SECRET }
    if ($envMap.ContainsKey('PGPASSWORD') -and $envMap['PGPASSWORD']) { $secrets += $envMap['PGPASSWORD'] }
    if ($envMap.ContainsKey('JWT_SECRET') -and $envMap['JWT_SECRET']) { $secrets += $envMap['JWT_SECRET'] }

    foreach ($sec in $secrets) {
        if ($sec.Length -ge 3) {
            $out = $out.Replace($sec, '[REDACTED]')
        }
    }

    if ($env:USERPROFILE -and $env:USERPROFILE.Length -ge 3) {
        $out = $out.Replace($env:USERPROFILE, '<HOME>')
        $out = $out.Replace($env:USERPROFILE.Replace('\', '/'), '<HOME>')
    }
    if ($env:COMPUTERNAME -and $env:COMPUTERNAME.Length -ge 2) {
        $out = [regex]::Replace($out, [regex]::Escape($env:COMPUTERNAME), '<HOST>', 'IgnoreCase')
    }
    if ($env:USERNAME -and $env:USERNAME.Length -ge 2) {
        $out = [regex]::Replace($out, [regex]::Escape($env:USERNAME), '<USER>', 'IgnoreCase')
    }

    $out = [regex]::Replace($out, '[A-Za-z]:\\Users\\[^\\\s"''`]+', '<HOME>')
    $out = [regex]::Replace($out, '[A-Za-z]:/Users/[^/\s"''`]+', '<HOME>')
    $out = [regex]::Replace($out, '/Users/[^/\s"''`]+', '<HOME>')
    $out = [regex]::Replace($out, '/home/[^/\s"''`]+', '<HOME>')
    $out = [regex]::Replace($out, '(?i)(PGPASSWORD|JWT_SECRET|DATABASE_URL)\s*=\s*\S+', '$1=[REDACTED]')
    $out = [regex]::Replace($out, '(?i)(postgres(?:ql)?://[^:@/\s]+:)[^@/\s]+@', '$1[REDACTED]@')
    return $out
}

function Initialize-RunLog {
    param([string]$ScriptName = 'yg-proje2')
    if (-not (Test-Path -LiteralPath $script:LogDir)) {
        New-Item -ItemType Directory -Path $script:LogDir -Force | Out-Null
    }
    $utcNow = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
    $header = @(
        '=================================================='
        "YG-Proje2 Log | Script: $ScriptName"
        "Zaman (UTC): $utcNow | Sistem: Windows (PowerShell $($PSVersionTable.PSVersion))"
        'Gizlilik: Kullanici adi, ev dizini, cihaz adi ve parolalar maskelenmistir.'
        '=================================================='
    ) -join "`r`n"
    [System.IO.File]::WriteAllText($script:LogFile, $header + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
}

function Write-RunLog {
    param(
        [string]$Level = 'INFO',
        [string]$Message = ''
    )
    if (-not (Test-Path -LiteralPath $script:LogDir)) {
        New-Item -ItemType Directory -Path $script:LogDir -Force | Out-Null
    }
    $safe = Protect-LogText $Message
    $line = "[$Level] $safe`r`n"
    [System.IO.File]::AppendAllText($script:LogFile, $line, (New-Object System.Text.UTF8Encoding($false)))
}

function Write-StatusInfo {
    param([string]$Message)
    Write-Host "[BILGI] $Message" -ForegroundColor Cyan
    Write-RunLog -Level 'INFO' -Message $Message
}

function Write-StatusOk {
    param([string]$Message)
    Write-Host "[TAMAM] $Message" -ForegroundColor Green
    Write-RunLog -Level 'OK' -Message $Message
}

function Write-StatusWarn {
    param([string]$Message)
    Write-Host "[UYARI] $Message" -ForegroundColor Yellow
    Write-RunLog -Level 'WARN' -Message $Message
}

function Write-HumanError {
    param(
        [string]$What,
        [string]$Why,
        [string]$Action
    )
    Write-Host ''
    Write-Host '==================================================' -ForegroundColor Red
    Write-Host '[HATA] Islem Tamamlanamadi' -ForegroundColor Red
    Write-Host '==================================================' -ForegroundColor Red
    Write-Host "Ne oldu:             $What"
    Write-Host "Neden oldu:          $Why"
    Write-Host "Simdi ne yapmalisin: $Action"
    Write-Host 'Detayli kayit (gizlilik korumali): logs\last-run.log'
    Write-Host ''
    Write-RunLog -Level 'ERROR' -Message "Ne oldu: $What | Neden: $Why | Cozum: $Action"
}

function Write-ProgressBar {
    param(
        [int]$Current,
        [int]$Total,
        [string]$Label
    )
    $width = 24
    $pct = if ($Total -gt 0) { [math]::Min(100, [math]::Floor(($Current * 100) / $Total)) } else { 0 }
    $filled = [math]::Floor(($pct * $width) / 100)
    $empty = $width - $filled
    $bar = ('#' * $filled) + ('-' * $empty)
    $pctText = $pct.ToString().PadLeft(3, ' ')
    Write-Host "[$bar] $pctText% - $Label" -ForegroundColor DarkCyan
    Write-RunLog -Level 'PROGRESS' -Message "$pct% - $Label"
}

function Read-ConfirmYN {
    param(
        [string]$Prompt,
        [switch]$NonInteractive
    )
    if ($NonInteractive) {
        Write-StatusWarn "Etkilesimsiz mod aktif; onay gerektiren adim atlandi: $Prompt"
        return $false
    }
    $ans = Read-Host "$Prompt [E/H] (varsayilan: H)"
    if ($null -eq $ans) { return $false }
    $trimmed = $ans.Trim().ToLowerInvariant()
    return ($trimmed -in @('e', 'evet', 'y', 'yes'))
}

function Find-PsqlExe {
    $cmd = Get-Command psql -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }

    $bases = @()
    if ($env:ProgramFiles) { $bases += $env:ProgramFiles }
    $pf86 = [Environment]::GetEnvironmentVariable('ProgramFiles(x86)')
    if ($pf86) { $bases += $pf86 }

    foreach ($base in $bases) {
        foreach ($ver in @(19, 18, 17, 16, 15, 14, 13)) {
            $candidate = Join-Path $base "PostgreSQL\$ver\bin\psql.exe"
            if (Test-Path -LiteralPath $candidate) {
                return $candidate
            }
        }
    }
    return $null
}

function Assert-SafeDeletePath {
    param([string]$TargetPath)
    if ([string]::IsNullOrWhiteSpace($TargetPath)) { return $false }
    $full = if ([System.IO.Path]::IsPathRooted($TargetPath)) {
        [System.IO.Path]::GetFullPath($TargetPath)
    } else {
        [System.IO.Path]::GetFullPath((Join-Path $script:RepoRoot $TargetPath))
    }

    $rootFull = [System.IO.Path]::GetFullPath($script:RepoRoot)
    if ($full -ieq $rootFull) { return $false }

    $allowed = @(
        [System.IO.Path]::GetFullPath((Join-Path $rootFull 'src\backend\node_modules')),
        [System.IO.Path]::GetFullPath((Join-Path $rootFull 'src\frontend\node_modules')),
        [System.IO.Path]::GetFullPath((Join-Path $rootFull 'src\frontend\dist')),
        [System.IO.Path]::GetFullPath((Join-Path $rootFull 'src\backend\.env')),
        [System.IO.Path]::GetFullPath((Join-Path $rootFull 'logs')),
        [System.IO.Path]::GetFullPath((Join-Path $rootFull 'logs\last-run.log')),
        [System.IO.Path]::GetFullPath((Join-Path $rootFull '.install-manifest.json')),
        [System.IO.Path]::GetFullPath((Join-Path $rootFull 'tmp')),
        [System.IO.Path]::GetFullPath((Join-Path $rootFull 'temp'))
    )

    foreach ($a in $allowed) {
        if ($full -ieq $a) { return $true }
    }
    return $false
}

function Register-RollbackPath {
    param([string]$Path)
    if (-not [string]::IsNullOrWhiteSpace($Path)) {
        [void]$script:RollbackItems.Add($Path)
    }
}

function Invoke-Rollback {
    if ($script:RollbackItems.Count -eq 0) { return }
    Write-StatusWarn 'Islem kesintiye ugradi; yarim kalan gecici dosyalar temizleniyor...'
    foreach ($item in $script:RollbackItems) {
        if ((Assert-SafeDeletePath $item) -and (Test-Path -LiteralPath $item)) {
            Remove-Item -LiteralPath $item -Recurse -Force -ErrorAction SilentlyContinue
            Write-StatusInfo "Geri alindi (temizlendi): $item"
        }
    }
    $script:RollbackItems.Clear()
}

function Get-InstallManifest {
    if (-not (Test-Path -LiteralPath $script:ManifestFile)) {
        return [pscustomobject]@{
            schemaVersion = 1
            project       = 'YG-Proje2'
            updatedAt     = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
            items         = @()
        }
    }
    try {
        $raw = Get-Content -LiteralPath $script:ManifestFile -Raw -Encoding UTF8
        $obj = $raw | ConvertFrom-Json
        if ($null -eq $obj.items) { $obj | Add-Member -NotePropertyName items -NotePropertyValue @() -Force }
        return $obj
    } catch {
        return [pscustomobject]@{
            schemaVersion = 1
            project       = 'YG-Proje2'
            updatedAt     = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
            items         = @()
        }
    }
}

function Save-InstallManifest {
    param($Manifest)
    $Manifest.updatedAt = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
    $json = $Manifest | ConvertTo-Json -Depth 5
    [System.IO.File]::WriteAllText($script:ManifestFile, $json + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
}

function Add-InstallManifestItem {
    param(
        [string]$Type,
        [string]$RelPath,
        [string]$Description
    )
    $m = Get-InstallManifest
    $list = New-Object System.Collections.Generic.List[object]
    $exists = $false
    foreach ($it in @($m.items)) {
        if ($null -eq $it) { continue }
        [void]$list.Add($it)
        if ($it.path -eq $RelPath) { $exists = $true }
    }
    if (-not $exists) {
        [void]$list.Add([pscustomobject]@{
            type        = $Type
            path        = $RelPath
            description = $Description
            createdAt   = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
        })
    }
    $m.items = @($list.ToArray())
    Save-InstallManifest $m
}
