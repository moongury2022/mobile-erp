# 기록에서 묶음의 결과를 만든다. relay.ps1 result가 서명해 휴대폰으로 돌려준다.
function Write-Result($capture,$active='',$state='check',$note='화면과 전송번호를 확인하세요'){
    $previous=@{}
    if(Test-Path -LiteralPath (Join-Path $journal "$($capture.batch).result.dat")){
        foreach($entry in (Read-Result $capture.batch).results){
            if($entry.status -ceq 'failed'){$previous[$entry.docId]=$entry}
        }
    }
    $items=@(foreach($item in $capture.docs){
        $rec=$history[$item.docId]
        $status='queued'
        $no=$message=''
        $at=Get-Stamp
        $prior=$previous[$item.docId]
        if($rec -and $rec.phase -ne 'absent'){
            $at=$rec.at
            if($rec.phase -eq 'done'){$status='done';$no=$rec.erpNo}
            # 다시 돌려줄 때도 처음 고른 까닭이 휴대폰에 보여야 한다.
            elseif($rec.phase -eq 'retired'){$status='failed';$message=if($prior){$prior.message}else{'정정 대상. 원본 재입력 금지'}}
            else{$status='check';$message='저장 여부를 비고에서 조회하세요'}
        }elseif($active -ceq $item.docId){$status=$state;$message=$note}
        elseif($prior){
            $status='failed'
            $message=$prior.message
            $at=$prior.at
        }
        [ordered]@{docId=$item.docId;status=$status;erpNo=$no;message=$message;at=$at}
    })
    $data=[ordered]@{format='field-result';version=1;batch=$capture.batch;results=$items}
    Write-Atomic "$($capture.batch).result.dat" $utf.GetBytes(($data|ConvertTo-Json -Depth 5)) -Replace
}
function Read-Result($batch){
    if($batch -cnotmatch '\A[A-Z0-9-]{5,40}\z'){throw '묶음번호를 확인하세요'}
    $data=$utf.GetString((Read-Private (Join-Path $journal "$batch.result.dat")))|ConvertFrom-Json
    if($data.batch -cne $batch -or $data.format -cne 'field-result' -or $data.version -ne 1){throw '결과 형식이 다릅니다'}
    $data
}
