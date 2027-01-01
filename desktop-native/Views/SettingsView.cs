using System;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;

namespace GitAppStore.Views;

public class SettingsView : UserControl
{
    public SettingsView()
    {
        Background = UiKit.B("Surface");
        var page = UiKit.Page();
        page.Children.Add(UiKit.T("设置", 22, true));

        var about = new StackPanel();
        about.Children.Add(UiKit.T("关于", 15, true));
        about.Children.Add(UiKit.T("Git App-Store 1.2.0 · 原生 Windows 客户端（WPF / .NET 8）", 12, false, "OnSurfVar"));
        about.Children.Add(UiKit.T("开源协议 Apache-2.0 · 界面遵循 Material 3 Expressive（amber）", 12, false, "OnSurfVar"));
        page.Children.Add(UiKit.Card(about, "SurfLow", 20, new Thickness(0, 14, 0, 10)));

        var client = new StackPanel();
        client.Children.Add(UiKit.T("获取客户端", 15, true));
        var btns = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 10, 0, 0) };
        btns.Children.Add(UiKit.Pill("下载 Windows 安装包", (_, _) =>
            Downloader.Open(Api.Base + "/downloads/GitAppStore-1.2.0-Setup.exe")));
        var apk = UiKit.Pill("下载 Android 版", (_, _) => Downloader.Open(Api.Base + "/downloads/GitAppStore-1.2.0.apk"), primary: false);
        apk.Margin = new Thickness(10, 0, 0, 0);
        btns.Children.Add(apk);
        client.Children.Add(btns);
        page.Children.Add(UiKit.Card(client, "SurfLow", 20, new Thickness(0, 0, 0, 10)));

        var acc = new StackPanel();
        acc.Children.Add(UiKit.T("账号", 15, true));
        acc.Children.Add(UiKit.T(Api.LoggedIn ? $"当前账号：{Api.Email}" : "未登录", 12, false, "OnSurfVar"));
        if (Api.LoggedIn)
        {
            var outBtn = UiKit.Pill("退出登录", (_, _) => { Api.SignOut(); MainWindow.Instance?.Navigate("set"); }, primary: false);
            outBtn.Margin = new Thickness(0, 10, 0, 0);
            acc.Children.Add(outBtn);
        }
        page.Children.Add(UiKit.Card(acc, "SurfLow", 20));

        Content = UiKit.Scroll(page);
    }
}
