using System;
using System.Diagnostics;
using System.IO;
using System.Threading.Tasks;

namespace GitAppStore;

/// <summary>安装器调用：默认走系统安装程序；开启静默安装且应用在白名单里时，用静默参数直接装。</summary>
public static class Installer
{
    public static string ExtensionOf(string file) =>
        string.IsNullOrWhiteSpace(file) ? "" : Path.GetExtension(file).ToLowerInvariant();

    public static bool CanSilentInstall(string file) => ExtensionOf(file) is ".exe" or ".msi" or ".msix" or ".appx";

    /// <summary>安装下载好的文件。返回给用户的提示文案。</summary>
    public static string Install(AppItem app, string file)
    {
        if (string.IsNullOrWhiteSpace(file) || !File.Exists(file)) return "安装包不存在，请重新下载";
        var ext = ExtensionOf(file);

        // 手机端安装包 / 压缩包不能在电脑上直接安装，打开所在文件夹让用户自行处理
        if (ext is ".apk" or ".zip" or ".bin" or ".apks" or ".xapk")
        {
            Downloader.RevealInFolder(file);
            return ext == ".apk" ? "已打开文件夹，可传到手机安装" : "已打开所在文件夹";
        }

        var silent = Prefs.SilentInstall && Prefs.IsSilentAllowed(app.Id) && CanSilentInstall(file);
        try
        {
            if (silent)
            {
                var args = ext == ".msi" ? "/qn /norestart" : "/S";
                var psi = new ProcessStartInfo(file, args)
                {
                    UseShellExecute = true,
                    WindowStyle = ProcessWindowStyle.Hidden,
                };
                Process.Start(psi);
            }
            else
            {
                Process.Start(new ProcessStartInfo(file) { UseShellExecute = true });
            }
        }
        catch (Exception ex)
        {
            return "启动安装失败：" + ex.Message;
        }

        if (!silent) return ext == ".msi" ? "已启动安装程序" : "已启动安装程序，请按提示完成";
        _ = Task.Run(async () =>
        {
            try
            {
                await Task.Delay(1200);
                var p = Process.GetProcessesByName(Path.GetFileNameWithoutExtension(file));
                foreach (var proc in p)
                {
                    try { proc.WaitForExit(); } catch { }
                }
            }
            catch { }
        });
        return "静默安装中，稍等一下就好";
    }

    public static void OpenFolder(string file) => Downloader.RevealInFolder(file);
}
