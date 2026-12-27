# 중계 도구가 대장 잠금과 서명 확인을 맡는다. 별도로 실행해도 같은 길로 들어간다.
#requires -Version 5.1
param(
  [Parameter(Position=0)][string]$Path='',
  [int]$Edition=0, [switch]$WithLinks, [string]$Orders='',
  [string]$Root=(Join-Path $env:USERPROFILE 'FieldRelay'), [switch]$FromRelay
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version 2
if(!$FromRelay){
  & "$PSScriptRoot\relay.ps1" lists $Path -Edition $Edition -WithLinks:$WithLinks -Orders $Orders -Root $Root
  return
}
if(!$lock.CanWrite -or $Cmd -ne 'lists'){throw '중계 도구의 목록 명령으로 실행하세요.'}
$ledger=Join-Path $Root 'lists.dat'
$entropy=$utf8.GetBytes("lists|1|$($st.kid)")
$scope=[Security.Cryptography.DataProtectionScope]::CurrentUser
if(Test-Path -LiteralPath $ledger){
  $bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($ledger),$entropy,$scope)
  $book=[Management.Automation.PSSerializer]::Deserialize($utf8.GetString($bytes))
  if($book.kid -cne $st.kid -or $book.phones -isnot [Collections.IDictionary]){throw '목록 대장이 맞지 않습니다.'}
}else{$book=@{kid=$st.kid;latest=0;phones=@{}}}
function Save-ListBook {
  $buf=$utf8.GetBytes([Management.Automation.PSSerializer]::Serialize($book,10))
  $tmp=$ledger+'.'+[guid]::NewGuid().ToString('N')
  [IO.File]::WriteAllBytes($tmp,[Security.Cryptography.ProtectedData]::Protect($buf,$entropy,$scope))
  if(Test-Path -LiteralPath $ledger){[IO.File]::Replace($tmp,$ledger,$ledger+'.bak')}
  else{[IO.File]::Move($tmp,$ledger)}
}
function Test-CurrentPhone($did){
  if(!$st.devices.ContainsKey($did)){return $false}
  $d=$st.devices[$did]
  return ($d.blocked -is [bool] -and !$d.blocked -and $d.seen -is [datetime] -and
          $d.seen -le (Get-Date) -and ((Get-Date)-$d.seen).TotalDays -le $IDLE -and
          $book.phones.ContainsKey($did) -and $book.phones[$did].sign -ceq $d.pub)
}
if(!$Path -or $Path -eq 'status' -or $Path -eq 'links'){
  if(!$st.devices.Count){'등록된 휴대폰이 없습니다';return}
  foreach($did in ($st.devices.Keys|Sort-Object)){
    $d=$st.devices[$did];$p=$book.phones[$did]
    if($Path -eq 'links'){
      if(Test-CurrentPhone $did){foreach($l in $p.links){[pscustomobject]@{기기=$did;품번=$l.code;바코드=$l.bar}}}
    }else{
      $label=if($d.blocked){'차단'}elseif(((Get-Date)-$d.seen).TotalDays -gt $IDLE){'재승인 필요'}elseif(!(Test-CurrentPhone $did)){'목록 신청 필요'}elseif(!$p.sent -and $p.ContainsKey('previous')){"재신청 · $($p.previous)판 초과 필요"}elseif(!$p.sent){'배포 전'}elseif($p.applied -lt $p.sent){'회신 대기'}else{'적용 확인'}
      [pscustomobject]@{기기=$did;보낸판=$(if($p){$p.sent});적용판=$(if($p){$p.applied});상태=$label;확인일=$(if($p){$p.at})}
    }
  }
  return
}
if([IO.Path]::GetExtension($Path) -ine '.xlsx'){
  $r=Open-Sealed $Path 'lists';$o=$r.data;$did=$r.from
  if($o.format -isnot [string] -or $o.format -cnotin 'list-request','list-renew' -or
     $o.v -isnot [int] -or $o.v -ne 1 -or $o.did -cne $did -or
     $o.key -cnotmatch '\A[\w-]{86}\z' -or $o.version -isnot [int] -or $o.version -lt 0 -or
     $o.links -isnot [array] -or $o.links.Count -gt 10000){throw '목록 회신 내용이 잘못되었습니다.'}
  $xy=ConvertFrom-U $o.key
  if((ConvertTo-U $xy) -cne $o.key){throw '수신 키를 확인하세요.'}
  $testKey=Import-Pub $xy 'enc';$testKey.Dispose()
  $p=$book.phones[$did]
  $renew=$o.format -ceq 'list-renew'
  if($renew){
    if(!$st.ContainsKey('archive') -or $st.archive.hold -or $p){throw '목록 기록이 없는 교체 PC에서만 다시 신청하세요.'}
    if($o.version -ne 0 -or $o.ticket -isnot [string] -or $o.ticket.Length -or
       $o.share -isnot [bool] -or $o.share -or $o.links.Count -or
       $o.previous -isnot [int] -or $o.previous -lt 1 -or $o.previous -eq [int]::MaxValue){
      throw '목록 재신청 내용을 확인하세요.'
    }
  }
  if(!$p){
    $p=@{key=$o.key;sign=$st.devices[$did].pub;sent=0;applied=0;tickets=@{};links=@()}
  }
  if($p.key -cne $o.key -or $p.sign -cne $st.devices[$did].pub){throw '휴대폰의 수신 키가 달라 목록 신청을 받지 않았습니다. 기기 등록을 확인하세요.'}
  if($o.made -isnot [long] -or $o.made -gt ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()+86400000) -or ($p.ContainsKey('made') -and $o.made -le $p.made)){throw '회신 시각이 맞지 않아 기존 목록을 유지했습니다. 휴대폰 시각을 확인하고 새 파일을 보내세요.'}
  # 예전 판은 하한으로만 사용한다. 새 PC가 보낸 확인 번호 없이는 적용 처리하지 않는다.
  if($renew){$p.previous=$o.previous}
  $p.made=$o.made
  if($o.version -lt $p.applied -or $o.version -gt $p.sent){throw '회신 판을 확인하세요.'}
  if($o.version -and (!$p.tickets.ContainsKey([string]$o.version) -or $o.ticket -cne $p.tickets[[string]$o.version])){throw '이 기기에 내보낸 판과 다릅니다.'}
  $links=foreach($l in $o.links){
    foreach($s in $l.code,$l.bar){
      if($s -isnot [string] -or !$s.Trim() -or $s.Length -gt 120 -or $s -match '[\p{C}]'){throw '공유할 바코드를 확인하세요.'}
    }
    @{code=$l.code;bar=$l.bar}
  }
  if($o.share -isnot [bool] -or (!$o.share -and $o.links.Count)){throw '공유 선택을 확인하세요.'}
  if($o.share){$p.links=@($links)}
  $p.applied=$o.version;$p.at=(Get-Date).ToString('yyyy-MM-dd HH:mm')
  $book.phones[$did]=$p
  Save-ListBook
  if($renew){"목록 다시 신청 $did · 휴대폰 $($o.previous)판보다 큰 판을 보내세요.";return}
  "목록 회신 확인 $did 적용 $($p.applied)판"
  return
}
if($Edition -le $book.latest){throw "현재 $($book.latest)판입니다. 더 큰 판 번호를 적어 주세요."}
$phones=@($book.phones.Keys|Where-Object {Test-CurrentPhone $_}|Sort-Object)
if(!$phones.Count){throw '승인된 휴대폰에서 목록 신청 파일을 먼저 받으세요.'}

$skip=@($phones|Where-Object {$book.phones[$_].ContainsKey('previous') -and $book.phones[$_].previous -ge $Edition})
if($skip.Length){
  $phones=@($phones|Where-Object {$_ -notin $skip})
  if(!$phones.Length){throw '휴대폰에 있는 판보다 더 큰 판 번호를 적어 주세요.'}
  "이전 판 이하라서 제외한 기기 $($skip -join ', ') · 더 큰 판으로 보내세요."
}

# 원본 엑셀에서 표의 문자열만 읽는다. 외부 문서와 수식은 열지 않는다.
if(!('RelayListSheet' -as [type])){
Add-Type -ReferencedAssemblies System.Xml,System.IO.Compression,System.IO.Compression.FileSystem -TypeDefinition @'
using System;
using System.IO;
using System.IO.Compression;
using System.Xml;
using System.Collections.Generic;
public static class RelayListSheet {
  static XmlDocument Read(ZipArchive z,string name){
    var entry=z.GetEntry(name);
    if(entry==null || entry.Length>24000000)throw new InvalidDataException("엑셀 시트와 크기를 확인하세요.");
    var doc=new XmlDocument();doc.XmlResolver=null;
    using(var f=entry.Open())
    using(var r=XmlReader.Create(f,new XmlReaderSettings { XmlResolver=null, DtdProcessing=DtdProcessing.Prohibit, MaxCharactersInDocument=24000000 })){
      doc.Load(r);
    }
    return doc;
  }
  // 발음 안내와 서식은 실제 셀 값에 넣지 않는다.
  static string Display(XmlNode text){
    var s=new System.Text.StringBuilder();
    foreach(XmlNode n in text.ChildNodes){
      if(n.LocalName=="t")s.Append(n.InnerText);
      if(n.LocalName=="r")foreach(XmlNode v in n.ChildNodes)if(v.LocalName=="t")s.Append(v.InnerText);
    }
    return s.ToString();
  }
  static int RowNumber(string value){
    int n;
    if(value.Length==0 || value.Length>7 || value[0]=='0' || !Int32.TryParse(value,out n) ||
       n<1 || n>1048576 || value!=n.ToString(System.Globalization.CultureInfo.InvariantCulture))
      throw new InvalidDataException("행 번호를 확인하세요.");
    return n;
  }
  public static string[][] Rows(string file,int width){
    if(new FileInfo(file).Length>16000000)throw new InvalidDataException("엑셀 파일이 커서 읽지 않았습니다. 16MB 이하로 줄이세요.");
    using(var z=ZipFile.OpenRead(file)){
      int count=0;
      foreach(var entry in z.Entries)if(entry.FullName.StartsWith("xl/worksheets/sheet") && entry.FullName.EndsWith(".xml"))count++;
      if(count!=1)throw new InvalidDataException("시트 하나에 목록을 모아 주세요.");
      var strings=new List<string>();
      if(z.GetEntry("xl/sharedStrings.xml")!=null)
        foreach(XmlNode n in Read(z,"xl/sharedStrings.xml").GetElementsByTagName("si","*"))strings.Add(Display(n));
      var data=Read(z,"xl/worksheets/sheet1.xml");
      var rows=new List<string[]>();
      int previous=0;
      foreach(XmlElement row in data.GetElementsByTagName("row","*")){
        int number=row.HasAttribute("r")?RowNumber(row.GetAttribute("r")):0;
        var line=new string[width];for(int i=0;i<width;i++)line[i]="";
        var addresses=new HashSet<string>();
        bool present=false;
        foreach(XmlNode cell in row.ChildNodes){
          if(cell.LocalName!="c")continue;
          string t=((XmlElement)cell).GetAttribute("t"), a=((XmlElement)cell).GetAttribute("r"),v="";
          if(a!="" && !addresses.Add(a))throw new InvalidDataException("같은 칸이 두 번 있습니다. "+a);
          bool haveValue=false;
          foreach(XmlNode n in cell.ChildNodes){
            if(n.LocalName=="f")throw new InvalidDataException("수식 대신 값을 넣어 주세요. "+a);
            if(n.LocalName!="v" && n.LocalName!="is")continue;
            if(haveValue)throw new InvalidDataException("같은 칸에 값이 둘입니다. "+a);
            haveValue=true;
            v=(n.LocalName=="v"?n.InnerText:Display(n)).Trim();
          }
          if(v=="")continue;
          int k=a.Length==0?-1:a[0]-'A';
          if(k<0||k>=width||a.Length<2||line[k]!="")throw new InvalidDataException("열 위치를 확인하세요. "+a);
          int r=RowNumber(a.Substring(1));
          if(number==0)number=r;
          if(number!=r)throw new InvalidDataException("행과 셀 주소가 다릅니다. "+a);
          if(t=="s")v=strings[int.Parse(v)].Trim();
          else if(t!="" && t!="n" && t!="inlineStr" && t!="str")throw new InvalidDataException("문자나 숫자로 넣어 주세요. "+a);
          if((t=="" || t=="n") && (width==9 && (k==1||k==7||k==8) || width==6 && k!=3))throw new InvalidDataException("앞자리 0을 지키도록 번호를 텍스트로 넣으세요. "+a);
          if(v.Length>240 || System.Text.RegularExpressions.Regex.IsMatch(v,@"[\p{C}]"))throw new InvalidDataException("너무 길거나 보이지 않는 글자가 있습니다. "+a);
          line[k]=v;present=true;
        }
        if(number==0)number=previous+1;
        if(number<=previous || number>1048576)throw new InvalidDataException("겹치거나 앞선 행 번호를 확인하세요.");
        previous=number;
        if(present)rows.Add(line);
        if(rows.Count>20001)throw new InvalidDataException("2만 줄까지 읽습니다.");
      }
      if(rows.Count<2)throw new InvalidDataException("제목과 목록을 넣어 주세요.");
      return rows.ToArray();
    }
  }
}
'@
}
function Read-ListRows($file,$columns){
  $v=[RelayListSheet]::Rows((Resolve-Path -LiteralPath $file).Path,$columns.Split(',').Length)
  if(($v[0] -join ',') -cne $columns){throw "엑셀 제목은 이 순서로 넣어 주세요. $columns"}
  return ,$v
}
$rows=Read-ListRows $Path '구분,번호,이름,규격,단위,유형,LOT,바코드,이전번호'
$seen=@{};$items=@{};$barcodes=@{};$oldCodes=@{}
for($i=1;$i -lt $rows.Length;$i++){
  $line=$rows[$i]
  $kind,$code,$nm,$spec,$unit,$category,$lot,$bar,$old=$line
  if($kind -notin '품목','거래처','창고' -or !$nm -or !$code -or $code.Length -gt 120 -or $nm -in '__proto__','constructor','prototype'){throw "$($i+1)행의 구분, 번호와 이름을 확인하세요."}
  foreach($key in @("번호-$kind-$code",$(if($kind -ne '품목'){"이름-$kind-$nm"}))){
    if(!$key){continue}
    if($seen.ContainsKey($key)){throw "번호나 이름이 겹칩니다. $($i+1)행"}
    $seen[$key]=$true
  }
  if($kind -ne '품목'){
    if(($line[3..8] -join '')){throw '거래처와 창고는 구분, 번호, 이름만 넣어 주세요.'}
    continue
  }
  if($lot -cnotin 'Y','N',''){throw 'LOT는 Y나 N을 넣어 주세요.'}
  if($old){if($oldCodes.ContainsKey($old)){throw '이전번호가 겹칩니다.'};$oldCodes[$old]=$code}
  $items[$code]=$line
}
if(!$items.Count){throw '기준 품목이 없습니다.'}
foreach($k in $oldCodes.Keys){if($items.ContainsKey($k)){throw '사용 중인 품번을 이전번호로 지정했습니다.'}}
if($WithLinks){
  foreach($id in $phones){
    foreach($link in $book.phones[$id].links){
      $target=if($oldCodes.ContainsKey($link.code)){$oldCodes[$link.code]}else{$link.code}
      if(!$items.ContainsKey($target)){throw "공유 품번을 찾지 못했습니다. $id"}
      if($link.bar.Contains('|')){throw '공유 바코드에 구분자가 있습니다.'}
      $line=$items[$target]
      if($link.bar -notin $line[7].Split('|')){$line[7]=($line[7]+'|'+$link.bar).TrimStart('|')}
    }
  }
}
foreach($k in $items.Keys){
  foreach($b in $items[$k][7].Split('|')){
    if(!$b){continue}
    if($b -cne $b.Trim() -or $b.Length -gt 120 -or ($items.ContainsKey($b) -and $b -ine $k) -or ($barcodes.ContainsKey($b) -and $barcodes[$b] -ine $k)){throw '바코드가 겹치거나 올바르지 않습니다.'}
    $barcodes[$b]=$k
  }
}
$workRows=@()
if($Orders){$workRows=Read-ListRows $Orders '지시번호,업무,품번,수량,LOT,분담'}

function Protect-List($did,$p,$json){
  $peer=Import-Pub (ConvertFrom-U $p.key) 'enc'
  $dh=[Security.Cryptography.ECDiffieHellmanCng]::new(256)
  try{
    $epk=ConvertTo-U ($dh.Key.Export([Security.Cryptography.CngKeyBlobFormat]::EccPublicBlob)[8..71])
    $dh.KeyDerivationFunction=[Security.Cryptography.ECDiffieHellmanKeyDerivationFunction]::Hash
    $dh.HashAlgorithm=[Security.Cryptography.CngAlgorithm]::Sha512
    $dh.SecretAppend=$utf8.GetBytes("FCL1|$($st.kid)|$epk")
    $k=$dh.DeriveKeyMaterial($peer)
  }finally{$dh.Dispose();$peer.Dispose()}
  $aes=[Security.Cryptography.Aes]::Create()
  $hm=[Security.Cryptography.HMACSHA256]::new([byte[]]$k[32..63])
  try{
    $aes.Key=[byte[]]$k[0..31];$aes.GenerateIV()
    $buf=$utf8.GetBytes($json)
    if($buf.Length -gt 4MB){throw '목록 내용이 4MB를 넘습니다.'}
    $cipher=$aes.CreateEncryptor()
    try{$ct=ConvertTo-U ($cipher.TransformFinalBlock($buf,0,$buf.Length))}finally{$cipher.Dispose()}
    $who=ConvertTo-U (Get-Sha (ConvertFrom-U $p.sign))
    $head="FCL1.$($st.kid).$did.$who.$epk.$(ConvertTo-U $aes.IV).$ct"
    $signed=$head+'.'+(ConvertTo-U ($hm.ComputeHash($utf8.GetBytes($head))))
    $sk=Open-Key 'sig';$sig=[Security.Cryptography.ECDsaCng]::new($sk)
    try{$signed+'.'+(ConvertTo-U ($sig.SignData($utf8.GetBytes($signed),[Security.Cryptography.HashAlgorithmName]::SHA256)))}
    finally{$sig.Dispose();$sk.Dispose()}
  }finally{$hm.Dispose();$aes.Dispose();[Array]::Clear($k,0,$k.Length)}
}
$folder=Join-Path $Root "lists-$Edition"
if(Test-Path -LiteralPath $folder){throw '같은 판이 있어 덮어쓰지 않았습니다. 더 큰 판 번호로 내보내세요.'}
$stage=Join-Path $Root ('lists-tmp-'+[guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($stage)
$day=(Get-Date).ToString('yyyy-MM-dd')
foreach($did in $phones){
  if($did -cnotmatch '\A[2-9A-Z]{5}\z'){throw '기기 번호를 확인하세요.'}
  $p=$book.phones[$did]
  $ticket=ConvertTo-U (Get-Rnd 24)
  $content=@{format='field-lists';v=1;version=$Edition;date=$day;ticket=$ticket;rows=$rows;orders=$workRows}
  $text=Protect-List $did $p (ConvertTo-Json -InputObject $content -Compress -Depth 7)
  [IO.File]::WriteAllText((Join-Path $stage "$did-$Edition.fcl.txt"),$text,$utf8)
  $p.tickets[[string]$Edition]=$ticket
  $p.sent=$Edition
}
$book.latest=$Edition
Save-ListBook
[IO.Directory]::Move($stage,$folder)
"목록 $Edition 판 · $day · 기기 $($phones.Length)대 · 품목 $($items.Count)개 · $folder"
