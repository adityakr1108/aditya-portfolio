# Windows-only tests. All files are test fixtures, and the network is stubbed.
. (Join-Path $PSScriptRoot '..\tools\resume.ps1')
$testDir = Join-Path ([IO.Path]::GetTempPath()) ("resume-check-" + [guid]::NewGuid())
$logFile = Join-Path $testDir 'status.log'
$projectId = 'a' * 24
$config = @{
    folder = $testDir
    project = $projectId
    encryptedToken = ConvertFrom-SecureString (ConvertTo-SecureString ('a' * 64) -AsPlainText -Force)
}
$state = @{ after = [long]0; hash = '' }
$script:uploads = 0
$script:fail = $true
function Invoke-RestMethod {
    param($Method, $Uri, $ContentType, $Body, $Headers, $MaximumRedirection, $TimeoutSec, $UserAgent)
    if ($script:fail) { throw 'Simulated failure' }
    if ($Headers.Authorization -ne ('Bearer ' + ('a' * 64)) -or $Method -ne 'Put' -or
        $ContentType -ne 'application/pdf' -or $MaximumRedirection -ne 0 -or
        $Uri -ne 'https://adityakr1108.tech/resume' -or $Body.Length -lt 10) { throw 'Unexpected request' }
    $script:uploads++
    return @{ ok = $true }
}
function New-ExamplePdf([string]$Name, [string]$Project, [int]$Age) {
    $path = Join-Path $testDir $Name
    Set-Content -LiteralPath $path -Value '%PDF-1.5 test %%EOF' -Encoding Ascii
    if ($Project) {
        Set-Content -LiteralPath $path -Stream Zone.Identifier -Encoding Ascii -Value "HostUrl=https://www.overleaf.com/download/project/$Project/build/123/output/output.pdf"
    }
    [IO.File]::SetLastWriteTimeUtc($path, [DateTime]::UtcNow.AddSeconds(-$Age))
}
New-Item -Path $testDir -ItemType Directory | Out-Null
try {
    New-ExamplePdf 'Aditya_Kumar_cv.pdf' ('b' * 24) 20
    New-ExamplePdf 'Aditya_Kumar_cv (1).pdf' '' 19
    New-ExamplePdf 'Aditya_Kumar_cv_other.pdf' $projectId 18
    if (Get-ResumeCandidate $config 0) { throw 'Unrelated file selected' }
    New-ExamplePdf 'Aditya_Kumar_cv (2).pdf' $projectId 30
    if (Get-ResumeCandidate $config ([DateTime]::UtcNow.Ticks)) { throw 'Historical file selected' }
    try { Sync-ResumePdf $config $state } catch { if ($_.Exception.Message -ne 'Simulated failure') { throw } }
    if ($state.after -ne 0) { throw 'Failed upload acknowledged' }
    $script:fail = $false
    Sync-ResumePdf $config $state
    if ($state.after -eq 0 -or $script:uploads -ne 1) { throw 'Retry failed' }
    New-ExamplePdf 'Aditya_Kumar_cv (3).pdf' $projectId 10
    Sync-ResumePdf $config $state
    if ($script:uploads -ne 1) { throw 'Duplicate upload' }
    Write-Host 'Watcher filters, token handling, retry and duplicate checks passed.'
} finally {
    Get-ChildItem -LiteralPath $testDir -File | ForEach-Object { Remove-Item -LiteralPath $_.FullName }
    Remove-Item -LiteralPath $testDir
}
