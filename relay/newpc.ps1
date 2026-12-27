#requires -Version 5.1
param(
    [Parameter(Position=0,Mandatory)][ValidateSet('create','restore','save','status','resume')][string]$Action,
    [string]$Root = (Join-Path $env:USERPROFILE 'FieldRelay'),
    [string]$File, [ValidatePattern('^[A-Z0-9-]{5,40}$')][string]$Batch, [securestring]$Password, [string]$Name='중계 PC', [switch]$Checked
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2
. "$PSScriptRoot\newpc-store.ps1"
if (!('NewPcKeys' -as [type])) { Add-Type -Path "$PSScriptRoot\NewPcKeys.cs" }
$Root = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Root)
$stateFile = Join-Path $Root 'state.xml'
function Get-PublicPart($packet,$offset) {
    [Convert]::ToBase64String($packet,$offset,64).TrimEnd('=').Replace('+','-').Replace('/','_')
}
function Show-Info($state) {
    $a = $state.archive
    "휴대폰 $($state.devices.get_Count())대, 묶음 $($state.batches.get_Count())개. 마지막 저장 $($a.saved.ToLocalTime().ToString('yyyy-MM-dd HH:mm')), 그 뒤 받은 묶음 $($state.batches.get_Count()-$a.baseline)개."
    if ($a.hold) {
        '받기를 멈췄으니 예전 PC를 끄세요. 저장 뒤 받은 묶음과 따로 복사한 뒤 빠진 묶음까지 휴대폰과 ERP에서 대조하세요.'
        '미입력 건만 원본으로 복구하세요. 대조가 끝나면 newpc.ps1 resume -Checked를 실행하세요.'
    }
}
$local = $mutex = $session = $packet = $secret = $verify = $null
$prompted = $installed = $committed = $false
try {
    if ($Action -in 'save','resume','status') {
        if ($File) { throw '현재 연결된 파일만 사용합니다. -File은 빼세요.' }
        $local = Lock-Archive $Root -Local
        $state = Import-Clixml -LiteralPath $stateFile
        if (!$state.ContainsKey('archive')) { throw '보관을 선택하지 않은 설치입니다. 새로 설치하고 휴대폰을 다시 등록하세요.' }
        $session = Open-Archive $state
        if ($Action -eq 'status') {
            Show-Info $state
            if ($Batch) {
                if ($state.batches.ContainsKey($Batch)) { "$Batch 이미 받은 묶음입니다. ERP 대조 전 재입력 금지." }
                else { "$Batch 받았는지 확인할 수 없어 파일에 빠진 건일 수 있습니다. 휴대폰과 ERP를 대조하세요." }
            }
            return
        }
        if ($Action -eq 'resume') {
            if (!$Checked -or !$state.archive.hold) { throw '예전 PC 정지와 ERP 대조를 마친 뒤 대기 중인 PC에서만 -Checked로 재개하세요.' }
            $state.archive.hold = $false
        } else {
            if ($state.archive.hold) { throw '먼저 대조를 마쳐 주세요.' }
            if (!$Password) { $Password = Read-Host '되살리기 암호' -AsSecureString; $prompted = $true }
            $packet = [NewPcVault]::Unwrap($Password,$session.bytes)
            $secret = [NewPcVault]::LedgerKey($packet)
            $null = Get-Book $session.bytes $secret
            $session.bytes = [NewPcVault]::Wrap($Password,$packet)
            $state.archive.saved = [datetime]::UtcNow
            $state.archive.baseline = $state.batches.get_Count()
        }
        Write-Archive $session $state
        $state | Export-Clixml -LiteralPath "$stateFile.tmp" -Depth 6
        [IO.File]::Replace("$stateFile.tmp",$stateFile,"$stateFile.bak")
        Show-Info $state
        return
    }
    if (!$File) { throw '-File로 되살리기 파일을 지정하세요.' }
    if (Test-Path -LiteralPath $Root) { throw '아직 없는 새 폴더를 지정하세요.' }
    $File = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($File)
    $first = $Action -eq 'create'
    if ($first -and (Test-Path -LiteralPath $File)) { throw '이미 있는 파일입니다.' }
    if (!$Password) { $Password = Read-Host '되살리기 암호 20~256자' -AsSecureString; $prompted = $true }
    $mutex = Lock-Archive $File
    if ($first) {
        $Name = $Name.Trim()
        if (!$Name -or $Name.Length -gt 40) { throw '이름은 1~40자여야 합니다.' }
        $packet = [NewPcKeys]::Generate()
        $bytes = [NewPcVault]::Wrap($Password,$packet)
        $secret = [NewPcVault]::LedgerKey($packet)
        if ($prompted) {
            $again = Read-Host '같은 암호를 한 번 더 입력하세요' -AsSecureString
            try { $verify = [NewPcVault]::Unwrap($again,[NewPcVault]::Write($bytes,$secret,[byte[]]::new(0))) } finally { $again.Dispose() }
        }
        $book = @{ name=$Name; devices=@{}; batches=@{}; sources=@{}; saved=[datetime]::UtcNow; baseline=0; revision=0 }
    } else {
        $bytes = Read-Archive $File
        $packet = [NewPcVault]::Unwrap($Password,$bytes)
        $secret = [NewPcVault]::LedgerKey($packet)
        $book = Get-Book $bytes $secret
        if ($book.pub -cne (Get-PublicPart $packet 8) -or $book.spub -cne (Get-PublicPart $packet 112)) {
            throw '키와 대장이 일치하지 않습니다.'
        }
    }
    $id = [guid]::NewGuid().ToString('N')
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $kid = [BitConverter]::ToString($sha.ComputeHash($packet,8,64),0,8).Replace('-','').ToLowerInvariant() }
    finally { $sha.Dispose() }
    $state = @{
        id=$id; name=$book.name; pub=(Get-PublicPart $packet 8); spub=(Get-PublicPart $packet 112); kid=$kid
        codes=@{}; devices=$book.devices; batches=$book.batches
        archive=@{ path=$File; saved=$book.saved; revision=$book.revision; baseline=$book.baseline; hold=(!$first)
            protected=[Security.Cryptography.ProtectedData]::Protect($secret,$null,'CurrentUser') }
    }
    foreach ($k in (Get-SourceFields $book)) { $state[$k]=$book[$k] }
    $null = New-Item -ItemType Directory -Path $Root
    $me = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    $null = icacls $Root /inheritance:r /grant:r ("*"+$me+':(OI)(CI)F') '*S-1-5-18:(OI)(CI)F'
    if ($LASTEXITCODE) { throw '폴더 권한을 설정하지 못했습니다.' }
    [void][IO.Directory]::CreateDirectory("$Root\ready")
    $local = [IO.File]::Open((Join-Path $Root '.lock'),'CreateNew','ReadWrite','None')
    [NewPcKeys]::Install($id,$packet)
    $installed = $true
    Write-Archive @{bytes=$bytes;secret=$secret} $state -First:$first
    $state | Export-Clixml -LiteralPath $stateFile -Depth 6 -NoClobber
    $committed = $true
    Show-Info $state
} finally {
    if ($session) { Close-Archive $session }
    if ($local) { $local.Dispose() }
    if ($mutex) { $mutex.Dispose() }
    foreach ($buf in $packet,$verify,$secret) { if ($buf) { [Array]::Clear($buf,0,$buf.Length) } }
    if ($prompted) { $Password.Dispose() }
    if ($installed -and !$committed) {
        foreach ($use in 'enc','sig') {
            $k = [Security.Cryptography.CngKey]::Open("FieldRelay-$use-$id")
            try { $k.Delete() } finally { $k.Dispose() }
        }
    }
}
