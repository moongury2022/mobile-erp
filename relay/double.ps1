# receive 대신 이 명령을 쓰면 수신을 마친 뒤 상자 후보를 알려 준다.
[CmdletBinding()]
param(
  [string]$Receive,
  [string]$Root=(Join-Path $env:USERPROFILE 'FieldRelay'),
  [ValidateRange(1,1440)][int]$NearMinutes=5,
  [string]$Day,
  [string[]]$Phone=@(),
  [string[]]$Sent=@(),
  [string]$Journal=(Join-Path $env:LOCALAPPDATA 'FieldRelayAuto'),
  [switch]$AsObject
)
$ErrorActionPreference='Stop'
$relay=Join-Path $PSScriptRoot 'relay.ps1'
$Root=(Resolve-Path -LiteralPath $Root).Path
# 명령의 날짜를 잘못 적었을 때 수신만 먼저 확정되는 일을 막는다.
if ($Day) {
  try { [void][datetime]::ParseExact($Day,'yyyy-MM-dd',[Globalization.CultureInfo]::InvariantCulture) }
  catch { throw '작업일을 2026-12-24처럼 실제 날짜로 적어 주세요' }
} elseif ($Phone.Count -or $Sent.Count) { throw '작업일을 고르세요' }
$before=@{}
$receipts=@()
if ($Receive) {
  $before=(Import-Clixml -LiteralPath "$Root\state.xml").batches
  $receipts=@(& $relay receive $Receive -Root $Root -NoOpen)
  if (!$AsObject) { $receipts }
}
# 서명과 대장 확인은 중계 본체와 한 가지 방법으로만 한다.
$null=. $relay devices -Root $Root -NoOpen
function Get-Cell($doc,$values,$key) {
  foreach ($field in $doc.head) { if ($field.field -ceq $key) { return $field.value } }
  for ($j=0; $j -lt $doc.columns.Count; $j++) {
    if ($doc.columns[$j].field -ceq $key) { return $values[$j] }
  }
}
function Get-BoxRows($capture) {
  foreach ($doc in $capture.docs) {
    $null=Get-SourceNumbers $doc
    $first=[DateTimeOffset]::Parse($doc.captured.from)
    $last=[DateTimeOffset]::Parse($doc.captured.to)
    if ($last -lt $first) { throw '수집 시각 순서 오류' }
    for ($i=0; $i -lt $doc.rows.Count; $i++) {
      $values=$doc.rows[$i]
      if ($values.Count -ne $doc.columns.Count) { throw '열 수 확인' }
      $qty=Get-Cell $doc $values qty
      $bad=Get-Cell $doc $values bad
      $code=([string](Get-Cell $doc $values code)).Trim()
      $name=$spec=''
      if ($code) { $item="품번 $code" }
      else {
        $name=([string](Get-Cell $doc $values name)).Trim()
        $spec=([string](Get-Cell $doc $values spec)).Trim()
        $item="품명 $name · 규격 $spec"
      }
      $date=Get-Cell $doc $values date
      $parsed=[datetime]::MinValue
      if ($Day -and ![datetime]::TryParseExact([string]$date,'yyyy-MM-dd',[Globalization.CultureInfo]::InvariantCulture,[Globalization.DateTimeStyles]::None,[ref]$parsed) -and $undated.Add([string]$doc.docId)) {
        $problems.Add("작업일 확인 $($doc.docId) · 날짜가 없는 줄은 마감 건수에서 뺐습니다")
      }
      $lot=[string](Get-Cell $doc $values lot)
      $wh=Get-Cell $doc $values wh
      $partner=Get-Cell $doc $values partner
      $source=@($doc.sources[$i])
      $qtyKey=if ($null -ne $qty) { ([decimal]$qty).ToString('G29',[Globalization.CultureInfo]::InvariantCulture) } else { '' }
      # 표시용 문자열로 묶으면 품명 끝과 규격 앞의 공백을 구별할 수 없다.
      $key=ConvertTo-Json -Compress -InputObject @($doc.task,$code,$name,$spec,$lot,$qtyKey)
      $range=$first.LocalDateTime.ToString('MM-dd HH:mm:ss')
      if ($last -ne $first) { $range+='~'+$last.LocalDateTime.ToString('MM-dd HH:mm:ss') }
      $evidence="$($doc.by.name) [$($doc.by.device)] 업무일 $date · $range $partner $wh · $($doc.docId) $($i+1)줄 · $($source.Count)건 $($source -join ',')"
      [pscustomobject]@{
        batch=$capture.batch; device=$doc.by.device; id=$doc.docId; task=$doc.task
        date=$date; hasItem=[bool]($code -or $name); item=$item; lot=$lot; qty=$qtyKey; bad=$bad
        sources=$source; first=$first; last=$last; evidence=$evidence; key=$key
      }
    }
  }
}
$problems=[Collections.Generic.List[string]]::new()
$undated=[Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
$guard=[IO.File]::Open("$Root\.lock",'OpenOrCreate','ReadWrite','None')
try {
  $st=Import-Clixml -LiteralPath $stateFile
  $rows=@(foreach ($b in $st.batches.Keys) {
    try {
      $verified=(Read-Received $b) | ConvertFrom-Json
      $batchRows=@(Get-BoxRows $verified)
      $batchRows
    } catch { $problems.Add("수신 확인 필요 $b · $($_.Exception.Message)") }
  })
  foreach ($f in Get-ChildItem -LiteralPath $ready -Filter '*.dat' -File -Force) {
    if (!$st.batches.ContainsKey($f.BaseName)) { $problems.Add("대장에 없는 수신 파일 $($f.BaseName)") }
  }
} finally { $guard.Dispose() }
$group=[Collections.Hashtable]::new([StringComparer]::Ordinal)
$suspects=@(foreach ($row in ($rows | Sort-Object first,id)) {
  if ($row.qty -eq '' -or !$row.hasItem) { $problems.Add("품목 또는 수량 열 확인 $($row.id)"); continue }
  if (!$group[$row.key]) { $group[$row.key]=[Collections.Generic.List[object]]::new() }
  $bucket=$group[$row.key]
  for ($i=$bucket.Count-1; $i -ge 0; $i--) {
    $other=$bucket[$i]
    $gap=[math]::Max(0.0,($row.first-$other.last).TotalSeconds)
    if ($gap -gt $NearMinutes*60) { $bucket.RemoveAt($i); continue }
    if ($row.device -ceq $other.device -or ($before.ContainsKey($row.batch) -and $before.ContainsKey($other.batch))) {continue}
    if ($Day -and $row.date -ne $Day -and $other.date -ne $Day) {continue}
    [pscustomobject]@{
      task=@{matin='자재입고';matout='자재투입';prod='생산실적';ship='출고';move='창고이동';count='실사'}[$row.task];item=$row.item;lot=$row.lot;qty=$row.qty;gap=$gap
      evidence=$other.evidence+"`n"+$row.evidence
    }
  }
  $bucket.Add($row)
})
$lines=@()
if ($Day) {
  . "$PSScriptRoot\balance.ps1"
  $lines=@(New-Balance)
  if (!$AsObject) { Show-Balance $lines }
}
if (!$AsObject) {
  foreach ($s in $suspects) {
    "같은 상자인지 확인하세요 · $($s.task) $($s.item) LOT $($s.lot) 수량 $($s.qty) · 문서를 모은 시각 차이 $($s.gap)초"
    $s.evidence
    '다른 상자일 수 있어 수신은 유지했습니다. 라벨과 실제 상자 수를 확인하세요.'
  }
  foreach ($p in $problems) { Write-Warning $p }
}
if ($AsObject) { [pscustomobject]@{receipts=$receipts;lines=$lines;suspects=$suspects;problems=$problems.ToArray()} }
