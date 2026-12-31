#requires -Version 5.1
# 중계 PC 창. 휴대폰 승인, 자료 받기, ERP에 넣기, 결과 돌려주기를 한 창에서 한다.
# 처음에는 powershell -ExecutionPolicy Bypass -File window.ps1 로 열고, '처음 설정' 탭에서 바탕화면 바로가기를 만든다.
param([switch]$Test) # 시험할 때만 쓴다. 창을 띄우지 않고 돌아간다.
$ErrorActionPreference='Stop'
Add-Type -AssemblyName PresentationFramework,PresentationCore,WindowsBase,System.Windows.Forms,System.Security
# 바로가기로 열면 까만 창이 없어, 열지 못한 까닭을 따로 띄운다.
trap{if(!$Test){[void][Windows.Forms.MessageBox]::Show("중계 PC 창을 열지 못했습니다. relay 폴더를 통째로 두었는지 확인하세요.`n`n$($_.Exception.Message)",'중계 PC 창')};break}
if(!('RelaySlips' -as [type])){Add-Type -Path "$PSScriptRoot\auto\Journal.cs","$PSScriptRoot\Slips.cs" -ReferencedAssemblies System.Core,System.Security,System.Web.Extensions}
. "$PSScriptRoot\auto\cells.ps1"
$root=Join-Path $env:USERPROFILE 'FieldRelay'
$records=Join-Path $env:LOCALAPPDATA 'FieldRelayAuto'
$markup=[IO.File]::ReadAllText("$PSScriptRoot\window.xaml")
$window=[Windows.Markup.XamlReader]::Parse($markup)
if(Test-Path -LiteralPath "$PSScriptRoot\..\icon-192.png"){$window.Icon=[Windows.Media.Imaging.BitmapFrame]::Create([uri](Resolve-Path -LiteralPath "$PSScriptRoot\..\icon-192.png").Path)}
$ui=@{}
foreach($m in [regex]::Matches($markup,'x:Name="(\w+)"')){$ui[$m.Groups[1].Value]=$window.FindName($m.Groups[1].Value)}
$space=[RunspaceFactory]::CreateRunspace()
$space.Open()
$slips=[RelaySlips]::new()
$marks=[RelayJournal]::new()
# Id 보고 있는 전표, Doc 그 전표의 내용, Working 이 창에서 넣고 있는 전표, Ask 되묻는 중인 일
$me=@{Job=$null;Queue=[Collections.ArrayList]::new();Id='';Doc=$null;Shown='';Working='';Ask='';Copied=@{};Clip=0
    Look=$null;Every=2;Next=[datetime]::MinValue;Manual=$false;Asked=0;Got=0;Steady=@{};Refused=@{};Regs=@{};Away=$false;Sign='';Rebind=$false;Leave=$false;Failure=''
    Stuck=@{receive=[Collections.Generic.HashSet[string]]::new();open=[Collections.Generic.HashSet[string]]::new()};Why=@()}
# 이 PC에 남기는 설정: 받을 폴더, 벌써 받은 파일, 업무마다 붙일 열 순서
$kept=@{folder='';watch=$false;files=@{};columns=@{}}

function Write-Notice([string]$text){
    $ui.Status.Text=$text
    $log="$(Get-Date -Format HH:mm:ss)  $text`r`n"+$ui.Log.Text
    $ui.Log.Text=$log.Substring(0,[math]::Min(18000,$log.Length))
}
function Read-Kept {
    if(!(Test-Path -LiteralPath "$root\window.json")){return}
    try{
        $o=[IO.File]::ReadAllText("$root\window.json")|ConvertFrom-Json
        $kept.folder=[string]$o.folder
        $kept.watch=[bool]$o.watch
        foreach($p in $o.files.PSObject.Properties){$kept.files[$p.Name]=[string]$p.Value}
        foreach($p in $o.columns.PSObject.Properties){$kept.columns[$p.Name]=[object[]]@($p.Value)}
    }catch{Write-Notice '창 설정을 읽지 못해 처음 상태로 시작합니다. 받을 폴더와 붙일 열 순서를 다시 확인하세요.'}
}
function Save-Kept {
    if(!(Test-Path -LiteralPath "$root\state.xml")){return}
    foreach($path in @($kept.files.Keys)){if(!(Test-Path -LiteralPath $path)){$kept.files.Remove($path)}}
    [IO.File]::WriteAllText("$root\window.json.tmp",($kept|ConvertTo-Json -Depth 5))
    if(Test-Path -LiteralPath "$root\window.json"){[IO.File]::Replace("$root\window.json.tmp","$root\window.json",[NullString]::Value)}
    else{[IO.File]::Move("$root\window.json.tmp","$root\window.json")}
}

# ---- 뒤에서 하는 일. 사람이 누른 일은 하나씩만 받고, 스스로 받는 일보다 먼저 한다.
function Add-Work([string]$action,[string]$value='',[string]$code='',[switch]$Silent,[switch]$First){
    if(!$Silent -and @(@($me.Job)+@($me.Queue)|Where-Object {$_ -and !$_.Silent}).Count){throw '앞의 일을 하는 중입니다. 잠시 뒤 다시 누르세요.'}
    $job=@{Action=$action;Value=$value;Code=$code;Silent=$Silent.IsPresent}
    if($First -or !$Silent){$me.Queue.Insert(0,$job)}else{[void]$me.Queue.Add($job)}
}
function Start-Work($job){
    $with=@{Action=$job.Action;Value=$job.Value;Code=$job.Code;Marks=$marks;Slips=$slips;NoOpen=$Test.IsPresent}
    if($job.Action -eq 'start'){$with.Layout=$me.Layout}
    $job.PS=[PowerShell]::Create()
    $job.PS.Runspace=$space
    [void]$job.PS.AddCommand("$PSScriptRoot\window-work.ps1").AddParameters($with)
    $job.Handle=$job.PS.BeginInvoke()
    $me.Job=$job
    $ui.Busy.IsIndeterminate=!$job.Silent -or $job.Action -eq 'receive'
}
function Complete-Work($job,$result){
    # 스스로 되풀이하는 일이 같은 까닭으로 막히면 한 번만 알리고, 막힌 동안은 위쪽에 남겨 둔다.
    $told=$false
    if($job.Silent -and $me.Stuck.ContainsKey($job.Action)){
        if($result.Ok){$me.Stuck[$job.Action].Clear()}
        elseif(!$result.Rows){$told=!$me.Stuck[$job.Action].Add($result.Message)}
    }
    if(!$job.Silent -or (!$result.Ok -and !$told) -or $result.Message -match '^(받음|복구)'){Write-Notice $result.Message}
    switch($job.Action){
        'setup' {if($result.Ok){Save-Kept;Add-Work open -Silent}}
        'open' {
            if(!$result.Ok){return}
            $ui.PcName.Text=$result.Rows[0]
            $ui.PcName.IsReadOnly=$true
            $ui.Setup.IsEnabled=$false
            Update-List
        }
        'show' {
            if($job.Value -cne $me.Id){return}
            $me.Doc=$result.Doc
            # 이 업무를 처음 넣을 때만 열 순서를 펼쳐 보여 준다.
            $ui.Order.IsExpanded=$me.Doc -and !$kept.columns[$me.Doc.task]
            Show-Slip
        }
        'receive' {
            if($result.Message -match '^(받음|복구)'){$me.Got++}
            elseif(!$result.Ok -and $me.Why -cnotcontains $result.Message){$me.Why+=$result.Message}
            switch($result.Rows){
                'kept' {$kept.files[$job.Value]=$job.Code}
                'refused' {$me.Refused[$job.Value]=$job.Code}
                'reg' {
                    $me.Regs[$job.Value]=$job.Code
                    # 등록 QR은 30분만 쓸 수 있으므로 오래된 신청은 알리지 않는다.
                    if([IO.File]::GetLastWriteTime($job.Value) -gt [datetime]::Now.AddDays(-1)){
                        $ui.File.Text=$job.Value
                        Write-Notice '휴대폰 등록 신청이 왔습니다. 휴대폰 탭에서 확인 번호 8자리를 적고 승인하세요.'
                    }
                }
            }
            if(!@($me.Queue|Where-Object {$_.Action -eq 'receive'}).Count){
                if($me.Asked){Write-Notice ((@("파일 $($me.Asked)개를 보고 $($me.Got)개를 새로 받았습니다.")+@($me.Why|Select-Object -First 3)) -join "`n")}
                $me.Asked=0
                $me.Why=@()
                Save-Kept
                Add-Work open -Silent
            }
        }
        'approve' {
            if(!$result.Ok){return}
            # 승인 전이라 받지 않은 파일을 다시 받아 본다.
            $me.Refused.Clear()
            $f=[IO.FileInfo]$job.Value
            $kept.files[$job.Value]="$($f.Length)|$($f.LastWriteTimeUtc.Ticks)"
            Save-Kept
            $ui.File.Clear()
            Add-Work devices -Silent
        }
        'devices' {$ui.Phones.ItemsSource=[object[]]$result.Rows}
        'block' {Add-Work devices -Silent}
        'start' {
            if($result.Ok){
                $me.Working=$job.Value
                $me.Copied.Clear()
                $kept.columns[$me.Doc.task]=[object[]]$me.Layout
                Save-Kept
            }
            Update-List
        }
        {$_ -in 'saved','absent','failed','give'} {
            if($_ -eq 'give'){$me.Shown=''}
            if($result.Ok -and $_ -ne 'give'){
                Clear-Copy
                if($me.Working -ceq $job.Value){$me.Working=''}
                if($me.Id -ceq $job.Value){$ui.ErpNo.Clear()}
            }
            Update-List
        }
    }
    $me.Sign=Get-Sign
}
function Clear-Waiting {foreach($job in @($me.Queue|Where-Object {$_.Silent})){$me.Queue.Remove($job)}}
# 자동입력이나 다른 창이 바꾼 것이 있는지 보는 표시
function Get-Sign {
    @(foreach($path in "$root\state.xml","$root\ready",$records){[IO.Directory]::GetLastWriteTimeUtc($path).Ticks}) -join '|'
}
function Invoke-Beat {
    if($me.Job){
        if(!$me.Job.Handle.IsCompleted){return}
        $job=$me.Job
        try{
            $out=$job.PS.EndInvoke($job.Handle)
            if($out.Count -ne 1){throw "하던 일($($job.Action))을 마치지 못했습니다. $($job.PS.Streams.Error)"}
        }finally{
            $job.PS.Dispose()
            $me.Job=$null
            $ui.Busy.IsIndeterminate=$false
        }
        Complete-Work $job $out[0]
        Show-Summary
        return
    }
    if($me.Queue.Count){
        $job=$me.Queue[0]
        $me.Queue.RemoveAt(0)
        Start-Work $job
        return
    }
    if($me.Leave){$window.Close();return}
    if($me.Look){if($me.Look.IsCompleted){Read-Look};return}
    if([datetime]::Now -lt $me.Next -or !(Test-Path -LiteralPath "$root\state.xml")){return}
    $me.Next=[datetime]::Now.AddSeconds($me.Every)
    if($me.Sign -cne (Get-Sign)){Add-Work open -Silent;return}
    if($kept.folder -and ($me.Manual -or $kept.watch)){$me.Look=[RelaySlips]::Look($kept.folder)}
}
# 폴더를 본 결과. 크기와 시각이 두 번 같아야 다 옮겨진 파일로 본다.
function Read-Look {
    $look=$me.Look
    $manual=$me.Manual
    $me.Look=$null
    $me.Manual=$false
    if($look.IsFaulted){
        if($manual -or !$me.Away){Write-Notice "받을 폴더를 열 수 없습니다. 다시 연결되면 이어서 받습니다. ($($kept.folder))"}
        $me.Away=$true
        Show-Summary
        return
    }
    $me.Away=$false
    $new=0
    foreach($f in $look.Result){
        $path=$f.FullName
        $stamp="$($f.Length)|$($f.LastWriteTimeUtc.Ticks)"
        if($kept.files[$path] -ceq $stamp -or $me.Refused[$path] -ceq $stamp -or $me.Regs[$path] -ceq $stamp){continue}
        if(!$manual -and $me.Steady[$path] -cne $stamp){$me.Steady[$path]=$stamp;continue}
        Add-Work receive $path $stamp -Silent
        $new++
    }
    if($manual){
        $me.Asked=$new
        $me.Got=0
        if(!$new){Write-Notice '새로 받을 파일이 없습니다.'}
    }
    if(!$new){$me.Stuck.receive.Clear()}
    Show-Summary
}

# ---- 목록
function Show-Summary {
    $left=@($me.Queue|Where-Object {$_.Action -eq 'receive'}).Count
    $ui.Summary.Text=@(
        "넣을 전표 $($slips.Count('ready'))개"
        $look=$slips.Count(0)-$slips.Count('ready')-$slips.Count('doing')
        if($look){"확인할 전표 ${look}개"}
        if($me.Refused.Count){"받지 않은 파일 $($me.Refused.Count)개"}
        if($left){"받는 중 (${left}개 남음)"}elseif($me.Away){'폴더를 열 수 없음'}elseif($me.Stuck.open.Count){'목록을 읽지 못하는 중'}elseif($me.Stuck.receive.Count){'파일을 받지 못하는 중'}elseif($kept.watch -and $kept.folder){'폴더 지켜보는 중'}else{'폴더를 지켜보지 않음'}
    ) -join '  ·  '
}
function Show-List {
    $rows=$slips.Show($ui.Search.Text.Trim(),$ui.Finished.IsChecked,$ui.Before.IsChecked)
    if([RelaySlips]::Differ($rows,$ui.List.ItemsSource)){
        # 자료가 새로 와도 보던 자리를 지킨다.
        $scroll=if([Windows.Media.VisualTreeHelper]::GetChildrenCount($ui.List)){[Windows.Media.VisualTreeHelper]::GetChild($ui.List,0).Child}
        $at=if($scroll){$scroll.VerticalOffset}
        $me.Rebind=$true
        try{
            $ui.List.ItemsSource=$rows
            $ui.List.SelectedItem=$slips.Find($me.Id)
        }finally{$me.Rebind=$false}
        if($scroll){$scroll.ScrollToVerticalOffset($at)}
    }
    $ui.Finished.Content="끝난 전표 $($slips.Count(1))개"
    $ui.Before.Content="창을 쓰기 전 전표 $($slips.Count(2))개"
    $ui.Before.Visibility=if($slips.Count(2)){'Visible'}else{'Collapsed'}
}
function Update-List {
    $slips.Judge($marks,$me.Working)
    if($me.Working -and $slips.Find($me.Working).Case -cne 'doing'){$me.Working=''}
    Show-List
    if($me.Shown -cne (Get-Look)){Close-Ask;Show-Slip}
    Show-Summary
}
# 고른 전표의 상태. 바뀌지 않았으면 다시 그리지 않아 되묻는 칸과 보던 자리가 그대로 남는다.
function Get-Look {
    $s=$slips.Find($me.Id)
    if($s){"$($s.Id)|$($s.Case)|$($s.Why)|$($me.Working)|$($slips.Tally($s.Batch))"}
}
function Select-Slip([string]$id){
    Close-Ask
    $me.Id=$id
    $me.Doc=$null
    $me.Copied.Clear()
    $ui.ErpNo.Clear()
    $me.Rebind=$true
    try{
        $ui.List.SelectedItem=$slips.Find($id)
        if($ui.List.SelectedItem){$ui.List.ScrollIntoView($ui.List.SelectedItem)}
    }finally{$me.Rebind=$false}
    foreach($job in @($me.Queue|Where-Object {$_.Action -eq 'show'})){$me.Queue.Remove($job)}
    $s=$slips.Find($id)
    if($s -and $s.Case -ne 'fault'){Add-Work show $id -Silent -First}
    if($s.Case -eq 'twin'){$ui.ErpNo.Text=$marks.History[$s.Other].erpNo}
    Show-Slip
    $ui.Pane.ScrollToTop()
}

# ---- 고른 전표
function Get-View($on){if($on){'Visible'}else{'Collapsed'}}
function New-Text([string]$text){$t=[Windows.Controls.TextBlock]::new();$t.Text=$text;$t}
function Show-Slip {
    $me.Shown=Get-Look
    $s=$slips.Find($me.Id)
    $ui.Empty.Visibility=Get-View (!$s)
    $ui.Pane.Visibility=Get-View $s
    if(!$s){return}
    $doc=$me.Doc
    $case=$s.Case
    $unfit=$wrong='' # 열이 다름, 값이 이상함
    if($doc){
        $me.Layout=if($kept.columns[$doc.task]){$kept.columns[$doc.task]}else{@(New-Layout $doc)}
        try{[void](Get-Order $doc $me.Layout)}catch{$unfit=$_.Exception.Message}
        if(!$unfit){try{[void](Get-Head $doc);[void](Get-Table $doc $me.Layout)}catch{$wrong="$($_.Exception.Message). 넣지 말고 '못 넣음'으로 돌려주세요."}}
    }
    $memo=!$doc -or @(@($doc.head)+@($doc.columns)|Where-Object {$_.field -ceq 'memo'}).Count
    $todo=$case -eq 'ready' -or ($case -eq 'failed' -and !$s.Other)
    $wait=$todo -and $me.Working
    $ui.SlipTitle.Text=$s.Title
    $ui.SlipSub.Text=if($doc.screen){"$($s.Sub)  ·  ERP 화면: $($doc.screen)"}else{$s.Sub}
    $ui.SlipId.Text=$s.Id
    $ui.Notice.Text=@(
        $s.Why
        if($wait){'넣는 중인 전표가 있습니다. 그 전표부터 저장했는지 적으세요.'}
        if($s.Group -ne 1){$unfit;$wrong}
        if(!$memo -and $case -in 'started','unknown'){'이 전표에는 비고 칸이 없어 전송번호로 찾을 수 없습니다. 작업일, 거래처, 수량으로 찾으세요.'}
    ).Where({$_}) -join "`n"
    $ui.NoticeBox.Visibility=Get-View $ui.Notice.Text
    $ui.GoOther.Visibility=Get-View ($s.Other -or $wait)
    $ui.GoOther.Tag=if($s.Other){$s.Other}else{$me.Working}
    $ui.Refit.Visibility=Get-View ($unfit -and $s.Group -ne 1)
    $ui.Start.Visibility=Get-View $todo
    $ui.Start.IsEnabled=$doc -and !$unfit -and !$wrong -and !$me.Working
    $ui.Data.Visibility=Get-View $doc
    if($doc){Show-Data $doc ($case -eq 'doing' -and !$unfit -and !$wrong) $unfit}
    $ui.Finish.Visibility=Get-View ($case -in 'doing','started','unknown','twin')
    $ui.Absent.Visibility=Get-View ($case -ne 'twin')
    $ui.FailedOnly.Visibility=Get-View ($case -in 'ready','failed','part')
    $ui.ErpLabel.Content=if($case -eq 'doing'){'ERP에 저장한 뒤 전표번호를 적습니다'}elseif($case -eq 'twin'){'벌써 저장한 전표번호'}else{'ERP에 있으면 전표번호를 적습니다'}
    $ui.Saved.Content=if($case -eq 'doing'){'저장했음'}else{'이미 ERP에 있음'}
    $ui.Absent.Content=if($case -eq 'doing'){'저장 안 했음'}else{'ERP에 없음'}
    $ui.GiveText.Text=$slips.Tally($s.Batch)
    $ui.Give.IsEnabled=$slips.HasResult($s.Batch)
    $ui.GiveFile.IsEnabled=Test-Path -LiteralPath "$root\$($s.Batch).result.txt"
}
function Show-Data($doc,[bool]$copy,[string]$unfit){
    $ui.HeadLabel.Text=if($copy){'위쪽 칸 (누르면 복사됩니다)'}else{'위쪽 칸'}
    $ui.Heads.Children.Clear()
    foreach($h in $(try{Get-Head $doc}catch{$doc.head|ForEach-Object {[pscustomobject]@{label=$_.label;value=[string]$_.value;copy=[string]$_.value}}})){
        if(!$h.copy){continue}
        $b=[Windows.Controls.Button]::new()
        $b.Content=New-Text "$(if($me.Copied[$h.label]){'✓ '})$($h.label)  $(if($h.copy -ceq $h.value -or $h.copy -ceq $h.value.Replace('-','')){$h.copy}else{"$($h.value) → $($h.copy)"})"
        $b.Tag=$h
        $b.IsEnabled=$copy
        $b.add_Click({param($from,$e) Invoke-Press Head $from.Tag})
        [void]$ui.Heads.Children.Add($b)
    }
    $ui.CopyTable.IsEnabled=$copy
    $ui.CopyTable.Content=if($me.Copied['표']){'✓ 표 복사(_T)'}else{'표 복사(_T)'}
    $ui.Total.Text="$($doc.check.rows)줄 · 합계 $($doc.check.qty)$(if($doc.check.bad){" · 불량 $($doc.check.bad)"})"
    # 열 순서가 맞지 않으면 휴대폰이 보낸 순서 그대로 보여 준다.
    $layout=if($unfit){@(New-Layout $doc)}else{$me.Layout}
    $order=Get-Order $doc $layout
    $ui.Table.Columns.Clear()
    for($i=0;$i -lt $order.Count;$i++){
        $c=[Windows.Controls.DataGridTextColumn]::new()
        $c.Header=New-Text $(if($order[$i] -lt 0){'(빈 열)'}elseif($layout[$i].blank){"$($layout[$i].label) (ERP가 채움)"}else{$layout[$i].label})
        $c.Binding=[Windows.Data.Binding]::new("[$i]")
        if($layout[$i].blank){$c.Foreground=[Windows.Media.Brushes]::Gray}
        $ui.Table.Columns.Add($c)
    }
    $lines=[Collections.Generic.List[string[]]]::new()
    foreach($row in $doc.rows){$lines.Add([string[]]@(foreach($at in $order){if($at -lt 0){''}else{[string]$row[$at]}}))}
    $ui.Table.ItemsSource=$lines
    $ui.Order.Visibility=Get-View (!$unfit)
    $picked=$ui.Columns.SelectedIndex
    $ui.Columns.ItemsSource=[string[]]@(for($i=0;$i -lt $layout.Count;$i++){"$($i+1).  $(if(!$layout[$i].field){'(빈 열)'}elseif($layout[$i].blank){"$($layout[$i].label)  - 비워 둠"}else{$layout[$i].label})"})
    $ui.Columns.SelectedIndex=[math]::Min($picked,$layout.Count-1)
}
function Set-Layout($layout,[int]$pick){
    $kept.columns[$me.Doc.task]=[object[]]@($layout)
    Save-Kept
    $me.Copied.Remove('표')
    Show-Slip
    $ui.Columns.SelectedIndex=$pick
}
function Copy-Text([string]$text,[string]$what){
    $data=[Windows.Forms.DataObject]::new()
    $data.SetText($text,'UnicodeText')
    # Windows 복사 기록과 다른 기기로 자료가 넘어가지 않게 한다.
    foreach($name in 'CanIncludeInClipboardHistory','CanUploadToCloudClipboard'){$data.SetData($name,[IO.MemoryStream]::new([byte[]]::new(4)))}
    [Windows.Forms.Clipboard]::SetDataObject($data,$true,10,50)
    $me.Clip=[RelaySlips]::GetClipboardSequenceNumber()
    Write-Notice "$what 복사했습니다. ERP에서 붙여 넣으세요 (Ctrl+V)."
}
function Clear-Copy {
    if($me.Clip -and $me.Clip -eq [RelaySlips]::GetClipboardSequenceNumber()){[Windows.Forms.Clipboard]::Clear()}
    $me.Clip=0
}

# ---- 되묻기. 되돌릴 수 없는 일은 여기서 한 번 더 고른다.
function Close-Ask {$me.Ask='';$ui.Ask.Visibility='Collapsed'}
function Open-Ask([string]$what,[string]$text,[string]$yes,[string]$no=''){
    $me.Ask=$what
    $ui.AskNo.Text=$no
    $ui.AskNo.Visibility=Get-View $no
    $ui.AskText.Text=$text
    $ui.Reasons.Visibility=Get-View ($what -eq 'failed')
    foreach($r in $ui.Reasons.Children){$r.IsChecked=$false}
    $ui.Yes.Content=$yes
    $ui.Ask.Visibility='Visible'
    $window.UpdateLayout()
    $ui.Ask.BringIntoView()
    [void]$(if($what -eq 'saved'){$ui.Yes}else{$ui.No}).Focus()
}
function New-Shortcut([string]$folder){
    $link=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $folder '중계 PC 창.lnk'))
    $link.TargetPath="$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
    $link.Arguments="-NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File `"$PSScriptRoot\window.ps1`""
    $link.WorkingDirectory=$PSScriptRoot
    $link.Save()
}
function Set-Folder([string]$path){
    $kept.folder=$path
    $ui.Folder.Text=$path
    $me.Refused.Clear()
    $me.Steady.Clear()
    $me.Next=[datetime]::MinValue
    Save-Kept
    Show-Summary
}
$press=@{
    Receive={
        if(!$kept.folder){$ui.Tabs.SelectedIndex=2;throw '받을 폴더를 먼저 고르세요.'}
        $me.Refused.Clear()
        $me.Manual=$true
        $me.Next=[datetime]::MinValue
    }
    CopyId={Copy-Text $me.Id '전송번호를'}
    GoOther={Select-Slip $ui.GoOther.Tag}
    Refit={
        $blank=@{}
        foreach($c in $me.Layout){$blank[(Get-ColumnKey $c)]=$c.blank}
        $new=@(New-Layout $me.Doc)
        foreach($c in $new){if($blank.ContainsKey((Get-ColumnKey $c))){$c.blank=$blank[(Get-ColumnKey $c)]}}
        Set-Layout $new 0
        $ui.Order.IsExpanded=$true
        Write-Notice '이 전표의 열로 다시 정했습니다. ERP 표의 열 순서와 같은지 아래에서 맞춰 보세요.'
    }
    Start={Add-Work start $me.Id}
    Head={param($h) Copy-Text $h.copy "$($h.label) $($h.copy)";$me.Copied[$h.label]=$true;Show-Slip}
    CopyTable={Copy-Text (Get-Table $me.Doc $me.Layout) "표 $($me.Doc.check.rows)줄을";$me.Copied['표']=$true;Show-Slip}
    Up={
        $i=$ui.Columns.SelectedIndex
        if($i -gt 0){$l=@($me.Layout);$l[$i-1],$l[$i]=$l[$i],$l[$i-1];Set-Layout $l ($i-1)}
    }
    Down={
        $i=$ui.Columns.SelectedIndex
        if($i -ge 0 -and $i -lt $me.Layout.Count-1){$l=@($me.Layout);$l[$i+1],$l[$i]=$l[$i],$l[$i+1];Set-Layout $l ($i+1)}
    }
    Blank={
        $i=$ui.Columns.SelectedIndex
        if($i -ge 0 -and $me.Layout[$i].field){$l=@($me.Layout);$l[$i]=[pscustomobject]@{field=$l[$i].field;label=$l[$i].label;blank=!$l[$i].blank};Set-Layout $l $i}
    }
    AddGap={
        $i=[math]::Max(0,$ui.Columns.SelectedIndex)
        $l=[Collections.ArrayList]@($me.Layout)
        $l.Insert($i,[pscustomobject]@{field='';label='';blank=$true})
        Set-Layout $l $i
    }
    DropGap={
        $i=$ui.Columns.SelectedIndex
        if($i -ge 0 -and !$me.Layout[$i].field){$l=[Collections.ArrayList]@($me.Layout);$l.RemoveAt($i);Set-Layout $l $i}
    }
    Saved={
        $no=($ui.ErpNo.Text -replace '\s','').ToUpperInvariant()
        if($no -cnotmatch '\A[A-Z0-9._/-]{1,60}\z'){[void]$ui.ErpNo.Focus();throw 'ERP가 붙인 전표번호를 적으세요. 영문, 숫자, 줄표(-), 점, 빗금(/)만 쓸 수 있습니다.'}
        $same=$slips.WithNumber($no,$me.Id)
        Open-Ask saved "$(if($same){"전표 $same 에도 이 번호를 적었습니다. "})ERP 화면의 전표번호와 같습니까? 적은 뒤에는 바꿀 수 없습니다." '네, 같습니다' $no
    }
    Absent={Open-Ask absent 'ERP에 이 전표가 없는 것을 확인했습니까? 있는데 없다고 적으면 같은 전표가 두 번 들어갑니다.' '네, ERP에 없습니다'}
    Failed={Open-Ask failed 'ERP에 저장하지 않은 전표만 적습니다. 저장했는지 모르면 먼저 ERP에서 찾아보세요. 까닭은 휴대폰에 그대로 보입니다.' '못 넣음으로 적기'}
    FailedOnly={Open-Ask failed '까닭을 고르세요. 휴대폰에 그대로 보입니다.' '못 넣음으로 적기'}
    No={Close-Ask}
    Yes={
        switch($me.Ask){
            'saved' {Add-Work saved $me.Id $ui.AskNo.Text}
            'absent' {Add-Work absent $me.Id}
            'failed' {
                $why=@($ui.Reasons.Children|Where-Object {$_.IsChecked})
                if(!$why.Count){throw '까닭을 하나 고르세요.'}
                Add-Work failed $me.Id $why[0].Content
            }
            'leave' {$me.Leave=$true;Clear-Waiting}
        }
        Close-Ask
    }
    Give={Add-Work give $me.Id}
    GiveFile={if(!$Test){Start-Process explorer.exe "/select,`"$root\$($me.Id -replace '-\d+\z','').result.txt`""}}
    Next={
        $s=$slips.Next($me.Id)
        if($s){Select-Slip $s.Id}else{Write-Notice '넣을 전표가 더 없습니다.'}
    }
    Invite={Add-Work invite}
    BrowseFile={
        $dlg=[Microsoft.Win32.OpenFileDialog]::new()
        $dlg.Filter='휴대폰 신청 파일|*.fc*.txt'
        if($kept.folder){$dlg.InitialDirectory=$kept.folder}
        if($dlg.ShowDialog($window)){$ui.File.Text=$dlg.FileName}
    }
    Approve={
        if(!$ui.File.Text){throw '휴대폰이 보낸 신청 파일을 고르세요.'}
        if(($ui.Code.Text -replace '\D','').Length -ne 8){throw '휴대폰 화면에 보이는 확인 번호 8자리를 적으세요.'}
        Add-Work approve $ui.File.Text $ui.Code.Text
        $ui.Code.Clear()
    }
    Devices={Add-Work devices}
    Block={
        $p=$ui.Phones.SelectedItem
        if(!$p){throw '차단할 휴대폰을 목록에서 고르세요.'}
        $ui.Confirm.Tag=$p.기기
        $ui.Question.Text="$($p.이름) ($($p.기기)) 휴대폰의 새 자료를 막을까요? 벌써 받은 전표는 그대로 있습니다."
        $ui.Confirm.Visibility='Visible'
    }
    BlockNow={Add-Work block $ui.Confirm.Tag;$ui.Confirm.Visibility='Collapsed'}
    Cancel={$ui.Confirm.Visibility='Collapsed'}
    Setup={Add-Work setup $ui.PcName.Text.Trim()}
    BrowseFolder={
        $dlg=[Windows.Forms.FolderBrowserDialog]::new()
        $dlg.Description='휴대폰이 보낸 파일이 저장되는 폴더를 고르세요'
        $dlg.SelectedPath=$kept.folder
        try{if($dlg.ShowDialog() -eq 'OK'){Set-Folder $dlg.SelectedPath}}finally{$dlg.Dispose()}
    }
    Watch={
        if($ui.Watch.IsChecked -and !$kept.folder){$ui.Watch.IsChecked=$false;throw '받을 폴더를 먼저 고르세요.'}
        $kept.watch=[bool]$ui.Watch.IsChecked
        Save-Kept
        Show-Summary
    }
    Shortcut={New-Shortcut ([Environment]::GetFolderPath('Desktop'));Write-Notice "바탕화면에 '중계 PC 창' 바로가기를 만들었습니다."}
    Finished={Show-List}
    Before={Show-List}
}
function Invoke-Press([string]$name,$with){
    $ui.Status.Text=''
    try{. $press[$name] $with}
    catch{
        if($Test -and $_.Exception -isnot [Management.Automation.RuntimeException]){$me.Failure="$name $($_.Exception.Message) $($_.ScriptStackTrace)"}
        Write-Notice $_.Exception.Message
    }
}
foreach($name in $press.Keys){if($ui[$name]){$ui[$name].add_Click({param($from,$e) Invoke-Press $from.Name})}}
$ui.List.add_SelectionChanged({if(!$me.Rebind -and $ui.List.SelectedItem){Select-Slip $ui.List.SelectedItem.Id}})
$ui.Search.add_TextChanged({Show-List})
$ui.Phones.add_SelectionChanged({$ui.Confirm.Visibility='Collapsed'})
$ui.Tabs.add_SelectionChanged({param($from,$e) if($e.OriginalSource -eq $ui.Tabs -and $ui.Tabs.SelectedIndex -eq 1 -and (Test-Path -LiteralPath "$root\state.xml")){Add-Work devices -Silent -First}})
$window.add_Closing({
    param($from,$e)
    if($me.Working -and !$me.Leave){
        $e.Cancel=$true
        $ui.Tabs.SelectedIndex=0
        if($me.Id -cne $me.Working){Select-Slip $me.Working}
        Open-Ask leave "넣는 중인 전표가 있습니다. 저장했는지 먼저 적어 주세요. 그대로 닫으면 다음에 '확인 필요'로 나옵니다." '그대로 닫기'
        return
    }
    if($me.Job){
        $e.Cancel=$true
        $me.Leave=$true
        Clear-Waiting
        Write-Notice '하던 일을 마치고 닫습니다.'
        return
    }
    $timer.Stop()
    Clear-Copy
    $space.Close()
})
$timer=[Windows.Threading.DispatcherTimer]::new()
$timer.Interval=[timespan]::FromMilliseconds(60)
$timer.add_Tick({
    try{Invoke-Beat}
    catch{
        if($Test){$me.Failure="$($_.Exception.Message) $($_.ScriptStackTrace)"}
        Write-Notice $_.Exception.Message
    }
})
$window.Dispatcher.add_UnhandledException({
    param($from,$e)
    $e.Handled=$true
    if($Test){$me.Failure="$($e.Exception.Message)"}
    Write-Notice $e.Exception.Message
})
Read-Kept
$ui.Folder.Text=$kept.folder
$ui.Watch.IsChecked=$kept.watch
Show-Summary
if(Test-Path -LiteralPath "$root\state.xml"){Add-Work open -Silent}else{$ui.Tabs.SelectedIndex=2}
$timer.Start()
if(!$Test){
    $area=[Windows.SystemParameters]::WorkArea
    $window.Width=[math]::Min($window.Width,$area.Width)
    $window.Height=[math]::Min($window.Height,$area.Height)
    [void]$window.ShowDialog()
}
