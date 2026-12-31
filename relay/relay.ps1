# 중계 PC 도구: 휴대폰 등록·승인·차단, 암호화된 자료 받기. 설명은 SECURITY.md
#   relay.ps1 setup -Name "1공장 중계 PC"   처음 한 번. 이 PC에서만 쓸 수 있는 키를 만든다
#   relay.ps1 invite                        등록 QR 띄우기 (일회용, 30분)
#   relay.ps1 approve <신청 파일>           휴대폰의 확인 번호를 입력해 승인
#   relay.ps1 receive <파일 또는 폴더>      승인된 휴대폰의 자료만 확인하고 받기
#   relay.ps1 recover <원본.fc.txt>    수신 중 끊긴 한 건을 같은 원본으로 복구
#   relay.ps1 result <묶음번호 또는 결과 파일>  결과 QR과 서명 파일 만들기
#   relay.ps1 show <묶음번호>               받은 자료 내용 보기 (자동입력 프로그램이 읽는 곳)
#   relay.ps1 devices / block <기기번호>    등록된 휴대폰 목록 / 차단
#   relay.ps1 lists [신청·회신 파일 또는 엑셀] -Edition 1     목록 배포와 적용 판 확인
#requires -Version 5.1
param(
  [Parameter(Position = 0)][ValidateSet('setup', 'invite', 'approve', 'receive', 'recover', 'result',
    'show', 'devices',
    'lists', 'block')][string]$Cmd = 'devices',
  [Parameter(Position = 1)][string]$Arg = '',
  [string]$Name = '중계 PC', [int]$Minutes = 30, [switch]$AllowPlain, [string]$Check = '', [switch]$NoOpen,
  [int]$Edition=0, [switch]$WithLinks, [string]$Orders='',
  [string]$Root = (Join-Path $env:USERPROFILE 'FieldRelay')
)
$ErrorActionPreference = 'Stop'; Set-StrictMode -Version 2
Add-Type -AssemblyName System.Core, System.Security
$Root = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Root) # .NET은 PowerShell의 현재 폴더를 모르므로 전체 경로로 바꿔 쓴다
if ($Cmd -in 'approve', 'receive', 'recover', 'result', 'show', 'block' -and -not $Arg) { throw "$Cmd 뒤에 파일이나 번호를 적어 주세요 (사용법은 이 파일 맨 위에 있습니다)" }
$IDLE = 90 # 이 기간(일) 동안 쓰지 않은 휴대폰은 다시 승인받아야 한다
$utf8 = New-Object Text.UTF8Encoding $false, $true
function ConvertTo-U([byte[]]$b) { [Convert]::ToBase64String($b).TrimEnd('=').Replace('+', '-').Replace('/', '_') }
function ConvertFrom-U([string]$s) { $s = $s.Replace('-', '+').Replace('_', '/'); , [Convert]::FromBase64String($s + ('=' * ((4 - $s.Length % 4) % 4))) }
function Get-Sha([byte[]]$b) { $h = [Security.Cryptography.SHA256]::Create(); try { , $h.ComputeHash($b) } finally { $h.Dispose() } }
function Get-Rnd([int]$n) { $b = New-Object byte[] $n; $r = [Security.Cryptography.RandomNumberGenerator]::Create(); $r.GetBytes($b); $r.Dispose(); , $b }
function Get-Hex([byte[]]$b) { [BitConverter]::ToString($b).Replace('-', '').ToLower() }
function Test-Same([byte[]]$a, [byte[]]$b) { if ($a.Length -ne $b.Length) { return $false }; $x = 0; for ($i = 0; $i -lt $a.Length; $i++) { $x = $x -bor ($a[$i] -bxor $b[$i]) }; $x -eq 0 }

# ---------- 상태 ----------
$stateFile = Join-Path $Root 'state.xml'; $ready = Join-Path $Root 'ready'
# 기기·날짜와 묶음이 모두 같은 연속 번호만 한 구간으로 적는다. 빠진 번호는 채우지 않는다.
function Add-SourceIndex([hashtable]$entries) {
  # KEYS와 COUNT도 수집번호가 될 수 있어 속성 대신 메서드로 읽는다.
  $keys = [string[]]@($entries.get_Keys())
  [Array]::Sort($keys, [StringComparer]::Ordinal)
  for ($i = 0; $i -lt $keys.Length; $i++) {
    $key = $keys[$i]; $owner = $entries[$key]
    if ($key -cnotmatch '\A([2-9A-Z]{5}-[0-9]{6}-)([0-9]{3})\z' -or $owner -cnotmatch '\A[A-Z0-9-]{5,40}\z') {
      $st.sourceRest[$key] = $owner
      continue
    }
    $first = $key.Substring(13); $prefix = $key.Substring(0,13); $last = [int]$first
    while ($i+1 -lt $keys.Length -and $last -lt 999 -and
           $keys[$i+1] -ceq ($prefix + ($last+1).ToString('000')) -and $entries[$keys[$i+1]] -ceq $owner) {
      $i++; $last++
    }
    $span = "${first}:${last}:$owner"
    if ($st.spans.ContainsKey($prefix)) { $span = $st.spans[$prefix] + ',' + $span }
    $st.spans[$prefix] = $span
  }
}
function Assert-SourceSpans([hashtable]$spans,[hashtable]$rest) {
  # 먼저 일치한 구간 뒤에 손상된 번호가 있어도 백업을 덮어쓰지 않는다.
  $malformed = '수집번호 구간 대장을 확인하세요'
  foreach ($pair in $spans.GetEnumerator()) {
    if ($pair.Key -isnot [string] -or $pair.Key -cnotmatch '\A[2-9A-Z]{5}-[0-9]{6}-\z' -or
        $pair.Value -isnot [string]) { throw $malformed }
    $ordered = $null
    if ($pair.Value.Contains(',')) { $ordered = [Collections.Generic.SortedList[int,int]]::new() }
    foreach ($range in $pair.Value.Split(',')) {
      if ($range -cnotmatch '\A([0-9]{3}):([0-9]{1,3}):[A-Z0-9-]{5,40}\z') { throw $malformed }
      $first = [int]$Matches[1]; $last = [int]$Matches[2]
      if ($first -gt $last) { throw $malformed }
      if ($null -ne $ordered) {
        if ($ordered.ContainsKey($first)) { throw $malformed }
        $ordered.Add($first,$last)
      }
    }
    if ($null -ne $ordered) {
      for ($i = 1; $i -lt $ordered.Count; $i++) {
        if ($ordered.Values[$i-1] -ge $ordered.Keys[$i]) { throw $malformed }
      }
    }
  }
  foreach ($pair in $rest.GetEnumerator()) {
    if ($pair.Key -isnot [string] -or $pair.Key -cnotmatch '\A[A-Z0-9-]{1,80}\z' -or
        $pair.Value -isnot [string] -or $pair.Value -cnotmatch '\A[A-Z0-9-]{5,40}\z') { throw $malformed }
    if ($pair.Key -cmatch '\A[2-9A-Z]{5}-[0-9]{6}-[0-9]{3}\z' -and (Get-SourceOwner $pair.Key -RangeOnly)) { throw $malformed }
  }
}
function Get-SourceOwner([string]$number, [switch]$RangeOnly) {
  $plain = if ($st.ContainsKey('sources')) { $st.sources } else { $st.sourceRest }
  if (!$RangeOnly -and $plain.ContainsKey($number)) {
    if (!$plain[$number]) { throw '수집번호 대장에 묶음이 없습니다' }
    return $plain[$number]
  }
  if (!$st.ContainsKey('spans') -or $number -cnotmatch '\A[2-9A-Z]{5}-[0-9]{6}-[0-9]{3}\z') { return }
  $prefix = $number.Substring(0,13)
  if (!$st.spans.ContainsKey($prefix)) { return }
  $seq = [int]$number.Substring(13)
  foreach ($span in $st.spans[$prefix].Split(',')) {
    if ($span -cnotmatch '\A([0-9]{3}):([0-9]{1,3}):([A-Z0-9-]{5,40})\z' -or [int]$Matches[1] -gt [int]$Matches[2]) { throw '수집번호 구간 대장을 확인하세요' }
    if ($seq -ge [int]$Matches[1] -and $seq -le [int]$Matches[2]) { return $Matches[3] }
  }
}
function Save-State {
  if ($st.ContainsKey('sources') -and $st.sources.get_Count() -ge 2000) {
    $st.spans = @{}; $st.sourceRest = @{}
    Add-SourceIndex $st.sources
    # 예전 도구가 일부 번호만 보고 다시 받지 않도록 예전 항목은 남기지 않는다.
    $st.Remove('sources')
  }
  $tmp = "$stateFile.tmp"
  if ($script:st.ContainsKey('archive')) { Write-Archive $archiveSession $script:st }
  $script:st | Export-Clixml -LiteralPath $tmp -Depth 6
  if (Test-Path -LiteralPath $stateFile) { [IO.File]::Replace($tmp, $stateFile, "$stateFile.bak") }
  else { [IO.File]::Move($tmp, $stateFile) }
}
function Write-Log([string]$m) { [IO.File]::AppendAllText((Join-Path $Root 'log.txt'), "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $m`r`n", $utf8) }
function Open-Key([string]$use) { [Security.Cryptography.CngKey]::Open("FieldRelay-$use-$($st.id)") }
function New-Key([string]$use, $alg, [string]$id) { # 내보내기를 막은 Windows 키 저장소 키
  $p = New-Object Security.Cryptography.CngKeyCreationParameters; $p.ExportPolicy = [Security.Cryptography.CngExportPolicies]::None
  $k = [Security.Cryptography.CngKey]::Create($alg, "FieldRelay-$use-$id", $p); $b = $k.Export([Security.Cryptography.CngKeyBlobFormat]::EccPublicBlob); $k.Dispose(); , [byte[]]($b[8..71])
}
function Import-Pub([byte[]]$xy, [string]$use) { # 곡선 위에 없는 점은 Windows가 거부한다
  if ($xy.Length -ne 64) { throw '공개키 길이가 잘못되었습니다' }
  $magic = if ($use -eq 'enc') { 0x45, 0x43, 0x4B, 0x31 } else { 0x45, 0x43, 0x53, 0x31 }
  [Security.Cryptography.CngKey]::Import([byte[]]($magic + (32, 0, 0, 0) + $xy), [Security.Cryptography.CngKeyBlobFormat]::EccPublicBlob)
}

if ($Cmd -eq 'setup') {
  if (Test-Path -LiteralPath $stateFile) { throw "이미 설정되어 있습니다: $Root" }
  $Name = $Name.Trim(); if (-not $Name -or $Name.Length -gt 40) { throw '이름은 1~40자여야 합니다' }
  [void](New-Item -ItemType Directory -Force -Path $Root, $ready)
  $me = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
  [void](icacls $Root /inheritance:r /grant:r "*${me}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F'); if ($LASTEXITCODE) { throw '폴더 권한을 설정하지 못했습니다' }
  $id = [Guid]::NewGuid().ToString('N')
  $pub = New-Key 'enc' ([Security.Cryptography.CngAlgorithm]::ECDiffieHellmanP256) $id; $spub = New-Key 'sig' ([Security.Cryptography.CngAlgorithm]::ECDsaP256) $id
  $st = @{ id = $id; name = $Name; pub = (ConvertTo-U $pub); spub = (ConvertTo-U $spub); kid = (Get-Hex (Get-Sha $pub)).Substring(0, 16); codes = @{}; devices = @{}; batches = @{}; sources = @{} }
  Save-State; Write-Log "setup kid=$($st.kid)"; "설정했습니다. 폴더: $Root (이 Windows 사용자만 열 수 있음)"; return
}
if (-not (Test-Path -LiteralPath $stateFile)) { throw '먼저 relay.ps1 setup을 실행하세요' }
try { $lock = [IO.File]::Open((Join-Path $Root '.lock'), 'OpenOrCreate', 'ReadWrite', 'None') } catch { throw '다른 창에서 이 도구가 실행 중입니다' }
$archiveSession = $null
try {
  $st = Import-Clixml -LiteralPath $stateFile
  if ($st.ContainsKey('sources')) {
    if ($st.ContainsKey('spans') -or $st.ContainsKey('sourceRest') -or $st.sources -isnot [hashtable]) { throw '수집번호 대장 형식 오류' }
  } elseif ($st['spans'] -isnot [hashtable] -or $st['sourceRest'] -isnot [hashtable]) { throw '수집번호 대장이 없습니다' }
  else { Assert-SourceSpans $st.spans $st.sourceRest }
  if ($st.ContainsKey('archive')) {
    . "$PSScriptRoot\newpc-store.ps1"
    $archiveSession = Open-Archive $st
    if ($st.archive.hold -and $Cmd -ne 'devices') { throw '예전 PC를 멈추고 저장 뒤 받은 묶음과 ERP 입력을 대조한 뒤 수신을 재개하세요.' }
  }

# ---------- 봉투 열기 ----------
$FIELDS = 'fmt', 'v', 'kind', 'kid', 'from', 'id', 'at', 'epk', 'iv', 'ct'
$SHAPE = '\A\{"fmt":"(?<fmt>fc-sealed)","v":(?<v>1),"kind":"(?<kind>reg|batch|lists)","kid":"(?<kid>[0-9a-f]{16})","from":"(?<from>[2-9A-Z]{5})","id":"(?<id>[0-9A-Z-]{5,40})","at":"(?<at>[0-9TZ:.-]{20,30})","epk":"(?<epk>[A-Za-z0-9_-]{86})","iv":"(?<iv>[A-Za-z0-9_-]{22})","ct":"(?<ct>[A-Za-z0-9_-]+)","mac":"(?<mac>[A-Za-z0-9_-]{43})","sig":"(?<sig>[A-Za-z0-9_-]{86})"\}\s*\z'
function Test-Sig([byte[]]$pub, [byte[]]$data, [byte[]]$sig) { $k = Import-Pub $pub 'sig'; $e = New-Object Security.Cryptography.ECDsaCng $k; try { $e.VerifyData($data, $sig, [Security.Cryptography.HashAlgorithmName]::SHA256) } finally { $e.Dispose(); $k.Dispose() } }
function Open-Sealed([string]$path, [string]$kind) {
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "파일을 찾을 수 없습니다: $path" }
  $file = Get-Item -LiteralPath $path; $path = $file.FullName; if ($file.Length -gt 5MB) { throw '파일이 너무 큽니다' }
  $m = [regex]::Match([IO.File]::ReadAllText($path, $utf8), $SHAPE); if (-not $m.Success) { throw '암호화된 자료 파일이 아니거나 손상되었습니다' }
  $g = { param($n) $m.Groups[$n].Value }
  if ((& $g 'kind') -ne $kind) { throw $(if ($kind -eq 'reg') { '등록 신청 파일이 아닙니다' } else { '자료 파일이 아닙니다 (등록 신청이면 approve를 쓰세요)' }) }
  if ((& $g 'kid') -ne $st.kid) { throw '다른 중계 PC로 보낸 자료라 열지 않았습니다. 휴대폰에서 등록한 PC를 확인하세요' }
  $from = & $g 'from'; $head = ($FIELDS | ForEach-Object { & $g $_ }) -join "`n"; $signed = $utf8.GetBytes($head + "`n" + (& $g 'mac')); $sig = ConvertFrom-U (& $g 'sig')
  if ($kind -in 'batch','lists') { # 승인된 휴대폰의 서명인지 먼저 본다
    if (-not $st.devices.ContainsKey($from)) { throw "승인되지 않은 휴대폰입니다 ($from). 받지 않았으니 기기 번호와 등록 신청을 확인하세요" }
    $dv = $st.devices[$from]; if ($dv.blocked) { throw "차단된 휴대폰입니다 ($from $($dv.name)). 받지 않았으니 관리자에게 확인하세요" }
    if (((Get-Date) - $dv.seen).TotalDays -gt $IDLE) { throw "${IDLE}일 넘게 쓰지 않아 받지 않았습니다. 기기를 확인하고 다시 승인하세요 ($from $($dv.name))" }
    if (-not (Test-Sig (ConvertFrom-U $dv.pub) $signed $sig)) { throw "서명이 다릅니다. 다른 기기가 $from 인 척했거나 자료가 바뀌어 받지 않았으니 휴대폰과 원본을 확인하세요" }
  }
  $ek = Import-Pub (ConvertFrom-U (& $g 'epk')) 'enc'; $sk = Open-Key 'enc'; $dh = New-Object Security.Cryptography.ECDiffieHellmanCng $sk
  try {
    $dh.KeyDerivationFunction = [Security.Cryptography.ECDiffieHellmanKeyDerivationFunction]::Hash; $dh.HashAlgorithm = [Security.Cryptography.CngAlgorithm]::Sha512
    $dh.SecretAppend = $utf8.GetBytes("fc-sealed|1|$($st.kid)|$(& $g 'epk')"); [byte[]]$k = $dh.DeriveKeyMaterial($ek)
  } finally { $dh.Dispose(); $sk.Dispose(); $ek.Dispose() }
  $hm = New-Object Security.Cryptography.HMACSHA256 (, [byte[]]$k[32..63]); $mac = $hm.ComputeHash($utf8.GetBytes($head)); $hm.Dispose()
  if (-not (Test-Same $mac (ConvertFrom-U (& $g 'mac')))) { throw '자료가 중간에 바뀌어 열지 않았습니다. 파일을 쓰지 말고 보낸 기기에서 원본을 확인하세요' }
  $aes = [Security.Cryptography.Aes]::Create(); $aes.Key = [byte[]]$k[0..31]; $aes.IV = ConvertFrom-U (& $g 'iv'); [byte[]]$ct = ConvertFrom-U (& $g 'ct') # 기본값이 CBC, PKCS7
  try { $d = $aes.CreateDecryptor(); $text = $utf8.GetString($d.TransformFinalBlock($ct, 0, $ct.Length)) } finally { $aes.Dispose(); [Array]::Clear($k, 0, $k.Length) }
  $o = $text | ConvertFrom-Json
  if ($kind -eq 'reg' -and -not ($o.did -ceq $from -and (Test-Sig (ConvertFrom-U $o.pub) $signed $sig))) { throw '신청한 휴대폰의 서명이 달라 승인하지 않았습니다. 기기 번호와 신청 파일을 확인하세요' }
  @{ from = $from; id = (& $g 'id'); text = $text; data = $o }
}
function Get-UnlistedNotice([string]$Path) {
  "수신 대장에 없는 파일이므로 다시 입력하지 마세요 ($Path). 원본이 있으면 recover로 복구하고, 없으면 ERP 저장 여부를 확인한 뒤 이 파일을 다른 폴더로 옮기세요."
}
# 대장이 확정되기 전에는 같은 수집번호로 ERP 입력을 시작할 수 없다.
# 자동입력 대장과 같은 수집번호 형식이어야 한 줄도 빠짐없이 중복을 검사할 수 있다.
function Get-SourceNumbers($doc) {
  if ($doc.rows -isnot [array] -or !$doc.rows.Count -or $doc.sources -isnot [array] -or
      $doc.rows.Count -ne $doc.check.rows -or $doc.sources.Count -ne $doc.check.rows) { throw '줄 수가 맞지 않습니다' }
  foreach ($line in $doc.sources) {
    if ($line -isnot [array] -or !$line.Count) { throw '줄마다 수집번호 목록이 필요합니다' }
    foreach ($source in $line) {
      if ($source -isnot [string] -or $source -cnotmatch '\A[A-Z0-9-]{1,80}\z') { throw '수집번호 형식을 확인하세요' }
      $source
    }
  }
}
function Read-Received([string]$batch) {
  if ($batch -cnotmatch '\A[0-9A-Z-]{5,40}\z') { throw '묶음번호가 잘못되었습니다' }
  $path = Join-Path $ready "$batch.dat"
  if (-not $st.batches.ContainsKey($batch)) {
    if (Test-Path -LiteralPath $path) { throw (Get-UnlistedNotice $path) }
    throw '받은 적이 없는 묶음입니다'
  }
  try {
    $bytes = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path), $null, 'CurrentUser')
    if ((Get-Hex (Get-Sha $bytes)) -cne $st.batches[$batch]) { throw '저장 자료 다름' }
    $text = $utf8.GetString($bytes)
    $obj = $text | ConvertFrom-Json
    if ($obj.batch -cne $batch -or $obj.format -cne 'field-capture' -or $obj.version -ne 1 -or -not @($obj.docs).Count) { throw '묶음 확인' }
    foreach ($doc in $obj.docs) {
      foreach ($source in Get-SourceNumbers $doc) {
        if ((Get-SourceOwner $source) -cne $batch) { throw '수집번호 확인' }
      }
    }
    $text
  } catch { throw '수신 대장과 자료가 달라 열지 않았습니다. 원본과 ERP 저장 여부를 확인한 뒤 원본 파일로 복구하세요' }
}
function Write-Received([string]$batch, [string]$text) {
  $path = Join-Path $ready "$batch.dat"
  $tmp = "$path.tmp"
  $bytes = [Security.Cryptography.ProtectedData]::Protect($utf8.GetBytes($text), $null, 'CurrentUser')
  $stream = [IO.File]::Open($tmp, 'Create', 'Write', 'None')
  try { $stream.Write($bytes, 0, $bytes.Length); $stream.Flush($true) } finally { $stream.Dispose() }
  [IO.File]::Move($tmp,$path)
}
$safe = { param($s) $t = ([string]$s) -replace '[\p{C}<>&"]', ''; $t.Substring(0, [Math]::Min(40, $t.Length)) }

# 넣기 시작한 전표는 마지막 기록이 사람이 ERP에서 확인한 "없음"일 때만 휴대폰에서 고치게 한다.
function Test-NotEntered([string]$dir, [string]$id) {
  $rank = @{ before = 1; after = 2; absent = 3; done = 4 }; $last = $null; $top = 0
  foreach ($f in Get-ChildItem -LiteralPath $dir -File -Filter "$id.*.mark" -Force) {
    if ($f.Name -cnotmatch '\A[A-Z0-9-]+(\.[0-9]{1,6})?\.(before|after|absent|done)\.mark\z') { return $false }
    $order = 10 * [int]("0" + "$($Matches[1])".TrimStart('.')) + $rank[$Matches[2]]
    if ($order -gt $top) { $top = $order; $last = $f }
  }
  if (-not $last) { return $true }
  try { $m = $utf8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($last.FullName), $null, 'CurrentUser')) | ConvertFrom-Json } catch { return $false }
  $m.id -ceq $id -and $m.phase -ceq 'absent' -and $m.PSObject.Properties['actor'] -and $m.actor
}
function Export-Result([string]$argPath) {
  if ($argPath -cmatch '\A[A-Z0-9-]{5,40}\z') {
    $argPath = Join-Path $env:LOCALAPPDATA "FieldRelayAuto\$argPath.result.dat"
  }
  if (-not (Test-Path -LiteralPath $argPath -PathType Leaf)) { throw '처리한 결과가 없습니다. 중계 PC 창이나 자동입력에서 이 묶음의 전표를 먼저 처리하세요' }
  $path = (Resolve-Path -LiteralPath $argPath).ProviderPath
  if ([IO.Path]::GetFileName($path) -cnotmatch '\A([A-Z0-9-]{5,40})\.result\.dat\z') { throw '묶음번호 또는 결과 파일 이름을 확인하세요' }
  $batch = $Matches[1]
  $dir = [IO.Path]::GetDirectoryName($path)
  $received = (Read-Received $batch) | ConvertFrom-Json
  $from = $batch.Split('-')[0]
  $device = $st.devices[$from]
  if (-not $device -or $device.blocked) { throw '승인한 휴대폰이 아닙니다' }
  $guard = [IO.File]::Open((Join-Path $dir 'run.lock'),'OpenOrCreate','ReadWrite','None')
  try {
    $raw = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,'CurrentUser')
    $o = $utf8.GetString($raw) | ConvertFrom-Json
    if ($o.format -cne 'field-result' -or $o.version -ne 1 -or $o.batch -cne $batch -or $o.results -isnot [array] -or !$o.results.Count) { throw '결과 자료 형식이 다릅니다' }
    $seen = @{}
    $reason = @('화면 전환 또는 사용자 중지','화면 값과 합계를 확인하세요','화면 응답 시간 초과','검색 결과를 확인하세요','입력 중지. 설정과 자료를 확인하세요',
      'ERP에 없는 품번','거래처나 창고가 다름','수량이나 LOT가 이상함','빠진 칸이 있음') # 뒤의 넷은 중계 PC 창에서 사람이 고른다
    $pending = @()
    $results = @(foreach ($r in $o.results) {
      $id = $r.docId
      $docs = @($received.docs | Where-Object { $_.docId -ceq $id })
      if ($id -isnot [string] -or $id -cnotmatch '\A[A-Z0-9-]{5,60}\z' -or $docs.Count -ne 1 -or $seen.ContainsKey($id)) { throw '결과 전송번호가 다르거나 중복돼 결과를 만들지 않았습니다. 수신 대장과 대조하세요' }
      $seen[$id] = $true
      if ($r.status -isnot [string] -or $r.status -cnotin 'done','check','failed','queued','working') { throw '상태가 잘못돼 결과를 만들지 않았습니다. 자동입력 기록을 확인하세요' }
      if ($r.at -cnotmatch '\A\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,7})?Z\z') { throw '결과 시각을 확인하세요' }
      $at = [DateTimeOffset]::Parse($r.at,[Globalization.CultureInfo]::InvariantCulture).ToUnixTimeMilliseconds()
      $no = ''; $msg = ''; $retry = $false
      if ($r.status -ceq 'done') {
        if ($r.erpNo -isnot [string] -or $r.erpNo -cnotmatch '\A[A-Za-z0-9._/-]{0,60}\z') { throw '전표번호 형식을 확인하세요' }
        $no = $r.erpNo
      } elseif ($r.status -ceq 'check') { $msg = '저장 여부를 비고에서 조회하세요' }
      elseif ($r.status -ceq 'failed') {
        $msg = '중계 PC에서 원인을 확인하세요'
        if ($reason -ccontains $r.message -and $r.message -is [string]) { $msg = $r.message }
        if ($r.message -ceq '수집번호가 겹치는지 확인하세요') { $msg = '수집번호가 겹치는지 확인하세요' }
        $file = Join-Path $dir "$id.retired.dat"
        # 저장 흔적이 있거나 원인을 모르면 정정 번호를 발급하지 않는다
        if ($dir -eq (Join-Path $env:LOCALAPPDATA 'FieldRelayAuto') -and ($reason -ccontains $msg -or $r.message -ceq '정정 대상. 원본 재입력 금지') -and (Test-NotEntered $dir $id)) {
          $sources = @(foreach ($row in $docs[0].sources) { foreach ($source in $row) { [string]$source } })
          if (!$sources.Count -or @($sources | Where-Object { $_ -cnotmatch '\A[A-Z0-9-]{1,78}\z' }).Count) { throw '수집번호 형식 확인이 필요합니다' }
          if (Test-Path -LiteralPath $file) {
            $prior = $utf8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file),$null,'CurrentUser')) | ConvertFrom-Json
            if ($prior.id -cne $id -or $prior.phase -cne 'retired' -or ($prior.sources -join ',') -cne ($sources -join ',')) { throw '정정 기록과 결과가 달라 결과를 만들지 않았습니다. 원본과 ERP 저장 여부를 확인하세요' }
            $retry = $true
          } elseif ($reason -ccontains $msg) {
            $mark = @{id=$id;phase='retired';at=[DateTime]::UtcNow.ToString('o');sources=$sources} | ConvertTo-Json -Compress
            $pending += @{file=$file;bytes=[Security.Cryptography.ProtectedData]::Protect($utf8.GetBytes($mark),$null,'CurrentUser')}
            $retry = $true
          }
        }
      }
      @{id=$id;s=$r.status;t=$at;n=$no;m=$msg;r=$retry}
    })
    foreach ($entry in $pending) {
      $tmp = "$($entry.file).$([guid]::NewGuid()).tmp"
      $fs = [IO.File]::Open($tmp,'CreateNew','Write','None')
      try { $fs.Write($entry.bytes,0,$entry.bytes.Length); $fs.Flush($true) } finally { $fs.Dispose() }
      [IO.File]::Move($tmp,$entry.file)
    }
    $key = Open-Key 'sig'
    $signer = New-Object Security.Cryptography.ECDsaCng $key
    try {
      $lines = @(for ($i = 0; $i -lt $results.Count; $i += 3) {
        $end = [Math]::Min($i+2,$results.Count-1)
        $body = @{b=$batch;d=(ConvertTo-U (Get-Sha (ConvertFrom-U $device.pub)));h=$st.batches[$batch];a=@($results[$i..$end])} | ConvertTo-Json -Compress -Depth 5
        $prefix = 'FCR1.' + (ConvertTo-U $utf8.GetBytes($body))
        $sig = $signer.SignData($utf8.GetBytes($prefix),[Security.Cryptography.HashAlgorithmName]::SHA256)
        "$prefix.$(ConvertTo-U $sig)"
      })
    } finally { $signer.Dispose(); $key.Dispose() }
    $out = Join-Path $Root "$batch.result.txt"
    [IO.File]::WriteAllText($out,($lines -join [Environment]::NewLine),$utf8)
    $page = Join-Path $Root "$batch.result.html"
    $template = @'
<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.9/; connect-src https://fastly.jsdelivr.net/npm/; style-src 'unsafe-inline'; img-src data:"><title>처리 결과</title>
<body style="font-family:sans-serif;text-align:center"><h1>처리 결과</h1>
<p>앱에서 보낸 묶음을 열고 결과 QR을 차례로 찍으세요.</p>
<button id="prev">이전</button> <b id="num"></b> <button id="next">다음</button>
<div id="q" style="width:min(70vh,80vw);margin:auto">QR을 만드는 중…</div>
<script src="https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.9/dist/iife/writer/index.js" integrity="sha256-xdMJgXcQ8I+pZRXTBasgInDV1EZMa9d2Ptm7MYYu2FM=" crossorigin="anonymous"></script>
<script>
const pages='@LINES@'.split('|'), q=document.getElementById('q'), prev=document.getElementById('prev'), next=document.getElementById('next');
let page=0;
async function show(i) {
  page=i;
  prev.disabled=!i;
  next.disabled=i===pages.length-1;
  document.getElementById('num').textContent=(i+1)+' / '+pages.length;
  q.textContent='QR을 만드는 중…';
  try {
    const r=await ZXingWASM.writeBarcode(pages[i],{format:'QRCode',scale:4});
    if(!r.svg) throw Error();
    const img=new Image();
    img.src='data:image/svg+xml,'+encodeURIComponent(r.svg);
    img.style.width='100%';
    if(page===i) q.replaceChildren(img);
  } catch(e) { q.textContent='QR을 만들지 못했습니다. 결과 파일을 사용하세요.'; }
}
prev.disabled=next.disabled=true;
prev.onclick=()=>show(page-1);
next.onclick=()=>show(page+1);
(async()=>{try{const b=await(await fetch('https://fastly.jsdelivr.net/npm/zxing-wasm@3.1.9/dist/writer/zxing_writer.wasm')).arrayBuffer(),h=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',b))));if(h!=='NgJE8K4Yu9soX4n3bpOuTMnBmDwazOxz4rK76lmkSGw=')throw 0;ZXingWASM.prepareZXingModule({overrides:{wasmBinary:b}});await show(0)}catch(e){q.textContent='QR을 만들지 못했습니다. 결과 파일을 사용하세요.'}})()
</script></body></html>
'@
    [IO.File]::WriteAllText($page,$template.Replace('@LINES@',($lines -join '|')),$utf8)
    Write-Log "result $batch docs=$($results.Count)"
    "결과 파일 $out"
    "결과 QR $page"
    if ($pending.Count) { "미입력 $($pending.Count)건은 휴대폰에서 정정하세요. 원본을 다시 입력할 수 없습니다." }
    if (-not $NoOpen) { Start-Process $page }
  } finally { $guard.Dispose() }
}

try { switch ($Cmd) {
  'lists' { & "$PSScriptRoot\lists.ps1" -FromRelay -Path $Arg -Edition $Edition -WithLinks:$WithLinks -Orders $Orders -Root $Root }
  'result' { Export-Result $Arg }
  'invite' {
    if ($Minutes -lt 1 -or $Minutes -gt 1440) { throw '유효 시간은 1~1440분입니다' }
    $code = Get-Rnd 16; $exp = [DateTimeOffset]::UtcNow.AddMinutes($Minutes).ToUnixTimeSeconds(); $now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    foreach ($k in @($st.codes.Keys)) { if ($st.codes[$k] -lt $now) { $st.codes.Remove($k) } }
    $st.codes[(Get-Hex (Get-Sha $code))] = $exp; Save-State
    $qr = 'FCP1.{0}.{1}.{2}.{3}.{4}.{5}' -f $st.pub, $st.spub, (ConvertTo-U $code), $exp, $(if ($AllowPlain) { 'x' } else { '-' }), (ConvertTo-U $utf8.GetBytes($st.name))
    $html = @'
<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.9/; connect-src https://fastly.jsdelivr.net/npm/; style-src 'unsafe-inline'; img-src data:"><title>휴대폰 등록</title>
<body style="font-family:sans-serif;text-align:center;padding:24px"><h1>휴대폰 등록</h1><p>앱 → 설정 → 중계 PC 등록 → 등록 QR 찍기<br><b id="t"></b></p><div id="q" style="width:min(70vh,80vw);margin:auto">QR을 만드는 중…</div><p>등록할 직원에게만 보여 주세요. 한 번 쓰면 다시 쓸 수 없습니다.</p><details><summary>QR을 찍을 수 없을 때 쓰는 등록 문자</summary><textarea rows="6" style="width:80%" readonly>@QR@</textarea></details>
<script src="https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.9/dist/iife/writer/index.js" integrity="sha256-xdMJgXcQ8I+pZRXTBasgInDV1EZMa9d2Ptm7MYYu2FM=" crossorigin="anonymous"></script>
<script>const E=@EXP@,q=document.getElementById('q'),t=document.getElementById('t');const tick=()=>{const s=E-Date.now()/1000;t.textContent=s>0?Math.ceil(s/60)+'분 안에 찍어 주세요':'만료되었습니다. 새로 띄워 주세요';if(s<=0){document.querySelector('details').remove();q.textContent=''}};
(async()=>{try{const b=await(await fetch('https://fastly.jsdelivr.net/npm/zxing-wasm@3.1.9/dist/writer/zxing_writer.wasm')).arrayBuffer(),h=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',b))));if(h!=='NgJE8K4Yu9soX4n3bpOuTMnBmDwazOxz4rK76lmkSGw=')throw 0;ZXingWASM.prepareZXingModule({overrides:{wasmBinary:b}});const r=await ZXingWASM.writeBarcode('@QR@',{format:'QRCode',scale:4});const i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(r.svg);i.style.width='100%';q.replaceChildren(i)}catch(e){q.textContent='QR을 만들지 못했습니다. 인터넷 연결을 확인하거나 아래 등록 문자를 쓰세요'}tick();setInterval(tick,5000)})()</script></body></html>
'@
    $file = Join-Path $Root 'invite.html'; [IO.File]::WriteAllText($file, $html.Replace('@QR@', $qr).Replace('@EXP@', "$exp"), $utf8)
    Write-Log "invite ${Minutes}min plain=$([bool]$AllowPlain)"; if (-not $NoOpen) { Start-Process $file }; "등록 QR: $file (${Minutes}분 뒤 만료)"
  }
  'approve' {
    $r = Open-Sealed $Arg 'reg'; $o = $r.data; $h = Get-Hex (Get-Sha (ConvertFrom-U $o.code))
    if (-not $st.codes.ContainsKey($h) -or $st.codes[$h] -lt [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()) { throw '만료되었거나 이미 쓴 등록 QR입니다. 새 QR로 다시 신청해 주세요' }
    if ($st.devices.ContainsKey($r.from) -and $st.devices[$r.from].pub -cne $o.pub) { throw "기기 번호 $($r.from)는 이미 다른 휴대폰이 쓰고 있습니다" }
    $s = Get-Sha ([byte[]]($utf8.GetBytes("fc-check|$($st.kid)|") + (ConvertFrom-U $o.pub))); [Array]::Reverse($s, 0, 4); $no = ([BitConverter]::ToUInt32($s, 0) % 100000000).ToString('00000000')
    $nm = & $safe $o.name; "신청: $nm (기기 $($r.from))"
    if (-not $Check) { $Check = Read-Host '휴대폰 화면의 확인 번호 8자리를 입력하세요' }
    if (($Check -replace '\D', '') -cne $no) { Write-Log "approve FAIL check $($r.from)"; throw '확인 번호가 다릅니다. 승인하지 않았으니 휴대폰 화면을 직접 보거나 전화로 8자리를 확인하세요' }
    $st.codes.Remove($h); $st.devices[$r.from] = @{ name = $nm; pub = $o.pub; approved = (Get-Date); seen = (Get-Date); blocked = $false }; Save-State
    $inv = Join-Path $Root 'invite.html'; if (Test-Path -LiteralPath $inv) { Remove-Item -LiteralPath $inv }
    Write-Log "approve $($r.from)"; "승인했습니다: $nm ($($r.from))"
  }
  { $_ -in 'receive','recover' } {
    $repair = $Cmd -eq 'recover'
    if (-not (Test-Path -LiteralPath $Arg)) { throw "찾을 수 없습니다: $Arg" }
    if ($repair -and -not (Test-Path -LiteralPath $Arg -PathType Leaf)) { throw '복구할 원본 파일 하나를 지정하세요' }
    # 이전 버전이 대장 갱신 전에 멈추면 다른 번호로도 같은 자료가 들어올 수 있다.
    if (-not $repair) {
      foreach ($item in Get-ChildItem -LiteralPath $ready -Filter '*.dat' -File -Force) {
        if (-not $st.batches.ContainsKey($item.BaseName)) { throw (Get-UnlistedNotice $item.FullName) }
      }
    }
    $files = @(if (Test-Path -LiteralPath $Arg -PathType Container) { Get-ChildItem -LiteralPath $Arg -Filter '*.fc*.txt' -File | Sort-Object LastWriteTime } else { Get-Item -LiteralPath $Arg })
    if (-not $files.Count) { '받을 파일(.fc.txt)이 없습니다' }
    foreach ($f in $files) {
      $saving = $false
      try {
        $r = Open-Sealed $f.FullName 'batch'; $o = $r.data; $b = $r.id; $hash = Get-Hex (Get-Sha ($utf8.GetBytes($r.text)))
        if ($o.format -cne 'field-capture' -or $o.version -ne 1 -or $o.batch -cne $b -or -not $b.StartsWith("$($r.from)-", 'Ordinal') -or -not @($o.docs).Count) { throw '자료 형식이 잘못되었습니다' }
        $path = Join-Path $ready "$b.dat"
        $indexed = $st.batches.ContainsKey($b)
        $stored = Test-Path -LiteralPath $path -PathType Leaf
        if ($indexed) {
          if ($st.batches[$b] -cne $hash) { throw "묶음번호 $b 가 이미 있는데 내용이 다릅니다. 덮어쓰지 않았으니 원본과 ERP를 대조하세요" }
          if ($stored -or -not $repair) {
            $null = Read-Received $b
            "건너뜀  $($f.Name): 이미 받은 묶음"; continue
          }
        } elseif ($repair) {
          if (-not $stored) { throw '복구할 기록이 없습니다. 수신 명령을 사용하세요' }
          $prior = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path), $null, 'CurrentUser')
          if ((Get-Hex (Get-Sha $prior)) -cne $hash) { throw '복구 원본과 저장 자료가 달라 복구하지 않았습니다. 처음 받은 암호화 파일을 확인하세요' }
        } elseif ($stored) { throw '수신 대장을 먼저 복구하세요' }
        $n = 0; $src = @(foreach ($d in $o.docs) {
          $n++; if ($d.docId -cne "$b-$n" -or $d.by.device -cne $r.from) { throw '전송번호가 잘못되었습니다' }
          Get-SourceNumbers $d
        })
        if ($indexed) {
          foreach ($x in $src) { if ((Get-SourceOwner $x) -cne $b) { throw '수집번호가 대장과 달라 받지 않았습니다. 관리자와 수신 대장을 확인하세요' } }
        } else {
          $dup = @($src | Where-Object { Get-SourceOwner $_ }) + @($src | Group-Object | Where-Object Count -gt 1 | ForEach-Object Name)
          if ($dup.Count) { throw "이미 받은 자료가 다시 들어 있어 받지 않았습니다 ($(($dup | Select-Object -First 3) -join ', ')). ERP에 다시 입력하지 마세요" }
          $saving = $true
          $st.batches[$b] = $hash
          if ($st.ContainsKey('sources')) { foreach ($x in $src) { $st.sources[$x] = $b } }
          else {
            $entries = @{}
            foreach ($x in $src) { $entries[$x] = $b }
            Add-SourceIndex $entries
          }
          $st.devices[$r.from].seen = Get-Date
          Save-State # 수신 대장을 먼저 확정해 재사용을 막는다.
          $saving = $false
        }
        if (-not $stored) { Write-Received $b $r.text }
        if ($repair) { Write-Log "recover $b docs=$n"; "복구 완료 $b" }
        else { Write-Log "receive $b docs=$n"; "받음    $($f.Name): $($st.devices[$r.from].name), ERP 저장 ${n}번" }
      } catch {
        $reason = $_.Exception.Message
        if ($saving) {
          if ($archiveSession) { throw }
          $st = Import-Clixml -LiteralPath $stateFile
        }
        # 기기 이름과 파일명은 확인하는 화면에서만 보여 준다.
        $kind = switch -Regex ($reason) {
          '^승인되지|^차단된|다시 승인' { '기기'; break }
          '서명|다른 중계|중간에 바뀌' { '검증'; break }
          '이미 받은|이미 있는데' { '중복'; break }
          '복구|대장' { '대장'; break }
          '손상|형식|너무 큽니다' { '파일'; break }
          default { '확인 필요' }
        }
        Write-Log "REJECT $kind"; "거부    $($f.Name): $reason"
      }
    }
  }
  'show' { Read-Received $Arg }
  'devices' { if (-not $st.devices.Count) { '등록된 휴대폰이 없습니다' }; $st.devices.GetEnumerator() | Sort-Object { $_.Value.name } | ForEach-Object { [pscustomobject]@{ 기기 = $_.Key; 이름 = $_.Value.name; 승인 = $_.Value.approved.ToString('yyyy-MM-dd'); 마지막사용 = $_.Value.seen.ToString('yyyy-MM-dd'); 상태 = $(if ($_.Value.blocked) { '차단' } else { '사용' }) } } }
  'block' { if (-not $st.devices.ContainsKey($Arg)) { throw "등록되지 않은 기기 번호입니다: $Arg" }; $st.devices[$Arg].blocked = $true; Save-State; Write-Log "block $Arg"; "차단했습니다: $($st.devices[$Arg].name) ($Arg)" }
} } finally { if ($archiveSession) { Close-Archive $archiveSession }; $archiveSession = $null }
} finally {
  try { if ($archiveSession) { Close-Archive $archiveSession } } finally { $lock.Dispose() }
}
