using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

// 전표를 넣기 시작하고 저장한 기록 하나
public sealed class RelayMark {
    public string id, phase, at, erpNo, actor;
    public int round;
    public string[] sources;
    public long stamp;
}
// 기록 폴더 전체. 기록 파일은 한 번 쓰면 바뀌지 않으므로 새로 생긴 것만 읽는다.
public sealed class RelayJournal {
    public Hashtable History = new Hashtable(); // 전송번호 → 마지막 기록
    public Hashtable Used = new Hashtable();    // 수집번호 → 전송번호
    public Hashtable Broken = new Hashtable();  // 전송번호 → 믿을 수 없는 까닭
    public Dictionary<string, FileInfo> Results = new Dictionary<string, FileInfo>(); // 묶음번호 → 결과 파일
    private Hashtable clash = new Hashtable();
    private HashSet<string> seen = new HashSet<string>();
    private Dictionary<string, List<string>> family = new Dictionary<string, List<string>>(); // 처음 수집번호 → 전송번호
    private DateTime firstAt = DateTime.MinValue;
    private HashSet<string> firstBatches = new HashSet<string>();
    private static readonly string[] Phases = {"", "before", "after", "absent", "done"};

    public void Refresh(string folder) {
        var results = new Dictionary<string, FileInfo>();
        var marks = new List<FileInfo>();
        foreach (var f in new DirectoryInfo(folder).EnumerateFiles()) {
            if (f.Name.EndsWith(".mark", StringComparison.Ordinal) || f.Name.EndsWith(".retired.dat", StringComparison.Ordinal)) marks.Add(f);
            else if (f.Name.EndsWith(".result.dat", StringComparison.Ordinal)) results[f.Name.Substring(0, f.Name.Length - 11)] = f;
            else if (f.Name == "first.dat" && firstAt == DateTime.MinValue) ReadFirst(f);
        }
        Results = results;
        // 읽었던 기록이 없어졌으면 처음부터 다시 읽는다.
        if (marks.Count(f => seen.Contains(f.Name)) != seen.Count) {
            seen.Clear(); clash.Clear(); family.Clear(); History.Clear(); Used.Clear();
        }
        var files = marks.Where(f => !seen.Contains(f.Name)).OrderBy(f => f.Name.EndsWith(".retired.dat", StringComparison.Ordinal)).ToArray();
        var read = new RelayMark[files.Length];
        var fault = new Hashtable();
        Parallel.For(0, files.Length, new ParallelOptions {MaxDegreeOfParallelism = 4}, i => {
            try { read[i] = Read(files[i]); }
            catch (Exception e) {
                if (e is OutOfMemoryException) throw;
                lock (fault) fault[files[i].Name.Split('.')[0]] = "기록 파일을 읽지 못했습니다";
            }
        });
        for (int i = 0; i < files.Length; i++) if (read[i] != null) {
            seen.Add(files[i].Name);
            var why = Apply(read[i]);
            if (why != null) clash[read[i].id] = why;
        }
        Broken.Clear();
        foreach (DictionaryEntry x in clash) Broken[x.Key] = x.Value;
        foreach (DictionaryEntry x in fault) Broken[x.Key] = x.Value;
    }
    private string Apply(RelayMark m) {
        var old = History[m.id] as RelayMark;
        if (old != null && !old.sources.SequenceEqual(m.sources)) return "기록마다 수집번호가 다릅니다";
        foreach (var n in m.sources) {
            var owner = Used[n] as string;
            if (owner != null && owner != m.id) return "수집번호가 " + owner + " 기록과 겹칩니다";
        }
        // 사람이 ERP에 없다고 확인한 전표만 휴대폰에 돌려줄 수 있다.
        if (old != null && (old.phase == "retired" || m.phase == "retired" && old.phase != "absent")) return "돌려준 전표에 다른 기록이 있습니다";
        foreach (var n in m.sources) {
            Used[n] = m.id;
            List<string> ids;
            if (!family.TryGetValue(Root(n), out ids)) family[Root(n)] = ids = new List<string>();
            if (!ids.Contains(m.id)) ids.Add(m.id);
        }
        if (old == null || m.phase == "retired" || m.round > old.round ||
            m.round == old.round && Array.IndexOf(Phases, m.phase) > Array.IndexOf(Phases, old.phase)) History[m.id] = m;
        return null;
    }
    // 휴대폰은 고쳐 다시 보내는 자료의 수집번호 뒤에 -R을 붙인다.
    public static string Root(string number) {
        while (number.EndsWith("-R", StringComparison.Ordinal)) number = number.Substring(0, number.Length - 2);
        return number;
    }
    private IEnumerable<RelayMark> Relatives(string source) {
        List<string> ids;
        return family.TryGetValue(Root(source), out ids) ? ids.Select(x => (RelayMark)History[x]) : new RelayMark[0];
    }
    // 같은 자료로 넣는 중이거나 저장한 다른 전표. 넣는 중인 것부터 알린다.
    public string Twin(string id, string[] sources) {
        return sources.SelectMany(Relatives).Where(m => m.id != id && m.phase != "absent" && m.phase != "retired").OrderBy(m => m.phase == "done").Select(m => m.id).FirstOrDefault();
    }
    // 이 자료가 모두 다른 전표로 저장되었는가
    public bool Saved(string id, string[] sources) {
        return sources.All(s => Relatives(s).Any(m => m.id != id && m.phase == "done"));
    }
    // 중계 PC 창을 처음 열기 전에 찍었거나 받아 둔 전표는 벌써 ERP에 넣었을 수 있다.
    public bool Unknown(string batch, string captured, string[] sources) {
        if (firstAt == DateTime.MinValue || sources.All(s => Relatives(s).Any(m => m.phase == "retired"))) return false;
        DateTime at;
        return firstBatches.Contains(batch) || !DateTime.TryParse(captured, CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out at) || at < firstAt;
    }
    public bool FirstListed(string batch) { return firstBatches.Contains(batch); }
    private void ReadFirst(FileInfo f) {
        try {
            var o = Open(f);
            firstBatches = new HashSet<string>(((object[])o["batches"]).Cast<string>());
            firstAt = DateTime.Parse((string)o["at"], CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal);
        } catch (Exception e) {
            if (e is OutOfMemoryException) throw;
            firstAt = DateTime.MaxValue; // 읽지 못하면 기록 없는 전표를 모두 확인하게 한다.
        }
    }
    public static Dictionary<string, object> Open(FileInfo f) {
        if ((f.Attributes & FileAttributes.ReparsePoint) != 0) throw new InvalidDataException("연결된 파일은 읽지 않습니다");
        return Parse(ProtectedData.Unprotect(File.ReadAllBytes(f.FullName), null, DataProtectionScope.CurrentUser));
    }
    public static Dictionary<string, object> Parse(byte[] raw) {
        return (Dictionary<string, object>)new JavaScriptSerializer {MaxJsonLength = 16000000}.DeserializeObject(new UTF8Encoding(false, true).GetString(raw));
    }
    public static object Get(Dictionary<string, object> o, string key) { object v; return o != null && o.TryGetValue(key, out v) ? v : null; }
    private static RelayMark Read(FileInfo f) {
        var o = Open(f);
        var m = new RelayMark {
            id = (string)Get(o, "id"), phase = (string)Get(o, "phase"), at = (string)Get(o, "at"),
            erpNo = (string)Get(o, "erpNo"), actor = (string)Get(o, "actor"), stamp = f.LastWriteTimeUtc.Ticks,
            round = Convert.ToInt32(Get(o, "round") ?? 0), sources = ((object[])Get(o, "sources")).Cast<string>().ToArray()
        };
        var name = m.id + (m.phase == "retired" ? ".retired.dat" : (m.round > 0 ? "." + m.round : "") + "." + m.phase + ".mark");
        if (!Regex.IsMatch(m.id, @"\A[A-Z0-9-]{5,40}-[1-9][0-9]*\z") || m.round < 0 || f.Name != name ||
            m.phase != "retired" && Array.IndexOf(Phases, m.phase) < 1 || String.IsNullOrEmpty(m.at) || m.sources.Length == 0 ||
            m.sources.Distinct().Count() != m.sources.Length ||
            m.sources.Any(x => !Regex.IsMatch(x, @"\A[A-Z0-9-]{1,80}\z"))) throw new InvalidDataException("기록 형식이 다릅니다");
        return m;
    }
}
