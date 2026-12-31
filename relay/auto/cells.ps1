# 받은 전표를 ERP에 붙일 글로 바꾼다. 휴대폰마다 열 순서가 달라도 이 PC에 정해 둔 순서로 다시 놓는다.
# $layout은 업무마다 하나씩 둔 열 목록이다: field, label, blank(붙일 때 비워 둠). field가 비어 있으면 사람이 끼워 넣은 빈 열이다.
function Format-Cell($doc,$col,$value){
    if($null -eq $value -or $value -is [array] -or $value -is [pscustomobject]){throw "$($col.label) 칸의 값이 없습니다"}
    $v=[string]$value
    switch -CaseSensitive ([string]$col.type){
        'lookup' {
            # 휴대폰에 ERP 번호를 등록해 둔 이름은 번호로 붙인다.
            if($v -and $doc.codes -and $doc.codes.PSObject.Properties[$col.field]){
                foreach($prop in $doc.codes.($col.field).PSObject.Properties){if($prop.Name.Equals($v)){$v=[string]$prop.Value;break}}
            }
        }
        'number' {if($v -cnotmatch '\A\d+(\.\d{1,4})?\z'){throw "$($col.label) 칸이 숫자가 아닙니다 ($v)"}}
        # ERP 날짜 칸이 줄표를 받지 않는 일이 있어 숫자만 붙인다.
        'date' {
            $day=[datetime]::MinValue
            if(![datetime]::TryParseExact($v,'yyyy-MM-dd',[cultureinfo]::InvariantCulture,'None',[ref]$day)){throw "$($col.label) 칸이 날짜가 아닙니다 ($v)"}
            $v=$day.ToString('yyyyMMdd',[cultureinfo]::InvariantCulture)
        }
        'skip' {$v=''}
        {$_ -cin 'text','fixed'} {}
        default {throw "$($col.label) 칸의 종류를 알 수 없습니다"}
    }
    if($v -match '[\p{Cc}\p{Cf}\u2028\u2029]'){throw "$($col.label) 칸에 보이지 않는 글자가 있습니다"}
    if(!$v.Trim() -and $col.field -cin 'code','partner','qty'){throw "$($col.label) 칸이 비어 있습니다"}
    $v
}
function Get-Head($doc){
    foreach($col in $doc.head){[pscustomobject]@{label=[string]$col.label;value=[string]$col.value;copy=Format-Cell $doc $col $col.value}}
}
# 이름이 같은 열이 둘일 수 있는 고정값과 빈 열만 제목까지 견준다.
function Get-ColumnKey($col){if($col.field -cin 'fix','blank'){"$($col.field)|$($col.label)"}else{[string]$col.field}}
function New-Layout($doc){
    foreach($col in $doc.columns){[pscustomobject]@{field=[string]$col.field;label=[string]$col.label;blank=$col.role -cne 'input'}}
}
# 열 목록의 자리마다 이 전표의 몇 번째 열인지 돌려준다. 끼워 넣은 빈 열은 -1이다.
function Get-Order($doc,$layout){
    $left=[Collections.Generic.List[int]]@(0..($doc.columns.Count-1))
    $missing=@()
    $order=@(foreach($col in $layout){
        if(!$col.field){-1;continue}
        $key=Get-ColumnKey $col
        $found=@($left|Where-Object {(Get-ColumnKey $doc.columns[$_]) -ceq $key})
        if($found.Count){[void]$left.Remove($found[0]);$found[0]}else{$missing+=$col.label}
    })
    if($missing.Count -or $left.Count){
        $say=@()
        if($missing.Count){$say+="없는 열: $($missing -join ', ')"}
        if($left.Count){$say+="더 있는 열: $(@($left|ForEach-Object {$doc.columns[$_].label}) -join ', ')"}
        throw "이 전표의 열이 이 PC에 정해 둔 열과 다릅니다 ($($say -join ' / ')). 휴대폰의 ERP 열이 바뀌었으면 고치도록 돌려주고, ERP 화면이 바뀌었으면 붙일 열 순서를 다시 정하세요"
    }
    ,$order
}
function Get-Table($doc,$layout){
    $order=Get-Order $doc $layout
    $qty=$bad=[decimal]0
    foreach($col in $doc.head){if($col.field -ceq 'qty'){$qty+=[decimal]$col.value};if($col.field -ceq 'bad'){$bad+=[decimal]$col.value}}
    if(!@($doc.rows).Count -or $doc.rows.Count -ne $doc.check.rows){throw '줄 수가 휴대폰에서 보낸 것과 다릅니다'}
    $lines=foreach($row in $doc.rows){
        if($row.Count -ne $doc.columns.Count){throw '줄마다 칸 수가 다릅니다'}
        for($i=0;$i -lt $row.Count;$i++){
            if($doc.columns[$i].field -ceq 'qty'){$qty+=[decimal]$row[$i]}
            if($doc.columns[$i].field -ceq 'bad'){$bad+=[decimal]$row[$i]}
        }
        @(for($i=0;$i -lt $order.Count;$i++){
            if($order[$i] -lt 0 -or $layout[$i].blank){''}
            else{
                $v=Format-Cell $doc $doc.columns[$order[$i]] $row[$order[$i]]
                # 표에 붙일 때 맨 앞 따옴표는 칸을 묶는 표시로 읽힌다.
                if($v.StartsWith('"')){'"'+$v.Replace('"','""')+'"'}else{$v}
            }
        }) -join "`t"
    }
    $has=@($doc.head.field)+@($doc.columns.field)
    if(($has -ccontains 'qty' -and $qty -ne $doc.check.qty) -or ($has -ccontains 'bad' -and $bad -ne $doc.check.bad)){throw '줄을 더한 수량이 휴대폰에서 보낸 합계와 다릅니다'}
    $lines -join "`r`n"
}
