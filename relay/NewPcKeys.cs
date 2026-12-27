using System;
using System.Security.Cryptography;
using System.Runtime.InteropServices;

public static class NewPcKeys {
    [StructLayout(LayoutKind.Sequential)]
    struct Buffer { public int size, kind; public IntPtr data; }
    [StructLayout(LayoutKind.Sequential)]
    struct Description { public int version, count; public IntPtr items; }
    [DllImport("ncrypt.dll", CharSet=CharSet.Unicode)]
    static extern int NCryptOpenStorageProvider(out IntPtr provider, string name, int flags);
    [DllImport("ncrypt.dll", CharSet=CharSet.Unicode)]
    static extern int NCryptImportKey(IntPtr provider, IntPtr wrap, string format, ref Description parameters,
        out IntPtr key, byte[] data, int size, int flags);
    [DllImport("ncrypt.dll")]
    static extern int NCryptFreeObject(IntPtr handle);
    static void Check(int result) {
        if (result != 0) throw new CryptographicException(result);
    }
    // 최초 발급 때만 메모리에서 한 번 보관하고, 설치된 개인키는 읽지 않는다.
    public static byte[] Generate() {
        byte[] packet = new byte[272];
        try {
            using (var r = RandomNumberGenerator.Create()) r.GetBytes(packet);
            int pos = 0;
            foreach (var alg in new [] { CngAlgorithm.ECDiffieHellmanP256, CngAlgorithm.ECDsaP256 }) {
                var p = new CngKeyCreationParameters { ExportPolicy = CngExportPolicies.AllowPlaintextArchiving };
                using (var temporary = CngKey.Create(alg, null, p)) {
                    byte[] part = temporary.Export(CngKeyBlobFormat.EccPrivateBlob);
                    try { Array.Copy(part, 0, packet, pos, 104); }
                    finally { Array.Clear(part, 0, part.Length); }
                    pos += 104;
                }
            }
            return packet;
        } catch { Array.Clear(packet, 0, packet.Length); throw; }
    }
    static void Place(string name, byte[] packet, int pos) {
        IntPtr provider = IntPtr.Zero, key = IntPtr.Zero;
        var entry = new Buffer { size = (name.Length + 1) * 2, kind = 45, data = Marshal.StringToHGlobalUni(name) };
        var d = new Description { count = 1, items = Marshal.AllocHGlobal(Marshal.SizeOf(entry)) };
        byte[] raw = new byte[104];
        try {
            Array.Copy(packet, pos, raw, 0, raw.Length);
            Marshal.StructureToPtr(entry, d.items, false);
            Check(NCryptOpenStorageProvider(out provider, "Microsoft Software Key Storage Provider", 0));
            Check(NCryptImportKey(provider, IntPtr.Zero, "ECCPRIVATEBLOB", ref d, out key, raw, raw.Length, 0));
        } finally {
            Array.Clear(raw, 0, raw.Length);
            if (key != IntPtr.Zero) NCryptFreeObject(key);
            if (provider != IntPtr.Zero) NCryptFreeObject(provider);
            Marshal.FreeHGlobal(d.items);
            Marshal.FreeHGlobal(entry.data);
        }
    }
    public static void Install(string id, byte[] packet) {
        Guid.ParseExact(id,"N");
        string enc = "FieldRelay-enc-" + id, sig = "FieldRelay-sig-" + id;
        if (CngKey.Exists(enc) || CngKey.Exists(sig)) throw new InvalidOperationException("이미 등록된 키입니다.");
        bool first = false, second = false;
        try {
            Place(enc, packet, 0); first = true;
            Place(sig, packet, 104); second = true;
            foreach (string name in new [] { enc, sig }) {
                using (var k = CngKey.Open(name)) {
                    if (k.ExportPolicy != CngExportPolicies.None) throw new CryptographicException("운영 키 보호 실패");
                    byte[] pub = k.Export(CngKeyBlobFormat.EccPublicBlob);
                    for (int i = 8; i < 72; i++)
                        if (pub[i] != packet[(name == enc ? 0 : 104) + i]) throw new CryptographicException("공개키 오류");
                }
            }
        } catch {
            if (second) using (var k = CngKey.Open(sig)) k.Delete();
            if (first) using (var k = CngKey.Open(enc)) k.Delete();
            throw;
        }
    }
}
