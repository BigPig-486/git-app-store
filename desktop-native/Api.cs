using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace GitAppStore;

/// <summary>服务端 API 客户端（原生 HTTP，无 WebView 参与渲染）。</summary>
public static class Api
{
    // 服务端基址（界面不展示）
    public const string Base = "https://your-server.example.com";

    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(40) };
    private static readonly JsonSerializerOptions Json = new() { PropertyNameCaseInsensitive = true };

    public static string? Token { get; private set; }
    public static string? Email { get; private set; }
    public static bool LoggedIn => !string.IsNullOrWhiteSpace(Token);

    private static string SessionFile => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "GitAppStore", "session.txt");

    public static void LoadSession()
    {
        try
        {
            if (!File.Exists(SessionFile)) return;
            foreach (var line in File.ReadAllLines(SessionFile))
            {
                if (line.StartsWith("token=")) Token = line[6..];
                if (line.StartsWith("email=")) Email = line[6..];
            }
        }
        catch { }
    }

    public static void SaveSession(string token, string email)
    {
        Token = token; Email = email;
        try
        {
            var dir = Path.GetDirectoryName(SessionFile)!;
            Directory.CreateDirectory(dir);
            File.WriteAllText(SessionFile, $"token={token}\nemail={email}\n");
        }
        catch { }
    }

    public static void SignOut()
    {
        Token = null; Email = null;
        try { File.Delete(SessionFile); } catch { }
    }

    private static HttpRequestMessage Req(HttpMethod m, string path)
    {
        var url = path.StartsWith("http") ? path : Base + path;
        var r = new HttpRequestMessage(m, url);
        r.Headers.Add("User-Agent", "GitAppStore-Desktop/1.3");
        if (!string.IsNullOrWhiteSpace(Token)) r.Headers.Add("Authorization", "Bearer " + Token);
        return r;
    }

    public static async Task<string> GetText(string path, CancellationToken ct = default)
    {
        using var req = Req(HttpMethod.Get, path);
        using var res = await Http.SendAsync(req, ct);
        var text = await res.Content.ReadAsStringAsync(ct);
        if (!res.IsSuccessStatusCode) throw new ApiException((int)res.StatusCode, Cut(text));
        return text;
    }

    public static async Task<T> GetJson<T>(string path, CancellationToken ct = default)
    {
        var text = await GetText(path, ct);
        return JsonSerializer.Deserialize<T>(text, Json)!;
    }

    public static async Task<JsonDocument> PostJson(string path, object body, CancellationToken ct = default)
    {
        using var req = Req(HttpMethod.Post, path);
        req.Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");
        using var res = await Http.SendAsync(req, ct);
        var text = await res.Content.ReadAsStringAsync(ct);
        var doc = string.IsNullOrWhiteSpace(text) ? JsonDocument.Parse("{}") : JsonDocument.Parse(text);
        if (!res.IsSuccessStatusCode)
        {
            var msg = doc.RootElement.TryGetProperty("error", out var e1) ? e1.GetString()
                : doc.RootElement.TryGetProperty("message", out var e2) ? e2.GetString() : $"请求失败({(int)res.StatusCode})";
            throw new ApiException((int)res.StatusCode, msg ?? "请求失败");
        }
        return doc;
    }

    private static string Cut(string s) => s.Length > 200 ? s[..200] : s;

    public static string Abs(string url) => string.IsNullOrWhiteSpace(url) ? "" : url.StartsWith("http") ? url : Base + url;

    /// <summary>同步取二进制（图标/截图），带 200 条缓存。WPF 直接给 BitmapImage 一个 http URI
    /// 在部分机器上会静默失败（图标变成首字母），这里统一下载字节再解码。</summary>
    private static readonly Dictionary<string, byte[]> ByteCache = new();
    public static byte[]? PeekBytes(string url)
    {
        lock (ByteCache) { return ByteCache.TryGetValue(url, out var c) ? c : null; }
    }
    public static byte[]? GetBytesSync(string url, int timeoutSec = 8)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        lock (ByteCache) { if (ByteCache.TryGetValue(url, out var c)) return c; }
        var sw = System.Diagnostics.Stopwatch.StartNew();
        try
        {
            using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(timeoutSec));
            using var req = Req(HttpMethod.Get, url);
            using var res = Http.SendAsync(req, cts.Token).GetAwaiter().GetResult();
            if (!res.IsSuccessStatusCode)
            {
                Log($"HTTP {(int)res.StatusCode} {sw.ElapsedMilliseconds}ms {url}");
                return null;
            }
            var bytes = res.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult();
            lock (ByteCache) { if (ByteCache.Count > 300) ByteCache.Clear(); ByteCache[url] = bytes; }
            Log($"OK {bytes.Length}B {sw.ElapsedMilliseconds}ms {url}");
            return bytes;
        }
        catch (Exception ex)
        {
            Log($"ERR {ex.GetType().Name} {sw.ElapsedMilliseconds}ms {url}");
            return null;
        }
    }

    private static void Log(string line)
    {
        try
        {
            var p = Path.Combine(Path.GetTempPath(), "gas-img.log");
            if (File.Exists(p) && new FileInfo(p).Length > 400_000) File.Delete(p);
            File.AppendAllText(p, $"{DateTime.Now:HH:mm:ss} {line}\n");
        }
        catch { }
    }

    public static async Task<Paged> List(string tab = "featured", string q = "", string category = "", int page = 1, int size = 30)
    {
        var path = $"/api/apps?tab={Uri.EscapeDataString(tab)}&page={page}&size={size}";
        if (!string.IsNullOrWhiteSpace(q)) path += "&q=" + Uri.EscapeDataString(q);
        if (!string.IsNullOrWhiteSpace(category) && category != "全部") path += "&category=" + Uri.EscapeDataString(category);
        var paged = await GetJson<Paged>(path);
        foreach (var it in paged.Items)
        {
            it.Icon = Abs(it.Icon);
            it.DownloadUrl = Abs(it.DownloadUrl);
            it.Shots = it.Shots.ConvertAll(Abs);
            foreach (var r in it.Releases) r.DownloadUrl = Abs(r.DownloadUrl);
        }
        return paged;
    }

    public static async Task<AppItem> Detail(string id)
    {
        var text = await GetText("/api/apps/" + Uri.EscapeDataString(id));
        using var doc = JsonDocument.Parse(text);
        var el = doc.RootElement.TryGetProperty("app", out var a) ? a : doc.RootElement;
        var item = el.Deserialize<AppItem>(Json)!;
        item.Icon = Abs(item.Icon);
        item.DownloadUrl = Abs(item.DownloadUrl);
        item.Shots = item.Shots.ConvertAll(Abs);
        foreach (var r in item.Releases) r.DownloadUrl = Abs(r.DownloadUrl);
        return item;
    }

    public static async Task<List<Review>> Reviews(string id)
    {
        var text = await GetText("/api/apps/" + Uri.EscapeDataString(id) + "?sub=reviews");
        using var doc = JsonDocument.Parse(text);
        var root = doc.RootElement;
        JsonElement arr = default;
        if (root.TryGetProperty("reviews", out var r1)) arr = r1;
        else if (root.TryGetProperty("items", out var r2)) arr = r2;
        var list = new List<Review>();
        if (arr.ValueKind == JsonValueKind.Array)
        {
            foreach (var e in arr.EnumerateArray())
            {
                var rv = e.Deserialize<Review>(Json)!;
                rv.Media = rv.Media.ConvertAll(Abs);
                list.Add(rv);
            }
        }
        return list;
    }

    public static Task<Meta> Meta() => GetJson<Meta>("/api/meta");

    /// <summary>我的资料（昵称 / 简介 / 头像）。</summary>
    public static async Task<Profile> Me()
    {
        var text = await GetText("/api/me");
        using var doc = JsonDocument.Parse(text);
        var el = doc.RootElement.TryGetProperty("user", out var u) ? u : doc.RootElement;
        return el.Deserialize<Profile>(Json) ?? new Profile();
    }

    public static async Task<Profile> UpdateProfile(string? name = null, string? bio = null, string? avatar = null)
    {
        var body = new Dictionary<string, object?>();
        if (name != null) body["name"] = name;
        if (bio != null) body["bio"] = bio;
        if (avatar != null) body["avatar"] = avatar;
        using var doc = await PostJson("/api/me", body);
        if (doc.RootElement.TryGetProperty("user", out var u))
            return u.Deserialize<Profile>(Json) ?? new Profile();
        return new Profile();
    }

    /// <summary>商店应用的官方版本信息（用于真实版本比对）。</summary>
    public static async Task<List<StoreVersion>> StoreVersions(IEnumerable<(string pkg, string name)> items, CancellationToken ct = default)
    {
        var list = items.Where(i => !string.IsNullOrWhiteSpace(i.pkg)).Take(120)
            .Select(i => new { packageName = i.pkg, name = i.name }).ToList();
        if (list.Count == 0) return new();
        using var doc = await PostJson("/api/store/versions", new { items = list }, ct);
        var result = new List<StoreVersion>();
        if (doc.RootElement.TryGetProperty("items", out var arr) && arr.ValueKind == JsonValueKind.Array)
            foreach (var e in arr.EnumerateArray()) result.Add(e.Deserialize<StoreVersion>(Json) ?? new StoreVersion());
        return result;
    }

    /// <summary>商店应用的 APK 直链（服务端现解析）。</summary>
    /// <summary>
    /// 商店应用的安装包直连地址：走服务端的下载代理。
    /// 应用宝的 CDN 会对非浏览器请求回一段 JS 挑战页，客户端直接抓直链只会拿到网页，
    /// 服务端已经把挑战跑完并把真包流式转发出来，客户端拿到的就是 200 + APK。
    /// </summary>
    public static string StoreDownloadUrl(string appId) =>
        Base + "/api/store/download?id=" + Uri.EscapeDataString(appId);

    public static async Task<string> StoreApk(string appId)
    {
        var text = await GetText("/api/store/apk?id=" + Uri.EscapeDataString(appId));
        using var doc = JsonDocument.Parse(text);
        if (doc.RootElement.TryGetProperty("url", out var u)) return Abs(u.GetString() ?? "");
        return "";
    }

    public static Task<JsonDocument> SendCode(string email, string purpose = "register") =>
        PostJson("/api/auth/send-code", new { email, purpose });

    public static Task<JsonDocument> Login(string email, string password) =>
        PostJson("/api/auth/login", new { email, password });

    public static Task<JsonDocument> Register(string email, string code, string password) =>
        PostJson("/api/auth/register", new { email, code, password });

    public static Task<JsonDocument> PostReview(string appId, int rating, string content, List<string> media) =>
        PostJson("/api/reviews", new { appId, rating, content, media });

    public static async Task<string> UploadMedia(string file, string? name = null, CancellationToken ct = default)
    {
        var bytes = await File.ReadAllBytesAsync(file, ct);
        var path = "/api/media";
        if (!string.IsNullOrWhiteSpace(name)) path += "?name=" + Uri.EscapeDataString(name);
        using var req = Req(HttpMethod.Post, path);
        req.Content = new ByteArrayContent(bytes);
        req.Content.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("application/octet-stream");
        using var res = await Http.SendAsync(req, ct);
        var text = await res.Content.ReadAsStringAsync(ct);
        if (!res.IsSuccessStatusCode) throw new ApiException((int)res.StatusCode, "上传失败");
        using var doc = JsonDocument.Parse(text);
        var url = doc.RootElement.TryGetProperty("url", out var u) ? u.GetString() : null;
        return url ?? "";
    }
}

public class ApiException : Exception
{
    public int Code { get; }
    public ApiException(int code, string message) : base(message) { Code = code; }
}

public class Profile
{
    [System.Text.Json.Serialization.JsonPropertyName("name")] public string Name { get; set; } = "";
    [System.Text.Json.Serialization.JsonPropertyName("email")] public string Email { get; set; } = "";
    [System.Text.Json.Serialization.JsonPropertyName("bio")] public string Bio { get; set; } = "";
    [System.Text.Json.Serialization.JsonPropertyName("avatar")] public string Avatar { get; set; } = "";
    [System.Text.Json.Serialization.JsonPropertyName("reviews")] public int Reviews { get; set; }
    [System.Text.Json.Serialization.JsonPropertyName("favorites")] public int Favorites { get; set; }
}

public class StoreVersion
{
    [System.Text.Json.Serialization.JsonPropertyName("packageName")] public string PackageName { get; set; } = "";
    [System.Text.Json.Serialization.JsonPropertyName("name")] public string Name { get; set; } = "";
    [System.Text.Json.Serialization.JsonPropertyName("found")] public bool Found { get; set; }
    [System.Text.Json.Serialization.JsonPropertyName("version")] public string Version { get; set; } = "";
    [System.Text.Json.Serialization.JsonPropertyName("size")] public long Size { get; set; }
    [System.Text.Json.Serialization.JsonPropertyName("developer")] public string Developer { get; set; } = "";
    [System.Text.Json.Serialization.JsonPropertyName("updatedAt")] public string UpdatedAt { get; set; } = "";
    [System.Text.Json.Serialization.JsonPropertyName("apkUrl")] public string ApkUrl { get; set; } = "";
    [System.Text.Json.Serialization.JsonPropertyName("storeUrl")] public string StoreUrl { get; set; } = "";
}
