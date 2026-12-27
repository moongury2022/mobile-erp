# 휴면 기한을 보기만 한다. 실제 수신 허용 여부는 relay.ps1이 결정한다.
param([string]$Root = (Join-Path $env:USERPROFILE 'FieldRelay'))
$ErrorActionPreference='Stop'
Set-StrictMode -Version 2
$IDLE = 90
$stateFile=Join-Path $Root 'state.xml'
if (-not (Test-Path -LiteralPath $stateFile)) { throw '먼저 relay.ps1 setup을 실행하세요' }
# 원본은 통째로 교체되므로 한 번만 읽고 잠금 파일도 만들지 않는다.
$snapshot = Import-Clixml -LiteralPath $stateFile
if ($snapshot.devices -isnot [Collections.IDictionary]) { throw '등록 목록을 확인하세요' }
if (!$snapshot.devices.Count) { '등록된 휴대폰이 없습니다'; return }
$now = Get-Date
foreach ($entry in $snapshot.devices.GetEnumerator() | Sort-Object Key) {
  $device = $entry.Value
  $label = '자료 확인'; $nameText = ''; $lastText = ''; $dueText = ''; $left = $null
  if ($device -is [Collections.IDictionary]) {
    if ($device['name'] -is [string]) { $nameText = $device['name'] -replace '[\p{C}]','' }
    # 기간 안내만 한다. 필수 등록 정보가 없는 행에는 기한을 표시하지 않는다.
    $complete = $entry.Key -cmatch '\A[2-9A-Z]{5}\z' -and $device['name'] -is [string] -and
                $device['approved'] -is [datetime] -and $device['pub'] -is [string] -and
                $device['pub'] -cmatch '\A[A-Za-z0-9_-]{86}\z'
    $seen = $device['seen']
    if ($seen -is [datetime] -and $seen -le [datetime]::MaxValue.AddDays(-$IDLE)) {
      $lastText = $seen.ToString('yyyy-MM-dd HH:mm:ss')
      $due = $seen.AddDays($IDLE)
      if ($complete -and $device['blocked'] -is [bool] -and !$device['blocked']) {
        if ($seen -gt $now) { $label = '시각 확인' }
        else {
          $dueText = $due.ToString('yyyy-MM-dd HH:mm:ss')
          $left = [int][Math]::Ceiling([Math]::Max(0.0, ($due - $now).TotalDays))
          # 수신은 정확히 90일일 때까지 허용한다.
          $label = if (($now - $seen).TotalDays -gt $IDLE) { '재승인 필요' }
                   elseif ($left -le 7) { '재승인 예정' }
                   else { '기한 이내' }
        }
      }
    }
    if ($device['blocked'] -is [bool] -and $device['blocked']) { $label = '차단' }
  }
  [pscustomobject]@{ 기기 = $entry.Key; 이름 = $nameText; 상태 = $label; 마지막사용 = $lastText; 남은일수 = $left; 기한 = $dueText }
}
