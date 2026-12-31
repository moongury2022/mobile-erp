# 전표를 넣기 시작하고 저장한 기록. 중계 PC 창과 자동입력이 함께 쓴다.
Add-Type -AssemblyName System.Security
if(!('RelayJournal' -as [type])){Add-Type -Path "$PSScriptRoot\Journal.cs" -ReferencedAssemblies System.Core,System.Security,System.Web.Extensions}
$utf=[Text.UTF8Encoding]::new($false,$true)
function Get-Stamp { [datetime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ss.fffZ') }
function Write-Atomic($name,[byte[]]$bytes,[switch]$Replace){
    $dest=Join-Path $journal $name
    $temp=Join-Path $journal ([guid]::NewGuid().ToString()+'.tmp')
    $bytes=[Security.Cryptography.ProtectedData]::Protect($bytes,$null,'CurrentUser')
    $stream=[IO.File]::Open($temp,'CreateNew','Write','None')
    try{
        $stream.Write($bytes,0,$bytes.Length)
        $stream.Flush($true)
    }finally{$stream.Dispose()}
    if($Replace -and [IO.File]::Exists($dest)){[IO.File]::Replace($temp,$dest,[NullString]::Value)}
    else{[IO.File]::Move($temp,$dest)}
}
function Read-Private($path){
    , [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,'CurrentUser')
}
# 기록 폴더를 잠그고 읽는다. 읽어 둔 기록($known)을 넘기면 새로 생긴 것만 읽는다.
function Open-Journal($dir,$known=[RelayJournal]::new()){
    $script:journal=$dir
    $folder=[IO.DirectoryInfo]::new($dir)
    if(!$folder.Exists -or !$folder.GetAccessControl('Access').AreAccessRulesProtected){
        $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User
        $acl=[Security.AccessControl.DirectorySecurity]::new()
        $acl.SetAccessRuleProtection($true,$false)
        $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
        $folder=[IO.Directory]::CreateDirectory($dir,$acl)
        $folder.SetAccessControl($acl)
    }
    if($folder.Attributes -band [IO.FileAttributes]::ReparsePoint){throw '기록 폴더가 다른 곳에 연결되어 있어 쓰지 않습니다'}
    $handle=[IO.File]::Open((Join-Path $dir 'run.lock'),'OpenOrCreate','ReadWrite','None')
    try{
        $known.Refresh($dir)
        $script:marks=$known
        $script:history=$known.History
        $script:used=$known.Used
        $handle
    }catch{$handle.Dispose();throw}
}
# 창을 처음 열 때의 시각과 그때 받아 둔 묶음번호를 한 번만 적는다.
function Set-First([string[]]$batches){
    if([IO.File]::Exists((Join-Path $journal 'first.dat'))){return}
    Write-Atomic 'first.dat' $utf.GetBytes((@{at=Get-Stamp;batches=@($batches|Where-Object {$_})}|ConvertTo-Json -Compress))
    $marks.Refresh($journal)
}
function Get-Sources($doc){
    foreach($line in $doc.sources){
        if($line -isnot [array] -or !$line.Count){throw '수집번호가 없습니다'}
        foreach($src in $line){
            if($src -isnot [string] -or $src -cnotmatch '\A[A-Z0-9-]{1,80}\z'){throw '수집번호 형식이 다릅니다'}
            $src
        }
    }
}
function Test-Unknown($doc,[string[]]$sources){
    !$history[$doc.docId] -and $marks.Unknown(($doc.docId -replace '-\d+\z',''),$doc.captured.from,$sources)
}
function Test-Fresh($doc){
    [string[]]$sources=@(Get-Sources $doc)
    if(!$sources.Count){throw '수집번호가 없습니다'}
    if($marks.Broken[$doc.docId]){throw "$($marks.Broken[$doc.docId]). ERP 비고에서 전송번호를 찾아 확인하세요"}
    $old=$history[$doc.docId]
    if($old){
        if($old.phase -eq 'retired'){throw '휴대폰에서 고치도록 돌려준 전송번호입니다'}
        if($old.phase -ne 'absent'){throw '벌써 넣기 시작한 전송번호입니다'}
        if(($old.sources -join ',') -cne ($sources -join ',')){throw '예전 기록과 수집번호가 다릅니다'}
    }
    $seen=@{}
    foreach($src in $sources){
        if(($used[$src] -and $used[$src] -cne $doc.docId) -or $seen[$src]){throw "다른 전표에서 쓴 수집번호입니다 ($src)"}
        $seen[$src]=$true
    }
    $twin=$marks.Twin($doc.docId,$sources)
    if($twin){throw "같은 자료를 전표 $twin 에서 벌써 넣었습니다"}
    if($marks.Broken.Count -and $sources -cmatch '-R\z'){throw '읽지 못한 기록이 있어 고쳐 다시 보낸 전표를 시작하지 않습니다'}
    if(Test-Unknown $doc $sources){throw '이 창을 쓰기 전에 찍은 전표라 벌써 넣었을 수 있습니다. ERP 비고에서 전송번호를 찾아 확인하세요'}
}
function Write-Mark($doc,$phase,$no=''){
    if($phase -eq 'before'){Test-Fresh $doc}
    $rec=@{id=$doc.docId;phase=$phase;at=Get-Stamp;sources=@(Get-Sources $doc);erpNo=$no}
    $previous=$history[$doc.docId]
    $rec.round=[int]$previous.round
    if($phase -eq 'before' -and $previous){$rec.round++}
    if($phase -eq 'absent' -or ($phase -eq 'done' -and $manualResolution)){
        $rec.actor=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    }
    $suffix=if($rec.round){".$($rec.round)"}else{''}
    Write-Atomic "$($doc.docId)$suffix.$phase.mark" $utf.GetBytes(($rec|ConvertTo-Json -Compress))
    $marks.Refresh($journal)
}
# 사람이 ERP를 보고 저장했는지 정한다. 넣기 시작했거나, 벌써 넣었을 수 있는 전표에만 쓴다.
function Resolve-Entry($doc,[ValidateSet('saved','absent')]$decision,$no=''){
    [string[]]$sources=@(Get-Sources $doc)
    $record=$history[$doc.docId]
    $open=$record -and $record.phase -in 'before','after' -and ($record.sources -join ',') -ceq ($sources -join ',')
    $twin=$marks.Twin($doc.docId,$sources)
    if($record -and $record.phase -in 'done','retired'){throw '벌써 끝난 전표라 정할 대상이 아닙니다'}
    if(!$open -and !$twin -and !(Test-Unknown $doc $sources)){throw '저장 여부를 정할 대상이 아닙니다'}
    $manualResolution=$true
    if($decision -eq 'saved'){
        if($no -cnotmatch '\A[A-Z0-9._/-]{1,60}\z'){throw '전표번호는 영문 대문자, 숫자, 줄표(-), 점, 빗금(/)만 적습니다'}
        Write-Mark $doc done $no
    }else{
        if($no){throw '저장하지 않은 전표에는 전표번호를 적지 않습니다'}
        Write-Mark $doc absent
    }
}
