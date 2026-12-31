# 자동입력의 기록을 읽기만 한다. 전표번호와 원본 수집번호가 모두 맞아야 저장으로 센다.
function Read-Marks($folder) {
  $marks=@{}
  $used=@{}
  if (!(Test-Path -LiteralPath $folder -PathType Container)) {
    $problems.Add('자동입력 기록 폴더 없음')
    return $marks
  }
  $handle=$null
  try {
    $lockPath=Join-Path $folder 'run.lock'
    if (!(Test-Path -LiteralPath $lockPath)) {throw '자동입력 잠금 파일이 없습니다'}
    $handle=[IO.File]::Open($lockPath,'Open','Read','None')
    $ranks=@{before=1;after=2;absent=3;done=4;retired=5}
    foreach ($file in Get-ChildItem -LiteralPath $folder -File -Force | Where-Object {$_.Name -like '*.mark' -or $_.Name -like '*.retired.dat'}) {
      if ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) {throw '연결 파일'}
      $raw=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file.FullName),$null,'CurrentUser')
      $m=$utf8.GetString($raw) | ConvertFrom-Json
      $round=if ($m.PSObject.Properties['round']) {[int]$m.round} else {0}
      $suffix=if ($round) {".$round"} else {''}
      if (!$ranks[$m.phase] -or $round -lt 0 -or $m.id -cnotmatch '\A[A-Z0-9-]{5,40}-[1-9][0-9]*\z' -or
          $file.Name -cne $(if ($m.phase -ceq 'retired') {"$($m.id).retired.dat"} else {"$($m.id)$suffix.$($m.phase).mark"}) -or $m.sources -isnot [array] -or !$m.sources.Count) {throw '전표 기록 확인'}
      if (!$m.PSObject.Properties['round']) { $m | Add-Member NoteProperty round 0 }
      $seen=@{}
      foreach ($n in $m.sources) {
        if ($n -isnot [string] -or $n -cnotmatch '\A[A-Z0-9-]{1,80}\z' -or $seen[$n] -or
            ($used[$n] -and $used[$n] -cne $m.id)) {throw '전표 수집번호 충돌'}
        $seen[$n]=$true
        $used[$n]=$m.id
      }
      if ($m.phase -ceq 'done' -and ($m.erpNo -isnot [string] -or $m.erpNo -cnotmatch '\A[A-Za-z0-9._/-]{1,60}\z')) {
        $problems.Add("전표번호 확인 $($m.id)")
        $m.erpNo=''
      }
      $old=$marks[$m.id]
      if ($old -and ($m.sources -join ',') -cne ($old.sources -join ',')) {throw '전표 수집번호 충돌'}
      if ($old -and $old.phase -ceq 'retired') {continue}
      if (!$old -or $m.phase -ceq 'retired' -or $round -gt $old.round -or ($round -eq $old.round -and $ranks[$m.phase] -gt $ranks[$old.phase])) {
        $marks[$m.id]=$m
      }
    }
    return $marks
  } catch {
    $problems.Add("자동입력 확인 불가 · $($_.Exception.Message)")
    return @{}
  } finally {if ($handle) {$handle.Dispose()}}
}
function New-Balance {
  $all=@{}
  function Line($no) {
    if (!$all.ContainsKey($no)) {
      $all[$no]=[pscustomobject]@{
        no=$no; scanned=0; sent=0; received=0; erp=0
        device=''; expected=''; packet=''; batch=''; doc=''; slip=''; reason=''
      }
    }
    $all[$no]
  }
  $phones=@{}
  foreach ($path in $Phone) {
    $sealed=Open-Sealed $path batch
    $book=$sealed.data
    if ($book.format -cne 'field-day' -or $book.version -ne 1 -or $book.device -cne $sealed.from -or
        $book.day -cne $Day -or $sealed.id -cne "$($sealed.from)-$($Day.Replace('-',''))-DAY" -or $book.lines -isnot [array]) {throw '대조 파일의 기기와 날짜를 확인하세요'}
    if ($phones[$book.device]) {throw '한 기기에서 보낸 대조 파일이 두 개입니다. 마지막 한 개만 고르세요'}
    $phones[$book.device]=$true
    foreach ($r in $book.lines) {
      if ($r.no -cnotmatch '\A[A-Z0-9-]{1,80}\z') {throw '휴대폰 수집번호 확인'}
      $l=Line $r.no
      if ($l.scanned) { $l.reason='휴대폰 수집번호 중복'; continue }
      $l.scanned=1
      $l.device=$book.device
      $l.expected=$r.batch
      $l | Add-Member NoteProperty record $r
      if ($r.batch -and $book.digests.PSObject.Properties[$r.batch]) {
        $l | Add-Member NoteProperty digest $book.digests.PSObject.Properties[$r.batch].Value
      }
    }
  }
  $signed=@{}
  $changed=@{}
  foreach ($path in $Sent) {
    $file=Open-Sealed $path batch
    $data=$file.data
    if ($data.format -cne 'field-capture' -or $data.version -ne 1 -or $data.batch -cne $file.id -or
        !$file.id.StartsWith("$($file.from)-",'Ordinal')) {throw '보낸 파일의 묶음번호를 확인하세요'}
    $hash=Get-Hex (Get-Sha ($utf8.GetBytes($file.text)))
    if ($data.docs -isnot [array] -or !$data.docs.Count) {throw '전달한 문서가 없습니다'}
    $used=@{}
    $index=0
    foreach ($doc in $data.docs) {
      $index++
      if ($doc.docId -cne "$($file.id)-$index" -or $doc.by.device -cne $file.from) {throw '전송번호와 기기 번호를 확인하세요'}
      foreach ($no in Get-SourceNumbers $doc) {
        if ($used[$no]) {throw '보낸 자료의 수집번호가 중복됩니다'}
        $used[$no]=$true
      }
    }
    # 재전송 때 겉봉투는 달라진다. 서명을 확인한 원문을 비교한다.
    if (($signed[$file.id] -and $signed[$file.id] -cne $hash) -or
        ($st.batches.ContainsKey($file.id) -and $st.batches[$file.id] -cne $hash)) {
      $changed[$file.id]=$true
    }
    $signed[$file.id]=$hash
    foreach ($row in Get-BoxRows $data) {
      if ($row.date -cne $Day) {continue}
      foreach ($n in $row.sources) {
        $l=Line $n
        if ($l.sent -and $l.packet -cne $file.id) {$l.reason='같은 수집번호를 여러 번 보냄'}
        if ($l.PSObject.Properties['digest'] -and $l.digest -cne $hash) {$l.reason='보낸 뒤 내용 변경'}
        $l.sent=1
        $l.packet=$file.id
      }
    }
  }
  $marks=Read-Marks $Journal
  $sourceSets=@{}
  foreach ($row in $rows) {
    if (!$sourceSets[$row.id]) { $sourceSets[$row.id]=[Collections.Generic.List[string]]::new() }
    foreach ($n in $row.sources) { $sourceSets[$row.id].Add($n) }
  }
  foreach ($row in $rows) {
    if ($row.date -cne $Day) {continue}
    $mark=$marks[$row.id]
    $sourceMatch=$mark -and ($mark.sources -join ',') -ceq ($sourceSets[$row.id] -join ',')
    [decimal]$qty=0
    [decimal]$bad=0
    $complete=$true
    foreach ($n in $row.sources) {
      $l=Line $n
      if ($l.scanned) {
        $qty+=[decimal]$l.record.qty
        if ($row.task -ceq 'prod') { $bad+=[decimal]$l.record.bad }
        if ($l.record.task -cne $row.task -or $l.record.lot -cne $row.lot) { $l.reason='휴대폰과 업무 또는 LOT 다름' }
      } else { $complete=$false }
      $l.doc=$row.id
      $l.batch=$row.batch
      if ($l.received) { $l.reason='수신 수집번호 중복' }
      $l.received=1
      # 검증된 수신 원본도 전송 사실의 증빙이다.
      $l.sent=1
      if ($l.packet -and $l.packet -cne $row.batch) { $l.reason='보낸 묶음과 받은 묶음 다름' }
      if ($l.PSObject.Properties['digest'] -and $l.digest -cne $st.batches[$row.batch]) { $l.reason='보낸 뒤 내용 변경' }
      if ($mark -and !$sourceMatch) { $l.reason='자동입력 수집번호 불일치' }
      if ($sourceMatch -and $mark.phase -ceq 'done' -and $mark.erpNo) {
        $l.erp=1
        $l.slip=$mark.erpNo
      }
    }
    if ($complete) {
      $qtyDiff=$row.qty -ne '' -and $qty -ne [decimal]$row.qty
      $badDiff=$row.task -ceq 'prod' -and $null -ne $row.bad -and $bad -ne [decimal]$row.bad
      $why=if ($qtyDiff -and $badDiff) {'휴대폰과 수신 양품·불량 수량 다름'}
           elseif ($badDiff) {'휴대폰과 수신 불량 수량 다름'}
           elseif ($qtyDiff) {'휴대폰과 수신 수량 다름'}
           elseif ($row.task -ceq 'prod' -and $null -eq $row.bad -and $bad) {'수신 불량 수량 열 확인'}
      if ($why) { foreach ($n in $row.sources) { (Line $n).reason=$why } }
    }
  }
  foreach ($l in $all.Values) {
    if ($changed[$l.packet] -or $changed[$l.batch]) { $l.reason='같은 묶음번호의 내용 다름' }
    if ($l.reason) {continue}
    $l.reason=if (!$l.scanned) { '휴대폰 대조 자료 없음' }
      elseif (!$l.expected -and $l.sent) { '보낸 뒤 되돌림 또는 이전 백업' }
      elseif (!$l.expected) { '휴대폰 보내기 대기' }
      elseif (!$l.sent) { '묶음만 확인됨 · 보냈는지 확인 필요' }
      elseif (!$l.received) { '보낸 파일 미수신' }
      elseif ($l.expected -cne $l.batch) { '휴대폰과 수신 묶음 다름' }
      elseif ($l.erp -and $l.record.PSObject.Properties['reply'] -and $l.record.reply -and $l.record.reply -cne 'done') { '전표 확인, 휴대폰 결과 미반영' }
      elseif ($l.erp) { '일치' }
      elseif ($marks[$l.doc] -and $marks[$l.doc].phase -ceq 'retired') { '휴대폰에서 고치도록 돌려줌' }
      elseif ($marks[$l.doc]) { '저장 여부와 전표 확인' }
      elseif ($l.record.status -eq 'done') { '휴대폰 완료, 전표 미확인' }
      else { '받음 · ERP 전표 확인 필요' }
  }
  foreach ($id in $marks.Keys) {
    if (!$sourceSets[$id]) { $problems.Add("수신 원본 없는 자동입력 기록 $id · 작업일 확인") }
  }
  @($all.Values | Sort-Object no)
}
function Show-Balance($lines) {
  $counts=foreach ($stage in 'scanned','sent','received','erp') { @($lines | Where-Object { $_.$stage }).Count }
  "$Day 업무 마감 · 수집번호 기준 · 찍음 $($counts[0]) / 보냄 $($counts[1]) / 받음 $($counts[2]) / 전표 $($counts[3])"
  '보냄은 보낸 파일이나 받은 원본으로, ERP 저장은 전표로 확인합니다. 합친 줄은 원래 수집번호별로 셉니다.'
  if (!$lines.Count) { '대조할 수집번호가 없습니다' }
  foreach ($l in $lines) {
    "$($l.no)  $($l.scanned) / $($l.sent) / $($l.received) / $($l.erp)  $($l.reason)  $($l.doc) $($l.slip)"
  }
}
