# 올리기 전에 실행: 앱 파일의 해시를 sw.js에 적는다. 이 값이 바뀌어야 휴대폰이 새 버전을 받는다
$ErrorActionPreference = 'Stop'; $u = New-Object Text.UTF8Encoding $false; $sha = [Security.Cryptography.SHA256]::Create()
$list = foreach ($f in 'index.html', 'app.css', 'lib.js', 'secure.js', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png') {
  $p = Join-Path $PSScriptRoot $f
  if ($f -notlike '*.png') { $t = [IO.File]::ReadAllText($p); if ($t.Contains("`r`n")) { [IO.File]::WriteAllText($p, $t.Replace("`r`n", "`n"), $u) } } # 저장소에 올라가는 모양(LF)과 같아야 한다
  "'$f': 'sha256-$([Convert]::ToBase64String($sha.ComputeHash([IO.File]::ReadAllBytes($p))))'"
}
$map = $list -join ', '; $ver = [BitConverter]::ToString($sha.ComputeHash($u.GetBytes($map))).Replace('-', '').Substring(0, 8).ToLower()
$p = Join-Path $PSScriptRoot 'sw.js'; $t = [IO.File]::ReadAllText($p).Replace("`r`n", "`n"); $re = [regex]'(?m)^const VER = .*$'
if ($re.Matches($t).Count -ne 1) { throw 'sw.js에서 VER 줄을 찾지 못했습니다' }
[IO.File]::WriteAllText($p, $re.Replace($t, "const VER = '$ver', FILES = { $map };"), $u); "버전 $ver"