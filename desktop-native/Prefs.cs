using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace GitAppStore;

/// <summary>本地偏好设置：界面字号、静默安装、成人内容确认、静默安装白名单。</summary>
public static class Prefs
{
    /// <summary>客户端版本（与安装包、服务端发布记录保持一致）。</summary>
    public const string AppVersion = "1.3.0";

    public static double FontScale { get; private set; } = 1.0;
    public static bool SilentInstall { get; private set; }
    public static bool AgeVerified { get; private set; }

    private static readonly HashSet<string> SilentAllowedIds = new(StringComparer.OrdinalIgnoreCase);

    private static string FilePath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "GitAppStore", "prefs.txt");

    public static IReadOnlyCollection<string> SilentApprovedIds => SilentAllowedIds;

    public static void Load()
    {
        try
        {
            if (!File.Exists(FilePath)) return;
            foreach (var raw in File.ReadAllLines(FilePath))
            {
                var line = raw.Trim();
                if (line.Length == 0 || line.StartsWith("#")) continue;
                var i = line.IndexOf('=');
                if (i <= 0) continue;
                var key = line[..i].Trim();
                var val = line[(i + 1)..].Trim();
                switch (key)
                {
                    case "fontScale":
                        if (double.TryParse(val, out var f) && f >= 0.8 && f <= 1.4) FontScale = f;
                        break;
                    case "silentInstall": SilentInstall = val == "1" || val.Equals("true", StringComparison.OrdinalIgnoreCase); break;
                    case "ageVerified": AgeVerified = val == "1" || val.Equals("true", StringComparison.OrdinalIgnoreCase); break;
                    case "silentAllowed":
                        foreach (var id in val.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                            SilentAllowedIds.Add(id);
                        break;
                }
            }
        }
        catch { }
    }

    public static void Save()
    {
        try
        {
            var dir = Path.GetDirectoryName(FilePath)!;
            Directory.CreateDirectory(dir);
            File.WriteAllLines(FilePath, new[]
            {
                "fontScale=" + FontScale.ToString("0.##"),
                "silentInstall=" + (SilentInstall ? "1" : "0"),
                "ageVerified=" + (AgeVerified ? "1" : "0"),
                "silentAllowed=" + string.Join(",", SilentAllowedIds),
            });
        }
        catch { }
    }

    public static void SetFontScale(double scale)
    {
        FontScale = Math.Clamp(scale, 0.8, 1.4);
        Save();
    }

    public static void SetSilentInstall(bool on)
    {
        SilentInstall = on;
        Save();
    }

    public static void VerifyAge()
    {
        AgeVerified = true;
        Save();
    }

    public static bool IsSilentAllowed(string appId) => !string.IsNullOrWhiteSpace(appId) && SilentAllowedIds.Contains(appId);

    public static void AllowSilent(string appId, bool on)
    {
        if (string.IsNullOrWhiteSpace(appId)) return;
        if (on) SilentAllowedIds.Add(appId); else SilentAllowedIds.Remove(appId);
        Save();
    }

    public static string FontScaleLabel => FontScale switch
    {
        < 0.96 => "小",
        < 1.06 => "标准",
        < 1.19 => "大",
        _ => "特大",
    };

    public static double[] FontScaleOptions => new[] { 0.9, 1.0, 1.12, 1.25 };

    public static string LabelOf(double scale) => scale switch
    {
        < 0.96 => "小",
        < 1.06 => "标准",
        < 1.19 => "大",
        _ => "特大",
    };
}
