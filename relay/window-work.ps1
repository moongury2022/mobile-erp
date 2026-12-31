# 중계 PC 창이 뒤에서 하는 일. 한 번에 하나씩 돌고 결과 하나를 돌려준다. 중계 도구의 안내는 바꾸지 않고 그대로 전한다.
param([Parameter(Mandatory)][string]$Action,[string]$Value='',[string]$Code='',$Marks,$Slips,$Layout,[switch]$NoOpen)
$ErrorActionPreference='Stop'
. "$PSScriptRoot\auto\store.ps1"
. "$PSScriptRoot\auto\result.ps1"
. "$PSScriptRoot\auto\cells.ps1"
$root=Join-Path $env:USERPROFILE 'FieldRelay'
$records=Join-Path $env:LOCALAPPDATA 'FieldRelayAuto'
# 다른 창이나 자동입력이 잠깐 쓰는 중이면 3초까지 기다린다.
function Invoke-Relay([hashtable]$with){
    for($i=0;;$i++){
        try{return (& "$PSScriptRoot\relay.ps1" @with)}
        catch{if($i -ge 20 -or $_.Exception.Message -notmatch '^다른 창에서'){throw};Start-Sleep -Milliseconds 150}
    }
}
function Edit-Journal([scriptblock]$change){
    $lock=$null
    for($i=0;!$lock;$i++){
        try{$lock=Open-Journal $records $Marks}
        catch [IO.IOException]{
            if($i -ge 20){throw '다른 창이나 자동입력이 전표를 넣고 있습니다. 끝난 뒤 다시 누르세요'}
            Start-Sleep -Milliseconds 150
        }
    }
    try{
        . $change
        $Marks.Refresh($records) # 방금 쓴 결과까지 목록에 바로 보이게 한다
    }finally{$lock.Dispose()}
}
function Read-Batch([string]$batch){(Invoke-Relay @{Cmd='show';Arg=$batch})|ConvertFrom-Json}
function Read-Ledger {
    for($i=0;;$i++){
        try{return Import-Clixml -LiteralPath (Join-Path $root 'state.xml')}catch{if($i -ge 9){throw};Start-Sleep -Milliseconds 60}
    }
}
$ok=$true
$message=''
$rows=@()
$doc=$null
try{
    if($Action -in 'show','start','saved','absent','failed','give'){
        $batch=$Value -replace '-\d+\z',''
        $capture=Read-Batch $batch
        $doc=$capture.docs|Where-Object {$_.docId -ceq $Value}
        if(!$doc){throw '이 묶음에 없는 전송번호입니다'}
    }
    switch($Action){
        'setup' {
            [void](Invoke-Relay @{Cmd='setup';Name=$Value})
            $message='처음 설정했습니다. 받을 폴더를 고르고, 휴대폰 탭에서 등록 QR을 띄우세요.'
        }
        'invite' {
            [void](Invoke-Relay @{Cmd='invite';NoOpen=$NoOpen})
            $message='등록 QR을 띄웠습니다. 30분 안에 직원의 휴대폰으로 찍으세요.'
        }
        'approve' {$message=@(Invoke-Relay @{Cmd='approve';Arg=$Value;Check=$Code})[-1]}
        'block' {$message=@(Invoke-Relay @{Cmd='block';Arg=$Value})[-1]}
        'devices' {
            $rows=@(Invoke-Relay @{Cmd='devices'}|Where-Object {$_ -isnot [string]})
            $message="등록한 휴대폰 $($rows.Count)대입니다."
        }
        'receive' {
            # 아직 옮기는 중인 파일이면 여기서 멈추고 다음에 다시 받는다.
            $text=[IO.StreamReader]::new([IO.File]::Open($Value,'Open','Read','Read'))
            try{$isReg=$text.ReadToEnd() -match '"kind":"reg"'}finally{$text.Dispose()}
            if($isReg){$message='등록 신청 파일입니다.';$rows=@('reg');break}
            try{$message=@(Invoke-Relay @{Cmd='receive';Arg=$Value}) -join "`n"}
            catch{if($_.Exception.Message -notmatch '^수신 대장에 없는 파일'){throw};$message="거부    $($_.Exception.Message)"}
            # 받다가 PC가 꺼졌던 묶음은 같은 원본이 다시 왔을 때 이어서 받는다.
            if($message -match '수신 대장과 자료가 달라|수신 대장에 없는 파일'){
                $again=@(Invoke-Relay @{Cmd='recover';Arg=$Value}) -join "`n"
                if($again -match '^복구'){$message=$again}
            }
            $rows=@(if($message -match '^거부'){$ok=$false;'refused'}else{'kept'})
        }
        'open' {
            $state=Read-Ledger
            $ledger=$state.batches
            $rows=@([string]$state.name)
            if(!(Test-Path -LiteralPath (Join-Path $records 'first.dat'))){Edit-Journal {Set-First @($ledger.get_Keys())}}
            $Slips.Load((Join-Path $root 'ready'),$ledger)
            $Marks.Refresh($records)
        }
        'start' {
            # 붙일 글을 만들지 못하는 전표는 시작 기록을 남기지 않는다.
            [void](Get-Head $doc)
            [void](Get-Table $doc $Layout)
            Edit-Journal {Write-Mark $doc before;Write-Result $capture}
            $message="넣기 시작했습니다. ERP에서 신규를 누르고 위에서부터 붙여 넣으세요."
        }
        'saved' {
            Edit-Journal {Resolve-Entry $doc saved $Code;Write-Result $capture}
            $message="전표번호 $Code(으)로 저장했다고 적었습니다."
        }
        'absent' {
            Edit-Journal {Resolve-Entry $doc absent;Write-Result $capture}
            $message='저장하지 않았다고 적었습니다. 넣을 전표로 돌아갔습니다.'
        }
        'failed' {
            Edit-Journal {
                $phase=$history[$doc.docId].phase
                if($phase -in 'done','retired'){throw '벌써 끝난 전표입니다'}
                if($phase -in 'before','after' -or (Test-Unknown $doc @(Get-Sources $doc))){Resolve-Entry $doc absent}
                Write-Result $capture $doc.docId failed $Code
            }
            $message="못 넣음($Code)으로 적었습니다. 휴대폰에 돌려주면 거기서 고칠 수 있습니다."
        }
        'give' {
            Edit-Journal {Write-Result $capture}
            [void](Invoke-Relay @{Cmd='result';Arg=$batch;NoOpen=$NoOpen})
            $Marks.Refresh($records)
            $message="결과 QR을 띄웠습니다. 휴대폰에서 ERP 보내기 → 이 묶음 → 결과 QR 찍기를 누르세요. 그 단추가 없으면 휴대폰의 설정 → 기능 고르기에서 '중계 결과와 정정'을 켜세요."
        }
    }
}catch{
    $ok=$false
    $message=$_.Exception.Message
}
[pscustomobject]@{Ok=$ok;Message=$message;Rows=$rows;Doc=$doc}
