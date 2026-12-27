# 연결한 복구 파일 하나를 쓰는 동안만 받는다. 복사본끼리는 서로를 볼 수 없다.
if (!('NewPcVault' -as [type])) { Add-Type -Path "$PSScriptRoot\NewPcVault.cs" }
Add-Type -AssemblyName System.Security
function Test-MonthDue([datetime]$stamp,[datetime]$now) { $now -ge $stamp.AddMonths(1) }
function Lock-Archive($path,[switch]$Local) {
    $guard = if ($Local) { Join-Path $path '.lock' } else { "$path.lock" }
    try {
        # 이 호출이 만든 임시 파일만 잠금을 풀 때 지운다.
        if ([IO.File]::Exists($guard)) {
            return [IO.File]::Open($guard,'Open','ReadWrite','None')
        }
        [IO.FileStream]::new($guard,[IO.FileMode]::CreateNew,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None,4096,[IO.FileOptions]::DeleteOnClose)
    } catch { throw '되살리기 파일을 다른 창에서 사용 중이거나 저장소 연결이 끊겼습니다.' }
}
function Read-Archive($path) {
    if (![IO.File]::Exists($path)) { throw '되살리기 파일을 연결해 주세요.' }
    if ([IO.FileInfo]::new($path).Length -gt 67108864) { throw '되살리기 파일이 너무 큽니다.' }
    , [IO.File]::ReadAllBytes($path)
}
# 구간과 구간에 들지 않는 예외 번호는 한 벌로만 저장하고 비교한다.
function Get-SourceFields($table) {
    if ($table.ContainsKey('sources')) {
        if ($table['sources'] -is [hashtable] -and !$table.ContainsKey('spans') -and !$table.ContainsKey('sourceRest')) {
            return 'sources'
        }
    } elseif ($table['spans'] -is [hashtable] -and $table['sourceRest'] -is [hashtable]) {
        return 'spans','sourceRest'
    }
    throw '수집번호 대장 형식 오류'
}
function Get-Book($bytes,$secret) {
    $data = [NewPcVault]::Read($bytes,$secret)
    try {
        $book = [Management.Automation.PSSerializer]::Deserialize([Text.UTF8Encoding]::new($false,$true).GetString($data))
        if ($book.owner -cnotmatch '^[0-9a-f]{32}$' -or $book.revision -lt 1 -or
            $book.saved -isnot [datetime] -or $book.devices -isnot [hashtable] -or
            $book.batches -isnot [hashtable]) { throw '대장 형식 오류' }
        $null = Get-SourceFields $book
        $book
    } finally { [Array]::Clear($data,0,$data.Length) }
}
function Assert-Book($state,$book) {
    # 같은 판 번호여도 손상된 로컬 대장으로 정상 파일을 덮어쓰지 않는다.
    $errorText = '대장 내용이 다릅니다. 수신을 멈추고 원본 파일과 ERP를 대조하세요.'
    if (!$state.archive.ContainsKey('hold') -or $state.archive.hold -isnot [bool]) { throw $errorText }
    # 이전 판은 이 칸이 없으며 복구할 때 항상 대기 상태로 새로 쓴다.
    if ($book.ContainsKey('hold') -and ($book.hold -isnot [bool] -or $state.archive.hold -ne $book.hold)) { throw $errorText }
    $public = [Convert]::FromBase64String($book.pub.Replace('-','+').Replace('_','/')+'==')
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $kid = [BitConverter]::ToString($sha.ComputeHash($public),0,8).Replace('-','').ToLowerInvariant() }
    finally { $sha.Dispose() }
    if (!$state.ContainsKey('kid') -or $state.kid -cne $kid) { throw $errorText }
    if ($state.name -cne $book.name -or $state.archive.saved -ne $book.saved -or
        $state.archive.baseline -ne $book.baseline) { throw $errorText }
    $fields = @(Get-SourceFields $book)
    if (($fields -join ',') -cne ((Get-SourceFields $state) -join ',')) { throw $errorText }
    foreach ($field in @('batches','devices') + $fields) {
        $left = $state[$field]
        $right = $book[$field]
        if ($left.get_Count() -ne $right.get_Count()) { throw $errorText }
        foreach ($id in $right.get_Keys()) {
            if (!$left.ContainsKey($id)) { throw $errorText }
            if ($field -eq 'devices') {
                foreach ($key in 'name','pub','approved','seen','blocked') {
                    if ($left[$id][$key] -cne $right[$id][$key]) { throw $errorText }
                }
            } elseif ($left[$id] -cne $right[$id]) { throw $errorText }
        }
    }
}
function Open-Archive($state) {
    $a = $state.archive
    $mutex = Lock-Archive $a.path
    $secret = $null
    try {
        $bytes = Read-Archive $a.path
        $secret = [Security.Cryptography.ProtectedData]::Unprotect($a.protected,$null,'CurrentUser')
        $book = Get-Book $bytes $secret
        if ($book.owner -cne $state.id) { throw '다른 PC에서 되살린 대장입니다. 이 PC를 중지하세요.' }
        if ($book.revision -ne $a.revision -or $book.pub -cne $state.pub -or $book.spub -cne $state.spub) {
            throw '대장 판이 다릅니다. 두 PC를 멈추고 최신 파일과 ERP를 대조하세요.'
        }
        Assert-Book $state $book
        if (Test-MonthDue $a.saved ([datetime]::UtcNow)) {
            Write-Warning '마지막 저장에서 한 달이 지났습니다. newpc.ps1 save로 암호를 확인하고 다시 저장하세요.'
        }
        @{guard=$mutex; bytes=$bytes; secret=$secret}
    } catch {
        if ($secret) { [Array]::Clear($secret,0,$secret.Length) }
        $mutex.Dispose()
        throw
    }
}
function Close-Archive($session) {
    [Array]::Clear($session.secret,0,$session.secret.Length)
    $session.guard.Dispose()
}
function Write-Archive($session,$state,[switch]$First) {
    $a = $state.archive
    $book = @{
        owner=$state.id; name=$state.name; pub=$state.pub; spub=$state.spub
        devices=$state.devices; batches=$state.batches
        revision=($a.revision+1); saved=$a.saved; baseline=$a.baseline; hold=$a.hold
    }
    foreach ($k in (Get-SourceFields $state)) { $book[$k]=$state[$k] }
    $xml = [Management.Automation.PSSerializer]::Serialize($book,6)
    $data = [Text.Encoding]::UTF8.GetBytes($xml)
    try { $next = [NewPcVault]::Write($session.bytes,$session.secret,$data) }
    finally { [Array]::Clear($data,0,$data.Length) }
    if ($next.Length -gt 67108864) { throw '대장이 64MB를 넘습니다. 수신을 멈추고 보관 방법을 확인하세요.' }
    $tmp = $a.path + '.' + [guid]::NewGuid().ToString('N')
    $stream = [IO.File]::Open($tmp,'CreateNew','Write','None')
    try {
        try { $stream.Write($next,0,$next.Length); $stream.Flush($true) } finally { $stream.Dispose() }
        if ($First) { [IO.File]::Move($tmp,$a.path) }
        else { [IO.File]::Replace($tmp,$a.path,[NullString]::Value) }
    } finally { if ([IO.File]::Exists($tmp)) { [IO.File]::Delete($tmp) } }
    $a.revision = $book.revision
    $session.bytes = $next
}
