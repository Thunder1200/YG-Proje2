# YG-Proje2 - Windows Yasam Dongusu Yoneticisi (Kurulum / Guncelleme / Saglik Kontrolu / Kaldirma)
# .bat baslaticilari tarafindan "-NoProfile -ExecutionPolicy Bypass" ile cagirilir.

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('install', 'update', 'doctor', 'uninstall')]
    [string]$Action,

    [switch]$DryRun,
    [switch]$NonInteractive,
    [ValidateSet('', 'clean', 'select', 'dry-run')]
    [string]$Mode = '',

    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$ExtraArgs = @()
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# UTF-8 konsol ciktisi (Turkce karakterler icin)
try {
    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
} catch {}

# .bat uzerinden gelen --dry-run / --non-interactive bayraklarini da destekle
foreach ($arg in @($ExtraArgs)) {
    if ($null -eq $arg) { continue }
    switch ($arg.ToLowerInvariant()) {
        '--dry-run'         { $DryRun = $true }
        '-dryrun'           { $DryRun = $true }
        '--non-interactive' { $NonInteractive = $true }
        '-noninteractive'   { $NonInteractive = $true }
        '--clean'           { $Mode = 'clean' }
        '--select'          { $Mode = 'select' }
    }
}

. (Join-Path $PSScriptRoot 'common.ps1')

$RepoRoot = Get-RepoRoot

function Test-TcpPortListening {
    param([int]$Port)
    try {
        $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        if ($conns) { return $true }
    } catch {
        $lines = netstat -ano 2>$null | Select-String -Pattern ":$Port\s+.*LISTENING"
        if ($lines) { return $true }
    }
    return $false
}

function Get-NodeMajorVersion {
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    if (-not $nodeCmd) { return 0 }
    try {
        $ver = (& node -p "process.versions.node.split('.')[0]" 2>$null).Trim()
        return [int]$ver
    } catch {
        return 0
    }
}

function Invoke-Doctor {
    Initialize-RunLog -ScriptName 'saglik-kontrolu.bat'
    Write-Host '=================================================='
    Write-Host ' YG-Proje2 - Sistem Saglik Kontrolu (Doctor)'
    Write-Host '=================================================='
    Write-RunLog -Level 'INFO' -Message "Calisma dizini: $RepoRoot"

    $errors = 0
    $warnings = 0

    # 1. Node.js kontrolu
    $nodeMajor = Get-NodeMajorVersion
    if ($nodeMajor -ge 18) {
        $nodeVer = (& node -v 2>$null).Trim()
        Write-StatusOk "Node.js hazir ($nodeVer, gereken: 18+)."
    } elseif ($nodeMajor -gt 0) {
        $nodeVer = (& node -v 2>$null).Trim()
        Write-HumanError `
            -What "Node.js surumu eski ($nodeVer)." `
            -Why 'Bu proje Node.js 18 veya uzerini gerektirir.' `
            -Action 'https://nodejs.org adresinden Node.js LTS surumunu yukleyin veya scripts\windows\kurulum.bat calistirin.'
        $errors++
    } else {
        Write-HumanError `
            -What 'Node.js kurulu degil.' `
            -Why 'Uygulamanin arka uc ve arayuz sunuculari Node.js ile calisir.' `
            -Action 'scripts\windows\kurulum.bat dosyasina cift tiklayin veya https://nodejs.org adresinden Node.js LTS kurun.'
        $errors++
    }

    # 2. npm kontrolu
    $npmCmd = Get-Command npm -ErrorAction SilentlyContinue
    if ($npmCmd) {
        $npmVer = (& npm -v 2>$null).Trim()
        Write-StatusOk "npm paket yoneticisi hazir (v$npmVer)."
    } else {
        Write-StatusWarn 'npm komutu bulunamadi. Node.js yeniden kurulmalidir.'
        $errors++
    }

    # 3. PostgreSQL CLI kontrolu
    $psqlPath = Find-PsqlExe
    if ($psqlPath) {
        $pgVer = (& $psqlPath --version 2>$null) -join ' '
        Write-StatusOk "PostgreSQL CLI hazir ($pgVer)."
    } else {
        Write-StatusWarn 'PostgreSQL (psql.exe) bulunamadi. Veritabani sifirlama icin PostgreSQL 13+ gerekir.'
        $warnings++
    }

    # 4. .env kontrolu
    $envPath = Join-Path $RepoRoot 'src\backend\.env'
    $envMap = Read-EnvMap
    $apiPort = 3000
    if (Test-Path -LiteralPath $envPath) {
        if ($envMap.ContainsKey('PORT') -and $envMap['PORT'] -match '^\d+$') {
            $apiPort = [int]$envMap['PORT']
        }
        $hasDbUrl = $envMap.ContainsKey('DATABASE_URL') -and -not [string]::IsNullOrWhiteSpace($envMap['DATABASE_URL'])
        $hasPgPass = $envMap.ContainsKey('PGPASSWORD') -and -not [string]::IsNullOrWhiteSpace($envMap['PGPASSWORD']) -and $envMap['PGPASSWORD'] -ne 'BURAYA_SIFRENIZI_YAZIN'
        if ($hasDbUrl -or $hasPgPass) {
            Write-StatusOk "src\backend\.env dosyasi mevcut ve veritabani ayarlari tanimli (PORT=$apiPort)."
        } else {
            Write-StatusWarn 'src\backend\.env icinde PGPASSWORD veya DATABASE_URL eksik ya da ornek degerde.'
            $warnings++
        }
        if (-not $envMap.ContainsKey('JWT_SECRET') -or [string]::IsNullOrWhiteSpace($envMap['JWT_SECRET'])) {
            Write-StatusWarn 'src\backend\.env icinde JWT_SECRET bos (gelistirme varsayilani kullanilacak).'
            $warnings++
        }
    } else {
        Write-StatusWarn 'src\backend\.env dosyasi bulunamadi. scripts\windows\kurulum.bat ile olusturabilirsiniz.'
        $warnings++
    }

    # 5. PostgreSQL canli baglanti testi (psql ve .env varsa)
    if ($psqlPath -and (Test-Path -LiteralPath $envPath)) {
        $pgHost = if ($envMap.ContainsKey('PGHOST') -and $envMap['PGHOST']) { $envMap['PGHOST'] } else { 'localhost' }
        $pgPort = if ($envMap.ContainsKey('PGPORT') -and $envMap['PGPORT']) { $envMap['PGPORT'] } else { '5432' }
        $pgUser = if ($envMap.ContainsKey('PGUSER') -and $envMap['PGUSER']) { $envMap['PGUSER'] } else { 'postgres' }
        $pgDb   = if ($envMap.ContainsKey('PGDATABASE') -and $envMap['PGDATABASE']) { $envMap['PGDATABASE'] } else { 'yg_proje2' }
        $oldPass = $env:PGPASSWORD
        $prevEap = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            if ($envMap.ContainsKey('PGPASSWORD')) { $env:PGPASSWORD = $envMap['PGPASSWORD'] }
            $null = & $psqlPath -h $pgHost -p $pgPort -U $pgUser -d $pgDb -tAc 'SELECT 1;' 2>$null
            if ($LASTEXITCODE -eq 0) {
                Write-StatusOk "PostgreSQL veritabanina ($pgDb) baglanti basarili."
            } else {
                Write-StatusWarn "PostgreSQL ($pgDb) baglantisi kurulamadi. Servisin calistigini ve .env sifresini kontrol edin."
                $warnings++
            }
        } finally {
            $ErrorActionPreference = $prevEap
            $env:PGPASSWORD = $oldPass
        }
    }

    # 6. Bagimlilik klasorleri
    $bNm = Join-Path $RepoRoot 'src\backend\node_modules'
    $fNm = Join-Path $RepoRoot 'src\frontend\node_modules'
    if (Test-Path -LiteralPath $bNm) {
        Write-StatusOk 'Backend bagimliliklari (src\backend\node_modules) hazir.'
    } else {
        Write-StatusWarn 'Backend bagimliliklari eksik. scripts\windows\kurulum.bat calistirin.'
        $warnings++
    }
    if (Test-Path -LiteralPath $fNm) {
        Write-StatusOk 'Frontend bagimliliklari (src\frontend\node_modules) hazir.'
    } else {
        Write-StatusWarn 'Frontend bagimliliklari eksik. scripts\windows\kurulum.bat calistirin.'
        $warnings++
    }

    # 7. Port kontrolu
    if (Test-TcpPortListening -Port $apiPort) {
        Write-StatusInfo "Backend portu ($apiPort) su an dinleniyor (sunucu zaten acik olabilir)."
    } else {
        Write-StatusOk "Backend portu ($apiPort) bos ve kullanima hazir."
    }
    if (Test-TcpPortListening -Port 5173) {
        Write-StatusInfo 'Frontend portu (5173) su an dinleniyor (arayuz zaten acik olabilir).'
    } else {
        Write-StatusOk 'Frontend portu (5173) bos ve kullanima hazir.'
    }

    Write-Host ''
    Write-Host '--------------------------------------------------'
    if ($errors -eq 0 -and $warnings -eq 0) {
        Write-StatusOk 'Tum saglik kontrolleri sorunsuz gecti! Uygulama calistirilmaya hazir.'
    } elseif ($errors -eq 0) {
        Write-StatusWarn "Kritik hata yok, ancak $warnings uyari bulundu. Yukaridaki onerileri inceleyin."
    } else {
        Write-Host "[HATA] $errors kritik hata ve $warnings uyari bulundu." -ForegroundColor Red
    }
    Write-Host 'Gizlilik korumali log: logs\last-run.log'
    return $errors
}

function Invoke-Install {
    Initialize-RunLog -ScriptName 'kurulum.bat'
    Write-Host '=================================================='
    Write-Host ' YG-Proje2 - Onayli ve Seffaf Kurulum Sihirbazi'
    Write-Host '=================================================='
    Write-Host ''
    Write-StatusInfo 'Sistemde halihazirda kurulu bilesenler taraniyor...'

    $missing = New-Object System.Collections.Generic.List[object]
    $totalMb = 0

    # 1. Node.js
    $nodeMajor = Get-NodeMajorVersion
    if ($nodeMajor -ge 18) {
        Write-StatusOk "Node.js zaten kurulu ($(& node -v)) - atlandi."
    } else {
        [void]$missing.Add([pscustomobject]@{
            Id          = 'nodejs'
            Name        = 'Node.js LTS (18+)'
            Description = 'Uygulamanin arka uc API sunucusunu ve web arayuzunu calistirir.'
            SizeMb      = 32
            Action      = 'winget'
        })
        $totalMb += 32
    }

    # 2. PostgreSQL
    $psqlPath = Find-PsqlExe
    if ($psqlPath) {
        Write-StatusOk 'PostgreSQL zaten kurulu - atlandi.'
    } else {
        [void]$missing.Add([pscustomobject]@{
            Id          = 'postgres'
            Name        = 'PostgreSQL 16 Veritabani'
            Description = 'Ogrenci, firma, staj ve yetkinlik verilerini guvenle saklar.'
            SizeMb      = 260
            Action      = 'winget'
        })
        $totalMb += 260
    }

    # 3. Backend node_modules
    $bNm = Join-Path $RepoRoot 'src\backend\node_modules'
    if (Test-Path -LiteralPath $bNm) {
        Write-StatusOk 'Backend kutuphaneleri zaten kurulu - atlandi.'
    } else {
        [void]$missing.Add([pscustomobject]@{
            Id          = 'backend-deps'
            Name        = 'Backend Paketleri (src\backend\node_modules)'
            Description = 'Express API sunucusu ve PostgreSQL baglanti suruculerini yukler.'
            SizeMb      = 14
            Action      = 'npm-ci'
        })
        $totalMb += 14
    }

    # 4. Frontend node_modules
    $fNm = Join-Path $RepoRoot 'src\frontend\node_modules'
    if (Test-Path -LiteralPath $fNm) {
        Write-StatusOk 'Frontend kutuphaneleri zaten kurulu - atlandi.'
    } else {
        [void]$missing.Add([pscustomobject]@{
            Id          = 'frontend-deps'
            Name        = 'Frontend Paketleri (src\frontend\node_modules)'
            Description = 'Vue 3 web arayuzunu ve Vite gelistirme sunucusunu yukler.'
            SizeMb      = 48
            Action      = 'npm-ci'
        })
        $totalMb += 48
    }

    # 5. .env dosyasi
    $envPath = Join-Path $RepoRoot 'src\backend\.env'
    if (Test-Path -LiteralPath $envPath) {
        Write-StatusOk 'src\backend\.env ayar dosyasi zaten mevcut - atlandi.'
    } else {
        [void]$missing.Add([pscustomobject]@{
            Id          = 'env-file'
            Name        = 'Ayar Dosyasi (src\backend\.env)'
            Description = 'Veritabani baglanti bilgilerini ve sunucu port ayarini tutar.'
            SizeMb      = 0
            Action      = 'copy'
        })
    }

    Write-Host ''
    if ($missing.Count -eq 0) {
        Write-StatusOk 'Tum gerekli bilesenler zaten kurulu! Indirilecek herhangi bir paket yok.'
        Write-Host ''
        $docCode = Invoke-Doctor
        return $docCode
    }

    Write-Host 'Kurulacak / indirilecek eksik bilesenler:' -ForegroundColor Yellow
    Write-Host '--------------------------------------------------'
    $idx = 1
    foreach ($item in $missing) {
        $sizeLabel = if ($item.SizeMb -gt 0) { "~$($item.SizeMb) MB" } else { 'Yerel kopya (0 MB)' }
        Write-Host ("  {0}. {1} [{2}]" -f $idx, $item.Name, $sizeLabel)
        Write-Host ("     Ne ise yarar? {0}" -f $item.Description)
        $idx++
    }
    Write-Host '--------------------------------------------------'
    Write-Host ("Tahmini toplam indirme boyutu: ~{0} MB" -f $totalMb) -ForegroundColor Cyan
    Write-Host ''

    if ($DryRun) {
        Write-StatusInfo 'Onizleme (--dry-run) modu aktif: hicbir indirme veya kurulum yapilmadi.'
        return 0
    }

    if (-not (Read-ConfirmYN -Prompt 'Yukaridaki bilesenlerin indirilip kurulmasini onayliyor musunuz?' -NonInteractive:$NonInteractive)) {
        Write-StatusWarn 'Kurulum kullanici tarafindan iptal edildi. Hicbir dosya indirilmedi.'
        return 0
    }

    $totalSteps = $missing.Count
    $step = 0
    try {
        foreach ($item in $missing) {
            $step++
            Write-ProgressBar -Current $step -Total $totalSteps -Label $item.Name

            switch ($item.Id) {
                'nodejs' {
                    $winget = Get-Command winget -ErrorAction SilentlyContinue
                    if ($winget) {
                        & winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
                        if ($LASTEXITCODE -ne 0) { throw 'Node.js winget kurulumu basarisiz oldu.' }
                    } else {
                        Write-HumanError `
                            -What 'Node.js otomatik kurulamadi (winget bulunamadi).' `
                            -Why 'Sistemde Windows Paket Yoneticisi (winget) kurulu degil.' `
                            -Action 'https://nodejs.org adresinden Node.js LTS indirip kurun, sonra kurulum.bat dosyasini yeniden calistirin.'
                        return 1
                    }
                }
                'postgres' {
                    $winget = Get-Command winget -ErrorAction SilentlyContinue
                    if ($winget) {
                        & winget install -e --id PostgreSQL.PostgreSQL.16 --accept-package-agreements --accept-source-agreements
                        if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL winget kurulumu basarisiz oldu.' }
                    } else {
                        Write-HumanError `
                            -What 'PostgreSQL otomatik kurulamadi (winget bulunamadi).' `
                            -Why 'Sistemde Windows Paket Yoneticisi (winget) kurulu degil.' `
                            -Action 'https://www.postgresql.org/download/windows/ adresinden PostgreSQL kurun, sonra kurulum.bat dosyasini yeniden calistirin.'
                        return 1
                    }
                }
                'backend-deps' {
                    Register-RollbackPath $bNm
                    Push-Location (Join-Path $RepoRoot 'src\backend')
                    try {
                        & npm ci --no-audit --no-fund
                        if ($LASTEXITCODE -ne 0) { throw 'Backend npm ci basarisiz oldu.' }
                    } finally {
                        Pop-Location
                    }
                    Add-InstallManifestItem -Type 'directory' -RelPath 'src/backend/node_modules' -Description 'Backend npm paketleri'
                }
                'frontend-deps' {
                    Register-RollbackPath $fNm
                    Push-Location (Join-Path $RepoRoot 'src\frontend')
                    try {
                        & npm ci --no-audit --no-fund
                        if ($LASTEXITCODE -ne 0) { throw 'Frontend npm ci basarisiz oldu.' }
                    } finally {
                        Pop-Location
                    }
                    Add-InstallManifestItem -Type 'directory' -RelPath 'src/frontend/node_modules' -Description 'Frontend npm paketleri'
                }
                'env-file' {
                    $examplePath = Join-Path $RepoRoot 'src\backend\.env.example'
                    if (Test-Path -LiteralPath $examplePath) {
                        Register-RollbackPath $envPath
                        Copy-Item -LiteralPath $examplePath -Destination $envPath
                        Add-InstallManifestItem -Type 'file' -RelPath 'src/backend/.env' -Description 'Ornekten olusturulan ortam ayar dosyasi'
                        Write-StatusWarn 'src\backend\.env olusturuldu. Lutfen PGPASSWORD alanina PostgreSQL sifrenizi yazin.'
                    }
                }
            }
        }
        $script:RollbackItems.Clear()
    } catch {
        Invoke-Rollback
        Write-HumanError `
            -What 'Kurulum sirasinda bir hata olustu.' `
            -Why "$($_.Exception.Message)" `
            -Action 'Internet baglantinizi ve yukaridaki adimi kontrol edip scripts\windows\kurulum.bat dosyasini tekrar calistirin.'
        return 1
    }

    Write-Host ''
    Write-StatusOk 'Kurulum adimlari tamamlandi! Son sistem kontrolu yapiliyor...'
    Write-Host ''
    $docCode = Invoke-Doctor
    return $docCode
}

function Invoke-Update {
    Initialize-RunLog -ScriptName 'guncelle.bat'
    Write-Host '=================================================='
    Write-Host ' YG-Proje2 - Guvenli Guncelleme'
    Write-Host '=================================================='

    $gitCmd = Get-Command git -ErrorAction SilentlyContinue
    if (-not $gitCmd) {
        Write-HumanError `
            -What 'Git bulunamadi.' `
            -Why 'Proje guncellemelerini cekmek icin Git kurulu olmalidir.' `
            -Action 'https://git-scm.com/download/win adresinden Git kurup tekrar deneyin.'
        return 1
    }

    Push-Location $RepoRoot
    try {
        # 1. Yerel degisiklik / cakisma kontrolu
        $status = (& git status --porcelain 2>$null)
        if ($status) {
            Write-HumanError `
                -What 'Yerel kaydedilmemis degisiklikler bulundu; guncelleme guvenlik icin durduruldu.' `
                -Why 'Uzerine yazma ve veri kaybini onlemek icin yerel degisiklik varken otomatik cekme yapilmaz.' `
                -Action 'Degisikliklerinizi kaydedin (git stash veya git commit) ve guncelle.bat dosyasini yeniden calistirin. (.env ve veritabaniniz her zaman korunur.)'
            return 1
        }

        Write-ProgressBar -Current 1 -Total 4 -Label 'Uzak depo kontrol ediliyor (git fetch)'
        if ($DryRun) {
            Write-StatusInfo 'Onizleme (--dry-run) modu aktif: git pull yapilmadan cikiliyor.'
            return 0
        }

        $oldHead = (& git rev-parse HEAD 2>$null).Trim()
        $prevEap = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            & git fetch --quiet 2>$null
        } finally {
            $ErrorActionPreference = $prevEap
        }
        if ($LASTEXITCODE -ne 0) {
            Write-HumanError `
                -What 'Uzak sunucuya baglanilamadi.' `
                -Why 'Internet baglantisi yok veya GitHub erisimi engellenmis olabilir.' `
                -Action 'Internet baglantinizi kontrol edip tekrar deneyin.'
            return 1
        }

        Write-ProgressBar -Current 2 -Total 4 -Label 'Guncellemeler indiriliyor (git pull --ff-only)'
        $prevEap = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            & git pull --ff-only
        } finally {
            $ErrorActionPreference = $prevEap
        }
        if ($LASTEXITCODE -ne 0) {
            Write-HumanError `
                -What 'Guncelleme otomatik birlestirilemedi.' `
                -Why 'Yerel dal ile uzak dal arasinda catisma (divergence) bulunuyor.' `
                -Action 'Kendi verileriniz (.env ve veritabani) guvendedir. Gelistirici terminalinden git status ve git pull --rebase ile cakismayi cozun.'
            return 1
        }

        $newHead = (& git rev-parse HEAD 2>$null).Trim()
        if ($oldHead -eq $newHead) {
            Write-StatusOk 'Proje zaten en guncel surumde!'
        } else {
            Write-StatusOk "Proje basariyla guncellendi ($($oldHead.Substring(0,7)) -> $($newHead.Substring(0,7)))."
            $changed = & git diff --name-only "$oldHead..$newHead" 2>$null
            $backendChanged = $changed -contains 'src/backend/package-lock.json'
            $frontendChanged = $changed -contains 'src/frontend/package-lock.json'

            Write-ProgressBar -Current 3 -Total 4 -Label 'Degisen paketler kontrol ediliyor'
            if ($backendChanged -or $frontendChanged) {
                Write-StatusInfo 'Bagimlilik listelerinde guncelleme tespit edildi.'
                if (Read-ConfirmYN -Prompt 'Degisen paketleri guncellemek (npm ci) ister misiniz?' -NonInteractive:$NonInteractive) {
                    if ($backendChanged) {
                        Push-Location (Join-Path $RepoRoot 'src\backend')
                        try { & npm ci --no-audit --no-fund } finally { Pop-Location }
                    }
                    if ($frontendChanged) {
                        Push-Location (Join-Path $RepoRoot 'src\frontend')
                        try { & npm ci --no-audit --no-fund } finally { Pop-Location }
                    }
                }
            }
        }
    } finally {
        Pop-Location
    }

    Write-ProgressBar -Current 4 -Total 4 -Label 'Guncelleme sonrasi saglik kontrolu'
    $docCode = Invoke-Doctor
    return $docCode
}

function Invoke-Uninstall {
    Initialize-RunLog -ScriptName 'kaldir.bat'
    Write-Host '=================================================='
    Write-Host ' YG-Proje2 - Guvenli Kaldirma (Uninstall)'
    Write-Host '=================================================='
    Write-Host 'Not: Proje kaynak kodlariniz, veritabaniniz ve sisteminizdeki'
    Write-Host 'diger programlar (Node.js, PostgreSQL) kesinlikle silinmez.'
    Write-Host ''

    $manifest = Get-InstallManifest
    $candidates = New-Object System.Collections.Generic.List[object]

    foreach ($it in @($manifest.items)) {
        if ($null -eq $it -or [string]::IsNullOrWhiteSpace($it.path)) { continue }
        $full = Join-Path $RepoRoot ($it.path.Replace('/', '\'))
        [void]$candidates.Add([pscustomobject]@{
            RelPath     = $it.path
            FullPath    = $full
            Description = $it.description
            FromManifest = $true
            Exists      = (Test-Path -LiteralPath $full)
        })
    }

    # Manifest bos ise mevcut proje cikti klasorlerini sadece bilgi amacli listele
    $defaultProjectArtifacts = @(
        @{ Path = 'src/backend/node_modules'; Desc = 'Backend yuklu paketleri (~14 MB)' },
        @{ Path = 'src/frontend/node_modules'; Desc = 'Frontend yuklu paketleri (~48 MB)' },
        @{ Path = 'src/frontend/dist'; Desc = 'Uretim derleme ciktilari' },
        @{ Path = 'logs'; Desc = 'Calisma log klasoru' }
    )
    if ($candidates.Count -eq 0) {
        foreach ($art in $defaultProjectArtifacts) {
            $full = Join-Path $RepoRoot ($art.Path.Replace('/', '\'))
            if (Test-Path -LiteralPath $full) {
                [void]$candidates.Add([pscustomobject]@{
                    RelPath      = $art.Path
                    FullPath     = $full
                    Description  = $art.Desc
                    FromManifest = $false
                    Exists       = $true
                })
            }
        }
    }

    $effectiveMode = $Mode
    if ($DryRun) { $effectiveMode = 'dry-run' }

    if ([string]::IsNullOrWhiteSpace($effectiveMode)) {
        if ($NonInteractive) {
            $effectiveMode = 'dry-run'
        } else {
            Write-Host 'Kaldirma secenekleri:'
            Write-Host '  1) Bu projeden once olmayan her seyi temizle (kurulum manifestindeki ogeler)'
            Write-Host '  2) Tek tek secerek sil'
            Write-Host '  3) Onizleme (Dry-Run - hicbir sey silinmez)'
            Write-Host '  0) Iptal'
            $choice = Read-Host 'Seciminiz (1/2/3/0)'
            switch ($choice) {
                '1' { $effectiveMode = 'clean' }
                '2' { $effectiveMode = 'select' }
                '3' { $effectiveMode = 'dry-run' }
                default {
                    Write-StatusInfo 'Kaldirma iptal edildi.'
                    return 0
                }
            }
        }
    }

    if ($candidates.Count -eq 0) {
        Write-StatusOk 'Temizlenecek proje kurulum artigi bulunamadi.'
        return 0
    }

    if ($effectiveMode -eq 'dry-run') {
        Write-StatusInfo 'ONIZLEME (Dry-Run) - Hicbir dosya silinmeyecek:'
        foreach ($c in $candidates) {
            $safe = Assert-SafeDeletePath $c.FullPath
            $state = if ($c.Exists) { 'MEVCUT' } else { 'YOK' }
            $srcTag = if ($c.FromManifest) { 'manifest' } else { 'proje-cikti' }
            $guardTag = if ($safe) { 'GUVENLI' } else { 'ENGELLENDI' }
            Write-Host ("  - {0} [{1} | {2} | {3}] - {4}" -f $c.RelPath, $state, $srcTag, $guardTag, $c.Description)
        }
        Write-RunLog -Level 'INFO' -Message "Uninstall dry-run tamamlandi ($($candidates.Count) oge incelendi)."
        return 0
    }

    if ($effectiveMode -eq 'clean') {
        $toRemove = @($candidates | Where-Object { $_.Exists })
        Write-Host 'Silinecek ogeler:' -ForegroundColor Yellow
        foreach ($c in $toRemove) { Write-Host "  - $($c.RelPath) ($($c.Description))" }
        if (-not (Read-ConfirmYN -Prompt 'Bu ogelerin silinmesini onayliyor musunuz?' -NonInteractive:$NonInteractive)) {
            Write-StatusWarn 'Kaldirma iptal edildi.'
            return 0
        }
        foreach ($c in $toRemove) {
            if (-not (Assert-SafeDeletePath $c.FullPath)) {
                Write-StatusWarn "Guvenlik korumasi nedeniyle atlandi: $($c.RelPath)"
                continue
            }
            Remove-Item -LiteralPath $c.FullPath -Recurse -Force
            Write-StatusOk "Silindi: $($c.RelPath)"
        }
        if ((Test-Path -LiteralPath $script:ManifestFile) -and (Assert-SafeDeletePath $script:ManifestFile)) {
            Remove-Item -LiteralPath $script:ManifestFile -Force
        }
        Write-StatusOk 'Temizleme tamamlandi.'
        return 0
    }

    if ($effectiveMode -eq 'select') {
        foreach ($c in $candidates) {
            if (-not $c.Exists) { continue }
            if (-not (Assert-SafeDeletePath $c.FullPath)) {
                Write-StatusWarn "Guvenlik korumasi nedeniyle atlandi: $($c.RelPath)"
                continue
            }
            if (Read-ConfirmYN -Prompt "Silinsin mi? $($c.RelPath) ($($c.Description))" -NonInteractive:$NonInteractive) {
                Remove-Item -LiteralPath $c.FullPath -Recurse -Force
                Write-StatusOk "Silindi: $($c.RelPath)"
            } else {
                Write-StatusInfo "Korundu: $($c.RelPath)"
            }
        }
        Write-StatusOk 'Secimli temizleme tamamlandi.'
        return 0
    }

    return 0
}

$exitCode = 0
switch ($Action) {
    'install'   { $exitCode = Invoke-Install }
    'update'    { $exitCode = Invoke-Update }
    'doctor'    { $exitCode = Invoke-Doctor }
    'uninstall' { $exitCode = Invoke-Uninstall }
}
exit $exitCode
