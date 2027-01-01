using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Win32;

namespace GitAppStore;

public record InstalledApp(string Name, string Version, string Publisher, string? Location);

/// <summary>本机已安装软件扫描（注册表卸载项，64 位 / 32 位 / 当前用户三处）。用于真实版本比对。</summary>
public static class WindowsApps
{
    public static List<InstalledApp> Scan()
    {
        var result = new List<InstalledApp>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        void Read(RegistryHive root, string sub, RegistryView view)
        {
            try
            {
                using var baseKey = RegistryKey.OpenBaseKey(root, view);
                using var key = baseKey.OpenSubKey(sub);
                if (key == null) return;
                foreach (var name in key.GetSubKeyNames())
                {
                    try
                    {
                        using var app = key.OpenSubKey(name);
                        if (app == null) continue;
                        var display = app.GetValue("DisplayName") as string;
                        if (string.IsNullOrWhiteSpace(display)) continue;
                        if (app.GetValue("SystemComponent") is int sc && sc == 1) continue;
                        if (app.GetValue("ParentKeyName") is string pk && pk.Length > 0) continue;
                        var key2 = display + "|" + (app.GetValue("DisplayVersion") as string ?? "");
                        if (!seen.Add(key2)) continue;
                        result.Add(new InstalledApp(
                            display.Trim(),
                            (app.GetValue("DisplayVersion") as string ?? "").Trim(),
                            (app.GetValue("Publisher") as string ?? "").Trim(),
                            (app.GetValue("InstallLocation") as string ?? "").Trim()));
                    }
                    catch { }
                }
            }
            catch { }
        }

        Read(RegistryHive.LocalMachine, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall", RegistryView.Registry64);
        Read(RegistryHive.LocalMachine, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall", RegistryView.Registry32);
        Read(RegistryHive.CurrentUser, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall", RegistryView.Default);

        return result.OrderBy(a => a.Name, StringComparer.CurrentCulture).ToList();
    }

    /// <summary>把名字归一化后比较（去掉空格、标点、大小写差异，去掉常见后缀）。</summary>
    public static string Normalize(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return "";
        var s = name.ToLowerInvariant();
        foreach (var junk in new[] { "(", ")", "（", "）", "【", "】", "-", "_", ".", " ", "·", "64位", "32位", "x64", "x86" })
            s = s.Replace(junk, "");
        foreach (var suffix in new[] { "官方版", "客户端", "电脑版", "桌面版", "forwindows", "windows版" })
            s = s.Replace(suffix, "");
        return s.Trim();
    }

    /// <summary>在已装列表里找同名应用（优先完全一致，其次互相包含）。</summary>
    public static InstalledApp? Find(List<InstalledApp> all, string appName)
    {
        var target = Normalize(appName);
        if (target.Length == 0) return null;
        var exact = all.FirstOrDefault(a => Normalize(a.Name) == target);
        if (exact != null) return exact;
        if (target.Length < 3) return null;
        return all.FirstOrDefault(a =>
        {
            var n = Normalize(a.Name);
            return n.Length >= 3 && (n.Contains(target) || target.Contains(n));
        });
    }

    /// <summary>版本号按数字段逐段比较，latest 是否比 installed 新。</summary>
    public static bool IsNewer(string? latest, string? installed)
    {
        if (string.IsNullOrWhiteSpace(latest)) return false;
        if (string.IsNullOrWhiteSpace(installed)) return true;
        static int[] Parts(string v) => v.Split(new[] { '.', '-', '_', '+' }, StringSplitOptions.RemoveEmptyEntries)
            .Select(p => int.TryParse(new string(p.TakeWhile(char.IsDigit).ToArray()), out var n) ? n : -1)
            .Where(n => n >= 0).ToArray();
        var a = Parts(latest);
        var b = Parts(installed);
        if (a.Length == 0) return false;
        for (var i = 0; i < Math.Max(a.Length, b.Length); i++)
        {
            var x = i < a.Length ? a[i] : 0;
            var y = i < b.Length ? b[i] : 0;
            if (x != y) return x > y;
        }
        return false;
    }
}
