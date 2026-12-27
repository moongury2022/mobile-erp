# 같은 파일 묶음에는 같은 버전과 해시가 붙는다.
$ErrorActionPreference = 'Stop'
$u = [Text.UTF8Encoding]::new($false, $true)
$sha = [Security.Cryptography.SHA256]::Create()
function Get-Integrity($file) {
  $p = Join-Path $PSScriptRoot $file
  if ($file -notlike '*.png') {
    $t = [IO.File]::ReadAllText($p,$u)
    if ($t.Contains("`r")) { [IO.File]::WriteAllText($p,$t.Replace("`r",''),$u) }
  }
  'sha256-' + [Convert]::ToBase64String($sha.ComputeHash([IO.File]::ReadAllBytes($p)))
}
$packs = [ordered]@{}
if (Test-Path -LiteralPath "$PSScriptRoot\features") {
  foreach ($f in (Get-ChildItem -LiteralPath "$PSScriptRoot\features" -File -Filter '*.js' | Sort-Object Name)) {
    $id = $f.BaseName
    if ($f.Name -cnotmatch '^[a-z][a-z0-9-]*\.js$' -or $id -eq 'constructor') { throw "잘못된 기능 이름 $id" }
    $m = (Get-Content -LiteralPath $f.FullName -Encoding UTF8 -TotalCount 1) -replace '^// *','' | ConvertFrom-Json
    if ($m.name -isnot [string] -or !$m.name.Trim() -or $m.description -isnot [string] -or !$m.description.Trim() -or
        $m.roles -isnot [array] -or !$m.roles.Count -or $m.needs -isnot [array]) { throw "기능 설명을 확인하세요 $id" }
    foreach ($r in $m.roles) { if ($r -notin '생산','물류','관리자') { throw "쓰는 사람 오류 $id" } }
    $entry = [ordered]@{name=$m.name;description=$m.description;roles=$m.roles;needs=$m.needs;js=Get-Integrity "features/$id.js"}
    if (Test-Path -LiteralPath "$PSScriptRoot\features\$id.css") { $entry.css = Get-Integrity "features/$id.css" }
    $packs[$id] = $entry
  }
}
$seen = @{}
function Test-Needs($id) {
  if ($seen[$id] -eq 2) { return }
  if ($seen[$id]) { throw "기능 사이에 순환이 있습니다 $id" }
  $seen[$id] = 1
  foreach ($n in $packs[$id].needs) {
    if ($n -isnot [string] -or $n -cnotin $packs.Keys) { throw "없는 기능 $n" }
    Test-Needs $n
  }
  $seen[$id] = 2
}
foreach ($id in $packs.Keys) { Test-Needs $id }
$json = ConvertTo-Json -InputObject $packs -Depth 5 -Compress
$files = 'index.html','app.css','lib.js','secure.js','app.js','manifest.json','icon-192.png','icon-512.png'
function Get-Map {
  $(foreach ($f in $files) { "'$f': '$(Get-Integrity $f)'" }) -join ', '
}
$p = "$PSScriptRoot\sw.js"
$t = [IO.File]::ReadAllText($p).Replace("`r",'')
$re = [regex]'(?m)^const VER = .*$'
if ($re.Matches($t).Count -ne 1) { throw 'sw.js에서 VER 줄을 찾지 못했습니다' }
$a = "$PSScriptRoot\app.js"
$body = [IO.File]::ReadAllText($a).Replace("`r",'')
$pin = [regex]"(?m)^const BUILD = '[a-f0-9]{8}';$"
if ($pin.Matches($body).Count -ne 1) { throw '앱 버전 표시 오류' }
# 이전 버전 문자열은 계산에서 뺀다. 설치 코드만 바꿔도 새 캐시가 필요하다.
$map = $(foreach ($f in $files) { if ($f -ne 'app.js') { Get-Integrity $f } }) -join ','
$seed = $pin.Replace($body,'') + $map + $json + $re.Replace($t,'')
$ver = [BitConverter]::ToString($sha.ComputeHash($u.GetBytes($seed))).Replace('-', '').Substring(0, 8).ToLower()
[IO.File]::WriteAllText($a,$pin.Replace($body,"const BUILD = '$ver';"),$u)
$line = "const VER = '$ver', FILES = { $(Get-Map) }, PACKS = $json;"
[IO.File]::WriteAllText($p,$re.Replace($t,[Text.RegularExpressions.MatchEvaluator]{param($m) $line}),$u)
"버전 $ver"
