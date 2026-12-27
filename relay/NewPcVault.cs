using System;
using System.Security;
using System.Security.Cryptography;
using System.Runtime.InteropServices;
using System.Text;

public static class NewPcVault {
    [DllImport("bcrypt.dll",CharSet=CharSet.Unicode)]
    static extern int BCryptOpenAlgorithmProvider(out IntPtr h, string alg, string impl, int flags);
    [DllImport("bcrypt.dll")]
    static extern int BCryptDeriveKeyPBKDF2(IntPtr h, byte[] pass, int n, byte[] salt, int m,
        ulong rounds, byte[] key, int length, int flags);
    [DllImport("bcrypt.dll")]
    static extern int BCryptCloseAlgorithmProvider(IntPtr h, int flags);
    const int Header = 360;
    static readonly byte[] Magic = Encoding.ASCII.GetBytes("FCRPC001");
    static byte[] Part(byte[] data, int start, int count) {
        byte[] output = new byte[count];
        Array.Copy(data, start, output, 0, count);
        return output;
    }
    public static byte[] LedgerKey(byte[] packet) { return Part(packet,208,64); }
    static byte[] Derive(SecureString pass, byte[] salt) {
        if (pass == null || pass.Length < 20 || pass.Length > 256)
            throw new ArgumentException("긴 암호를 20~256자로 입력하세요.");
        byte[] key = new byte[64], password = new byte[pass.Length*2];
        IntPtr h = IntPtr.Zero, addr = Marshal.SecureStringToGlobalAllocUnicode(pass);
        try {
            Marshal.Copy(addr, password, 0, password.Length);
            if (BCryptOpenAlgorithmProvider(out h, "SHA256", null, 8) != 0 ||
                BCryptDeriveKeyPBKDF2(h, password, password.Length, salt, salt.Length,
                    600000, key, key.Length, 0) != 0) throw new CryptographicException("암호 처리 실패");
            return key;
        } finally {
            if (h != IntPtr.Zero) BCryptCloseAlgorithmProvider(h,0);
            Marshal.ZeroFreeGlobalAllocUnicode(addr);
            Array.Clear(password,0,password.Length);
        }
    }
    static byte[] Tag(byte[] key, byte[] data, int length) {
        byte[] auth = Part(key,32,32);
        try { using (var mac = new HMACSHA256(auth)) return mac.ComputeHash(data,0,length); }
        finally { Array.Clear(auth,0,32); }
    }
    static byte[] Transform(bool write, byte[] key, byte[] iv, byte[] input, int pos, int size) {
        byte[] secret = Part(key,0,32);
        try {
            using (var aes = Aes.Create()) {
                aes.Mode = CipherMode.CBC;
                aes.Padding = PaddingMode.PKCS7;
                using (var op = write ? aes.CreateEncryptor(secret,iv) : aes.CreateDecryptor(secret,iv))
                    return op.TransformFinalBlock(input,pos,size);
            }
        } finally { Array.Clear(secret,0,32); }
    }
    static byte[] Seal(byte[] prefix, byte[] key, byte[] plain) {
        byte[] iv = new byte[16];
        using (var r = RandomNumberGenerator.Create()) r.GetBytes(iv);
        byte[] enc = Transform(true,key,iv,plain,0,plain.Length);
        byte[] output = new byte[prefix.Length+48+enc.Length];
        Array.Copy(prefix,output,prefix.Length);
        Array.Copy(iv,0,output,prefix.Length,16);
        Array.Copy(enc,0,output,prefix.Length+16,enc.Length);
        Array.Copy(Tag(key,output,output.Length-32),0,output,output.Length-32,32);
        return output;
    }
    static byte[] Open(byte[] file, byte[] key, int prefix, int length) {
        if (length < prefix+64 || (length-prefix)%16 != 0) throw new CryptographicException("파일 손상");
        byte[] expected = Tag(key,file,length-32);
        int diff = 0;
        for (int i=0; i<32; i++) diff |= expected[i]^file[length-32+i];
        if (diff != 0) throw new CryptographicException("암호가 다르거나 파일이 손상됐습니다.");
        return Transform(false,key,Part(file,prefix,16),file,prefix+16,length-prefix-48);
    }
    public static byte[] Wrap(SecureString pass, byte[] packet) {
        if (packet.Length != 272) throw new CryptographicException("키 길이 오류");
        byte[] prefix = new byte[24];
        using (var r = RandomNumberGenerator.Create()) r.GetBytes(prefix);
        Array.Copy(Magic,prefix,8);
        byte[] key = Derive(pass,Part(prefix,8,16));
        try { return Seal(prefix,key,packet); }
        finally { Array.Clear(key,0,key.Length); }
    }
    public static byte[] Unwrap(SecureString pass, byte[] file) {
        if (file.Length < Header+64 || Encoding.ASCII.GetString(file,0,8) != "FCRPC001")
            throw new CryptographicException("파일 손상 또는 지원하지 않는 판입니다.");
        byte[] key = Derive(pass,Part(file,8,16));
        try { return Open(file,key,24,Header); }
        finally { Array.Clear(key,0,key.Length); }
    }
    public static byte[] Write(byte[] file, byte[] key, byte[] plain) {
        return Seal(Part(file,0,Header),key,plain);
    }
    public static byte[] Read(byte[] file, byte[] key) {
        return Open(file,key,Header,file.Length);
    }
}
