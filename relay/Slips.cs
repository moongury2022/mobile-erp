using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

// 중계 PC 창의 목록 한 줄. 전표 하나가 ERP 저장 한 번이다.
public sealed class Slip {
    public string Id {get; set;}
    public string Batch {get; set;}
    public string Task {get; set;}
    public string TaskName {get; set;}
    public string Title {get; set;}
    public string Sub {get; set;}
    public string State {get; set;}
    public string Drawn;            // 목록에 마지막으로 그린 상태
    public string Back {get; set;}
    public string Case {get; set;}  // ready doing started unknown twin part wait failed done retired replaced broken fault
    public string Why {get; set;}
    public string ErpNo {get; set;}
    public string Other {get; set;} // 같은 자료가 든 다른 전표
    public string From {get; set;}  // 가장 먼저 찍은 시각
    public string[] Sources {get; set;}
    public string[][] Rows;         // 줄마다 든 수집번호
    public int Group {get; set;}    // 0 할 일, 1 끝남, 2 창을 쓰기 전
}
public sealed class RelaySlips {
    public List<Slip> Items = new List<Slip>(); // 오래된 것부터
    public List<Slip> Broken = new List<Slip>(); // 원본을 열지 못한 묶음
    private List<Slip> loaded;
    private Dictionary<string, List<Slip>> batches = new Dictionary<string, List<Slip>>();
    private Dictionary<string, string> faults = new Dictionary<string, string>();
    private Dictionary<string, KeyValuePair<long, Dictionary<string, string>>> failed = new Dictionary<string, KeyValuePair<long, Dictionary<string, string>>>();

    // 받은 자료는 바뀌지 않으므로 새로 생긴 묶음만 연다. 대장의 지문과 다르면 열지 않는다.
    public void Load(string ready, IDictionary ledger) {
        var files = new DirectoryInfo(ready).EnumerateFiles("*.dat").ToDictionary(f => Path.GetFileNameWithoutExtension(f.Name));
        foreach (var gone in batches.Keys.Where(b => !files.ContainsKey(b)).ToArray()) batches.Remove(gone);
        faults = new Dictionary<string, string>();
        foreach (string b in ledger.Keys) if (!files.ContainsKey(b)) faults[b] = "받다가 멈춰 원본이 없습니다. 휴대폰이 보낸 같은 파일을 다시 받으세요.";
        var fresh = files.Values.Where(f => !batches.ContainsKey(Path.GetFileNameWithoutExtension(f.Name))).ToArray();
        var read = new List<Slip>[fresh.Length];
        var why = new string[fresh.Length];
        Parallel.For(0, fresh.Length, new ParallelOptions {MaxDegreeOfParallelism = 4}, i => {
            var batch = Path.GetFileNameWithoutExtension(fresh[i].Name);
            try {
                if (!ledger.Contains(batch)) throw new InvalidDataException("수신 대장에 없는 파일입니다. 다시 입력하지 말고 원본과 ERP를 확인하세요.");
                read[i] = Read(fresh[i], batch, (string)ledger[batch]);
            } catch (Exception e) {
                if (e is OutOfMemoryException) throw;
                why[i] = e is InvalidDataException ? e.Message : "받은 파일이 손상되어 열지 않았습니다. 원본과 ERP 저장 여부를 확인하세요.";
            }
        });
        for (int i = 0; i < fresh.Length; i++) {
            var batch = Path.GetFileNameWithoutExtension(fresh[i].Name);
            if (read[i] != null) batches[batch] = read[i]; else faults[batch] = why[i];
        }
        loaded = batches.Values.SelectMany(x => x).OrderBy(s => s.From, StringComparer.Ordinal).ThenBy(s => s.Id, StringComparer.Ordinal).ToList();
    }
    private static object Get(object o, string key) { return RelayJournal.Get(o as Dictionary<string, object>, key); }
    private static object[] List(object o) { return o as object[] ?? new object[0]; }
    private static string Text(object o) {
        var s = Regex.Replace(Convert.ToString(o, CultureInfo.InvariantCulture) ?? "", @"[\p{C}\u2028\u2029]", "").Trim();
        return s.Length > 60 ? s.Substring(0, 60) + "…" : s;
    }
    private static string Number(object o) { return Convert.ToDecimal(o ?? 0, CultureInfo.InvariantCulture).ToString("#,0.####", CultureInfo.InvariantCulture); }
    private static List<Slip> Read(FileInfo f, string batch, string hash) {
        var raw = ProtectedData.Unprotect(File.ReadAllBytes(f.FullName), null, DataProtectionScope.CurrentUser);
        using (var sha = SHA256.Create())
            if (BitConverter.ToString(sha.ComputeHash(raw)).Replace("-", "").ToLowerInvariant() != hash) throw new InvalidDataException("받은 자료가 수신 대장과 다릅니다. 원본과 ERP 저장 여부를 확인하세요.");
        var o = RelayJournal.Parse(raw);
        var slips = new List<Slip>();
        foreach (var d in List(Get(o, "docs"))) {
            var head = List(Get(d, "head"));
            var columns = List(Get(d, "columns"));
            var rows = List(Get(d, "rows"));
            Func<string, string> value = field => {
                foreach (var c in head) if ((string)Get(c, "field") == field) return Text(Get(c, "value"));
                for (int i = 0; i < columns.Length; i++) if ((string)Get(columns[i], "field") == field && rows.Length > 0) return Text(List(rows[0])[i]);
                return "";
            };
            var task = (string)Get(d, "task");
            var who = task == "matin" || task == "ship" ? value("partner") : task == "move" ? value("wh") + " → " + value("toWh") : task == "count" ? value("wh") : value("wo");
            var check = Get(d, "check");
            var bad = Number(Get(check, "bad"));
            var day = value("date");
            if (day.StartsWith(DateTime.Today.Year + "-")) day = day.Substring(5);
            slips.Add(new Slip {
                Id = (string)Get(d, "docId"), Batch = batch, Task = task, TaskName = Text(Get(d, "taskName")),
                Title = Text(Get(d, "taskName")) + (who == "" ? "" : " · " + who),
                Sub = String.Join(" · ", new[] {day, rows.Length + "줄", "합계 " + Number(Get(check, "qty")) + (bad == "0" ? "" : " (불량 " + bad + ")"), Text(Get(Get(d, "by"), "name"))}.Where(x => x != "")),
                From = Get(Get(d, "captured"), "from") as string ?? "",
                Rows = List(Get(d, "sources")).Select(x => List(x).Cast<string>().ToArray()).ToArray(),
                Sources = List(Get(d, "sources")).SelectMany(List).Cast<string>().ToArray()
            });
        }
        if (slips.Count == 0 || slips.Where((s, i) => s.Id != batch + "-" + (i + 1)).Any()) throw new InvalidDataException("전송번호가 묶음번호와 다릅니다. 원본을 확인하세요.");
        return slips;
    }
    // 못 넣음으로 정했지만 아직 휴대폰에 돌려주지 않은 까닭
    private Dictionary<string, string> Failed(RelayJournal j, string batch) {
        FileInfo f;
        if (!j.Results.TryGetValue(batch, out f)) return null;
        KeyValuePair<long, Dictionary<string, string>> kept;
        var stamp = f.LastWriteTimeUtc.Ticks;
        if (!failed.TryGetValue(batch, out kept) || kept.Key != stamp) {
            var found = new Dictionary<string, string>();
            try {
                foreach (var r in List(Get(RelayJournal.Open(f), "results")))
                    if ((string)Get(r, "status") == "failed") found[(string)Get(r, "docId")] = Text(Get(r, "message"));
            } catch (Exception e) { if (e is OutOfMemoryException) throw; }
            failed[batch] = kept = new KeyValuePair<long, Dictionary<string, string>>(stamp, found);
        }
        return kept.Value;
    }
    // 고쳐 다시 보낸 횟수. 수집번호 끝에 붙은 -R의 개수다.
    private static int Depth(string number) { return (number.Length - RelayJournal.Root(number).Length) / 2; }
    private static void Set(Slip s, string kind, string state, string back, int group, string why) {
        s.Case = kind; s.State = state; s.Back = back; s.Group = group; s.Why = why;
    }
    // 전표마다 무엇을 할 차례인지 정한다. working은 이 창에서 지금 넣고 있는 전송번호다.
    public void Judge(RelayJournal j, string working) {
        const string Todo = "#DDF1E4", Doing = "#CFE6FA", Look = "#FFE3B8", Fail = "#F8D9D3", End = "#E4E9EB";
        if (loaded != null) { Items = loaded; loaded = null; }
        // 고쳐 다시 보낸 자료가 있으면 처음 수집번호마다 같은 자료가 든 전표를 모은다.
        var again = new HashSet<string>(Items.SelectMany(s => s.Sources).Where(n => Depth(n) > 0).Select(RelayJournal.Root));
        var family = new Dictionary<string, List<KeyValuePair<int, Slip>>>();
        if (again.Count > 0) foreach (var s in Items) foreach (var n in s.Sources) {
            var root = RelayJournal.Root(n);
            if (!again.Contains(root)) continue;
            if (!family.ContainsKey(root)) family[root] = new List<KeyValuePair<int, Slip>>();
            family[root].Add(new KeyValuePair<int, Slip>(Depth(n), s));
        }
        var unsure = new HashSet<Slip>(Items.Where(s => !j.History.ContainsKey(s.Id) && j.Unknown(s.Batch, s.From, s.Sources)));
        foreach (var s in Items) {
            var mark = j.History[s.Id] as RelayMark;
            var phase = mark == null ? "" : mark.phase;
            s.ErpNo = phase == "done" ? mark.erpNo : "";
            s.Other = null;
            if (phase == "done") { Set(s, "done", "저장함", End, 1, "전표번호 " + mark.erpNo); continue; }
            if (phase == "retired") { Set(s, "retired", "돌려줌", End, 1, "휴대폰에서 고쳐 새 전표로 보냅니다. 이 전표는 넣지 않습니다."); continue; }
            if (j.Broken.ContainsKey(s.Id)) { Set(s, "broken", "확인 필요", Look, 0, j.Broken[s.Id] + ". ERP 비고에서 전송번호를 찾아보고 관리자에게 알리세요."); continue; }
            if (phase == "before" || phase == "after") {
                if (s.Id == working) Set(s, "doing", "넣는 중", Doing, 0, "");
                else Set(s, "started", "확인 필요", Look, 0, "넣기 시작한 뒤 저장했는지 적지 않았습니다. ERP 비고에서 전송번호를 찾아보고 아래에서 고르세요.");
                continue;
            }
            var kin = new List<KeyValuePair<bool, Slip>>(); // 나중에 고친 것인가, 전표
            if (again.Count > 0) foreach (var n in s.Sources) {
                List<KeyValuePair<int, Slip>> found;
                if (family.TryGetValue(RelayJournal.Root(n), out found)) kin.AddRange(found.Where(x => x.Value != s).Select(x => new KeyValuePair<bool, Slip>(x.Key > Depth(n), x.Value)));
            }
            var later = kin.Where(x => x.Key).Select(x => x.Value).OrderByDescending(x => x.Id, StringComparer.Ordinal).FirstOrDefault();
            if (later != null && !unsure.Contains(s)) {
                s.Other = later.Id;
                var back = s.Rows.Count(r => r.All(n => again.Contains(RelayJournal.Root(n)) && family[RelayJournal.Root(n)].Any(x => x.Value != s && x.Key > Depth(n))));
                Set(s, "replaced", "바뀜", End, 1, "휴대폰에서 전표 " + later.Id + "(으)로 다시 보냈습니다. 이 전표는 넣지 않습니다." +
                    (back < s.Rows.Length ? " " + s.Rows.Length + "줄 가운데 " + back + "줄만 다시 왔습니다. 나머지는 휴대폰에서 지웠거나 아직 보내지 않은 줄입니다." : ""));
                continue;
            }
            s.Other = j.Twin(s.Id, s.Sources);
            var first = kin.Where(x => !x.Key && unsure.Contains(x.Value)).Select(x => x.Value).FirstOrDefault();
            var told = Failed(j, s.Batch);
            string reason;
            if (told != null && told.TryGetValue(s.Id, out reason)) {
                if (s.Other == null && first != null) s.Other = first.Id;
                Set(s, "failed", "못 넣음", Fail, 0, reason + ". 휴대폰에 돌려주면 거기서 고칠 수 있습니다.");
                continue;
            }
            if (s.Other != null) {
                var other = (RelayMark)j.History[s.Other];
                var saved = s.Rows.Count(r => j.Saved(s.Id, r));
                if (other.phase == "done" && saved == s.Rows.Length) Set(s, "twin", "확인 필요", Look, 0, "같은 자료를 전표 " + s.Other + "에서 벌써 저장했습니다 (전표번호 " + other.erpNo + "). 다시 넣지 마세요.");
                else if (other.phase == "done") Set(s, "part", "확인 필요", Look, 0, s.Rows.Length + "줄 가운데 " + (s.Rows.Length - saved) + "줄에 새 자료가 들어 있습니다. 나머지는 전표 " + s.Other + "에서 벌써 저장했습니다 (전표번호 " + other.erpNo + "). 넣지 말고 '못 넣음'으로 돌려준 뒤, 휴대폰에서 저장한 줄을 빼고 다시 보내게 하세요.");
                else Set(s, "wait", "확인 필요", Look, 0, "같은 자료를 전표 " + s.Other + "에서 넣기 시작했습니다. 그 전표부터 저장했는지 고르세요.");
                continue;
            }
            if (first != null) {
                s.Other = first.Id;
                Set(s, "wait", "확인 필요", Look, 0, "같은 자료가 든 전표 " + first.Id + "을(를) 벌써 넣었을 수 있습니다. 그 전표부터 확인하세요.");
                continue;
            }
            if (unsure.Contains(s)) {
                Set(s, "unknown", "확인 필요", Look, j.FirstListed(s.Batch) ? 2 : 0, "이 창을 쓰기 전에 찍은 전표라 벌써 넣었을 수 있습니다. ERP 비고에서 전송번호를 찾아보고 아래에서 고르세요.");
                continue;
            }
            Set(s, "ready", "넣을 전표", Todo, 0, "");
        }
        // 원본을 열지 못한 묶음. 벌써 처리한 기록이 있으면 원본을 치운 것이므로 알리지 않는다.
        var handled = new HashSet<string>(j.History.Keys.Cast<string>().Select(x => x.Substring(0, x.LastIndexOf('-'))));
        Broken = faults.Where(x => !handled.Contains(x.Key)).Select(x => {
            var s = new Slip {Id = x.Key, Batch = x.Key, Title = "열지 못한 묶음", Sub = x.Key, Sources = new string[0]};
            Set(s, "fault", "확인 필요", Look, j.FirstListed(x.Key) ? 2 : 0, x.Value);
            return s;
        }).OrderBy(s => s.Id, StringComparer.Ordinal).ToList();
    }
    public int Count(int group) { return Items.Concat(Broken).Count(s => s.Group == group); }
    public int Count(string kind) { return Items.Count(s => s.Case == kind); }
    public Slip Find(string id) { return Items.Concat(Broken).FirstOrDefault(s => s.Id == id); }
    // 처리한 전표가 하나라도 있어야 휴대폰에 돌려줄 것이 있다.
    public bool HasResult(string batch) { return Items.Any(s => s.Batch == batch && (s.Case == "done" || s.Case == "failed" || s.Case == "retired")); }
    // 묶음에서 끝난 전표가 몇 개인지 한 줄로 적는다.
    public string Tally(string batch) {
        var all = Items.Where(s => s.Batch == batch).ToArray();
        if (all.Length == 0) return "";
        var over = all.Count(s => s.Group == 1);
        var held = all.Count(s => s.Case == "failed");
        return "이 묶음은 전표 " + all.Length + "개 가운데 " + over + "개가 끝났습니다." + (held > 0 ? " 못 넣은 " + held + "개는 돌려주어야 휴대폰에서 고칠 수 있습니다." : over == all.Length ? " 휴대폰에 돌려주면 휴대폰에도 저장함으로 나옵니다." : "");
    }
    // 목록에서 이 전표 다음에 넣을 전표
    public Slip Next(string id) {
        var at = Items.FindIndex(s => s.Id == id);
        return Items.Skip(at + 1).Concat(Items.Take(at + 1)).FirstOrDefault(s => s.Case == "ready" && s.Id != id);
    }
    public string WithNumber(string no, string id) { return Items.Where(s => s.Id != id && s.ErpNo == no).Select(s => s.Id).FirstOrDefault(); }
    public Slip[] Show(string term, bool finished, bool before) {
        var all = Broken.Concat(Items);
        if (term != "") return all.Where(s => (s.Id + " " + s.Title + " " + s.Sub + " " + s.ErpNo + " " + s.State + " " + String.Join(" ", s.Sources)).IndexOf(term, StringComparison.OrdinalIgnoreCase) >= 0).ToArray();
        var list = all.Where(s => s.Group == 0);
        if (before) list = list.Concat(all.Where(s => s.Group == 2));
        if (finished) list = list.Concat(all.Where(s => s.Group == 1).Reverse());
        return list.ToArray();
    }
    public static bool Differ(Slip[] rows, IEnumerable shown) {
        var old = shown as Slip[];
        var differ = old == null || old.Length != rows.Length || rows.Where((s, i) => s != old[i] || s.State != s.Drawn).Any();
        foreach (var s in rows) s.Drawn = s.State;
        return differ;
    }
    // 폴더가 느린 곳에 있어도 창이 멈추지 않게 따로 읽는다.
    public static Task<FileInfo[]> Look(string folder) {
        return System.Threading.Tasks.Task.Run(() => new DirectoryInfo(folder).EnumerateFiles("*.fc*.txt").OrderBy(f => f.LastWriteTimeUtc).ToArray());
    }
    [DllImport("user32.dll")] public static extern uint GetClipboardSequenceNumber();
}
