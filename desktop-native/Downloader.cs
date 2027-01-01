using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;

namespace GitAppStore;

public record DownloadState( double Progress, long Bytes, long Total, string? File, string? Error );

/// <summary>原生下载器：HTTP 流式下载 + 进度回调，完成后打开安装程序 / 文件夹。</summary>
public static class Downloader
{
    private static readonly HttpClient Http = new() { Timeout = Timeout.InfiniteTimeSpan };
    public static readonly ConcurrentDictionary<string, DownloadState> States = new();
    public static event Action<string, DownloadState>? Changed;

    public static bool IsRunning(string key) => States.TryGetValue(key, out var s) && s.File is null && s.Error is null;

    public static double ProgressOf(string key) => States.TryGetValue(key, out var s) ? Math.Round(s.Progress * 100) : 0;

    /// <summary>
    /// 下载一个应用：商店应用直接走服务端的下载代理（它负责穿透 CDN 的挑战页并带上真实文件名），
    /// 其余应用按自己的 downloadUrl 下。
    /// </summary>
    public static async Task StartAppAsync(AppItem app)
    {
        if (IsRunning(app.Id)) return;
        var url = app.DownloadUrl;
        var name = FileNameOf(app);
        if (app.Type == "store")
        {
            Set(app.Id, new DownloadState(0, 0, 0, null, null));
            url = Api.StoreDownloadUrl(app.Id);
        }
        else if (string.IsNullOrWhiteSpace(url))
        {
            Set(app.Id, new DownloadState(0, 0, 0, null, null));
            try
            {
                var resolved = await Api.StoreApk(app.Id);
                if (!string.IsNullOrWhiteSpace(resolved)) url = resolved;
            }
            catch (Exception ex)
            {
                Set(app.Id, new DownloadState(0, 0, 0, null, "解析下载地址失败：" + ex.Message));
                return;
            }
        }
        if (string.IsNullOrWhiteSpace(url))
        {
            Set(app.Id, new DownloadState(0, 0, 0, null, "暂时拿不到下载地址，可去官网下载"));
            return;
        }
        await StartAsync(app.Id, url, name);
    }

    public static string FileNameOf(AppItem app)
    {
        if (!string.IsNullOrWhiteSpace(app.DownloadUrl))
        {
            try
            {
                var file = Path.GetFileName(new Uri(Api.Abs(app.DownloadUrl)).AbsolutePath);
                if (!string.IsNullOrWhiteSpace(file) && file.Contains('.')) return file;
            }
            catch { }
        }
        var baseName = string.IsNullOrWhiteSpace(app.Name) ? "app" : app.Name.Replace(" ", "-");
        return app.Type == "store" ? baseName + ".apk" : baseName + ".bin";
    }

    public static async Task StartAsync(string key, string url, string fileName)
    {
        if (IsRunning(key)) return;
        if (string.IsNullOrWhiteSpace(url)) { Set(key, new DownloadState(0, 0, 0, null, "没有可下载的地址")); return; }
        Set(key, new DownloadState(0, 0, 0, null, null));
        try
        {
            var dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads", "GitAppStore");
            Directory.CreateDirectory(dir);
            var safe = string.IsNullOrWhiteSpace(fileName) ? "app.bin" : string.Concat(fileName.Split(Path.GetInvalidFileNameChars()));
            var target = Path.Combine(dir, safe);
            if (File.Exists(target)) File.Delete(target);

            using var req = new HttpRequestMessage(HttpMethod.Get, url);
            req.Headers.Add("User-Agent", "GitAppStore-Desktop/1.2");
            using var res = await Http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead);
            res.EnsureSuccessStatusCode();
            var total = res.Content.Headers.ContentLength ?? -1;
            await using var input = await res.Content.ReadAsStreamAsync();
            await using var output = File.Create(target);
            var buf = new byte[81920];
            long done = 0;
            var last = 0L;
            int read;
            while ((read = await input.ReadAsync(buf)) > 0)
            {
                await output.WriteAsync(buf.AsMemory(0, read));
                done += read;
                var now = Environment.TickCount64;
                if (now - last > 120)
                {
                    last = now;
                    Set(key, new DownloadState(total > 0 ? (double)done / total : 0, done, total, null, null));
                }
            }
            Set(key, new DownloadState(1, done, total <= 0 ? done : total, target, null));
        }
        catch (Exception ex)
        {
            Set(key, new DownloadState(0, 0, 0, null, ex.Message));
        }
    }

    private static void Set(string key, DownloadState st)
    {
        States[key] = st;
        Changed?.Invoke(key, st);
    }

    public static void Open(string file)
    {
        try { Process.Start(new ProcessStartInfo(file) { UseShellExecute = true }); }
        catch (Exception ex) { System.Windows.MessageBox.Show(ex.Message, "打不开文件"); }
    }

    public static void RevealInFolder(string file)
    {
        try { Process.Start(new ProcessStartInfo("explorer.exe", $"/select,\"{file}\"") { UseShellExecute = true }); } catch { }
    }
}
