# Run with Windows PowerShell. No Overleaf credentials or browser sessions are needed.
param(
    [switch]$Setup, [switch]$Start, [switch]$Watch, [switch]$Status, [switch]$Stop,
    [switch]$Rotate, [string]$Reference
)
$ErrorActionPreference = 'Stop'
# npm can inherit PowerShell 7 module paths when launching Windows PowerShell 5.1.
Import-Module (Join-Path $PSHOME 'Modules\Microsoft.PowerShell.Security\Microsoft.PowerShell.Security.psd1')
$homeDir = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'AdityaResume'
$settingsFile = Join-Path $homeDir 'settings.json'
$installed = Join-Path $homeDir 'resume.ps1'
$startupLink = Join-Path ([Environment]::GetFolderPath('Startup')) 'AdityaResume.lnk'
$logFile = Join-Path $homeDir 'status.log'
$enabled = Join-Path $homeDir 'enabled'
$lockFile = Join-Path $homeDir 'watch.lock'

function Get-OverleafProject([string]$Path) {
    # Chrome puts the original URL in this NTFS stream. Fail closed on missing metadata.
    $lines = Get-Content -LiteralPath $Path -Stream Zone.Identifier -ErrorAction SilentlyContinue
    foreach ($line in $lines) {
        if ($line -cmatch '^HostUrl=https://www\.overleaf\.com/download/project/([a-f0-9]{24})/build/[^/]+/output/output\.pdf(?:\?|$)') {
            return $Matches[1]
        }
    }
}

function Get-ResumeHash([byte[]]$Bytes) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($Bytes)).Replace('-', '').ToLowerInvariant() }
    finally { $sha.Dispose() }
}

function Get-ResumeToken($Config) {
    $secure = ConvertTo-SecureString -String $Config.encryptedToken
    return [Net.NetworkCredential]::new('', $secure).Password
}

function Write-ResumeStatus([string]$Message) {
    $line = "$(Get-Date -Format s) $Message"
    Write-Host $line
    Add-Content -LiteralPath $logFile -Value $line
}

function Get-ResumeDownloads($Config, [long]$After) {
    Get-ChildItem -LiteralPath $Config.folder -Filter 'Aditya_Kumar_cv*.pdf' -File |
        Where-Object {
            $_.Name -match '^Aditya_Kumar_cv(?: \(\d+\))?\.pdf$' -and
            $_.LastWriteTimeUtc.Ticks -gt $After -and
            -not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint)
        } | Sort-Object LastWriteTimeUtc -Descending
}

function Get-ResumeCandidate($Config, [long]$After) {
    foreach ($file in (Get-ResumeDownloads $Config $After)) {
        if ((Get-OverleafProject $file.FullName) -eq $Config.project) { return $file }
    }
}

function Send-ResumePdf([byte[]]$Bytes, [string]$Token) {
    $response = Invoke-RestMethod -Method Put -Uri 'https://adityakr1108.tech/resume' `
        -ContentType 'application/pdf' -Body $Bytes -Headers @{ Authorization = "Bearer $Token" } `
        -MaximumRedirection 0 -TimeoutSec 40 -UserAgent 'AdityaResume/1.0'
    if ($response.ok -ne $true) { throw 'Unexpected response' }
}

function Sync-ResumePdf($Config, $State) {
    $file = Get-ResumeCandidate $Config $State.after
    if (!$file -or $file.LastWriteTimeUtc -gt [DateTime]::UtcNow.AddSeconds(-3)) { return }
    if ($file.Length -lt 10 -or $file.Length -gt 5MB) { throw 'Invalid size' }
    $bytes = [IO.File]::ReadAllBytes($file.FullName)
    if ($bytes.Length -ne $file.Length -or (Get-OverleafProject $file.FullName) -ne $Config.project) { return }
    $hash = Get-ResumeHash $bytes
    if ($hash -ne $State.hash) {
        Send-ResumePdf $bytes (Get-ResumeToken $Config)
        Write-ResumeStatus "Published $($file.Name) to https://adityakr1108.tech/resume"
    } else {
        Write-ResumeStatus 'Identical PDF. No upload needed.'
    }
    $State.hash = $hash
    $State.after = $file.LastWriteTimeUtc.Ticks
}

function Test-ResumeRunning {
    if (!(Test-Path -LiteralPath $lockFile)) { return $false }
    try {
        [IO.File]::Open($lockFile, 'Open', 'ReadWrite', 'None').Dispose()
        return $false
    } catch [IO.IOException] { return $true }
}

if ($MyInvocation.InvocationName -eq '.') { return } # Allow the tests to load the functions.
if ($Status) {
    Write-Host "Running: $(Test-ResumeRunning) | Start at login: $(Test-Path -LiteralPath $startupLink)"
    if (Test-Path -LiteralPath $logFile) { Get-Content -LiteralPath $logFile -Tail 6 }
    if (Test-Path -LiteralPath $settingsFile) {
        $config = Get-Content -Raw -LiteralPath $settingsFile | ConvertFrom-Json
        $latest = Get-ResumeDownloads $config $config.after | Select-Object -First 1
        if ($latest) {
            $project = Get-OverleafProject $latest.FullName
            if (!$project) {
                Write-Host "Skipped $($latest.Name). Windows did not provide a recognized Overleaf project ID."
            } elseif ($project -ne $config.project) {
                Write-Host "Skipped $($latest.Name). This download belongs to another Overleaf project."
            } else {
                Write-Host "Pending: $($latest.Name)."
            }
        }
    }
    return
}
if ($Stop) {
    foreach ($item in @($enabled, $startupLink)) {
        if (Test-Path -LiteralPath $item) { Remove-Item -LiteralPath $item }
    }
    Write-Host 'Automatic startup disabled. The watcher will stop after any pending upload.'
    return
}
if ($Setup) {
    if (Test-ResumeRunning) { throw 'Run npm run resume:stop first, then wait for it to stop.' }
    if (!$Reference) { $Reference = Join-Path $env:USERPROFILE 'Downloads\Aditya_Kumar_cv (1).pdf' }
    $file = Get-Item -LiteralPath $Reference
    $project = Get-OverleafProject $file.FullName
    if (!$project -or $file.Name -notmatch '^Aditya_Kumar_cv(?: \(\d+\))?\.pdf$') {
        throw 'Select an original Aditya_Kumar_cv PDF downloaded from Overleaf in Chrome. See RESUME.md.'
    }
    New-Item -ItemType Directory -Path $homeDir -Force | Out-Null
    if ((Test-Path -LiteralPath $settingsFile) -and !$Rotate) {
        $token = Get-ResumeToken (Get-Content -Raw -LiteralPath $settingsFile | ConvertFrom-Json)
    } else {
        $random = [Security.Cryptography.RandomNumberGenerator]::Create()
        $buffer = [byte[]]::new(32)
        try { $random.GetBytes($buffer) } finally { $random.Dispose() }
        $token = [BitConverter]::ToString($buffer).Replace('-', '').ToLowerInvariant()
    }
    $config = @{
        folder = $file.DirectoryName
        project = $project
        encryptedToken = ConvertFrom-SecureString (ConvertTo-SecureString $token -AsPlainText -Force)
        after = [DateTime]::UtcNow.Ticks
        hash = ''
    }
    $config | ConvertTo-Json | Set-Content -LiteralPath $settingsFile -Encoding UTF8
    Copy-Item -LiteralPath $PSCommandPath -Destination $installed -Force
    Write-Host "Pinned the Overleaf project from $($file.Name). Existing downloads will be ignored."
    Write-Host 'Cloudflare Pages production secret RESUME_TOKEN_SHA256 (paste only the next line):'
    Write-Host (Get-ResumeHash ([Text.Encoding]::UTF8.GetBytes($token)))
    Write-Host 'After deployment run npm run resume:start and download a new PDF from Overleaf.'
    return
}
if (!(Test-Path -LiteralPath $settingsFile)) { throw 'Run npm run resume:setup first.' }
if ($Start) {
    if (Test-ResumeRunning) { Write-Host 'Already running.'; return }
    $exe = Join-Path $PSHOME 'powershell.exe'
    $arguments = "-NoProfile -NonInteractive -WindowStyle Hidden -File ""$installed"" -Watch"
    if ((Read-Host 'Also start automatically when you sign into Windows? [y/N]') -eq 'y') {
        $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($startupLink)
        $shortcut.TargetPath = $exe
        $shortcut.Arguments = $arguments
        $shortcut.Save()
    }
    New-Item -Path $enabled -ItemType File -Force | Out-Null
    Start-Process -FilePath $exe -ArgumentList $arguments -WindowStyle Hidden
    Write-Host 'Starting. Check with npm run resume:status.'
    return
}
if (!$Watch) { throw 'Choose -Setup, -Start, -Watch, -Status or -Stop.' }
$lock = [IO.File]::Open($lockFile, 'OpenOrCreate', 'ReadWrite', 'None')
try {
    $config = Get-Content -Raw -LiteralPath $settingsFile | ConvertFrom-Json
    $state = @{ after = [long]$config.after; hash = $config.hash }
    New-Item -Path $enabled -ItemType File -Force | Out-Null
    Write-ResumeStatus "Watching $($config.folder) for new Overleaf CV downloads."
    $retryAfter = [DateTime]::MinValue
    while (Test-Path -LiteralPath $enabled) {
        if ([DateTime]::UtcNow -ge $retryAfter) {
            try {
                $previous = $state.after
                Sync-ResumePdf $config $state
                if ($previous -ne $state.after) {
                    $config.after = $state.after
                    $config.hash = $state.hash
                    $config | ConvertTo-Json | Set-Content -LiteralPath $settingsFile -Encoding UTF8
                }
            } catch {
                $code = [int]$_.Exception.Response.StatusCode
                Write-ResumeStatus "Sync failed (HTTP $code). See RESUME.md. Retrying in 60 seconds."
                $retryAfter = [DateTime]::UtcNow.AddSeconds(60)
            }
        }
        Start-Sleep -Seconds 5
    }
    Write-ResumeStatus 'Watcher stopped.'
} finally { $lock.Dispose() }
