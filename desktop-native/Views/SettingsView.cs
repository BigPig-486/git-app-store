using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace GitAppStore.Views;

public class SettingsView : UserControl
{
    public SettingsView()
    {
        Background = UiKit.B("Surface");
        var page = UiKit.Page();
        page.Children.Add(UiKit.T("设置", 22, true));

        // 字号
        var font = new StackPanel();
        font.Children.Add(UiKit.T("文字大小", 15, true));
        font.Children.Add(UiKit.T("调整后整个界面一起放大，不会挤压错位", 11.5, false, "OnSurfVar"));
        var chips = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 10, 0, 0) };
        foreach (var scale in Prefs.FontScaleOptions)
        {
            var rb = new RadioButton
            {
                Style = (Style)Application.Current.Resources["Chip"],
                Content = Prefs.LabelOf(scale),
                Tag = scale,
                GroupName = "fontScale",
                IsChecked = Math.Abs(Prefs.FontScale - scale) < 0.01,
            };
            rb.Checked += (s, _) =>
            {
                if (s is RadioButton r && r.Tag is double v)
                {
                    Prefs.SetFontScale(v);
                    MainWindow.Instance?.ReloadCurrent();
                }
            };
            chips.Children.Add(rb);
        }
        font.Children.Add(chips);
        page.Children.Add(UiKit.Card(font, "SurfLow", 20, new Thickness(0, 14, 0, 10)));

        // 静默安装
        var silent = new StackPanel();
        silent.Children.Add(UiKit.T("静默安装", 15, true));
        var toggle = new CheckBox
        {
            Content = "下载完成后点「安装」不再弹安装向导，直接静默装好",
            IsChecked = Prefs.SilentInstall,
            Margin = new Thickness(0, 8, 0, 0),
            Foreground = UiKit.B("OnSurfVar"),
            FontSize = 12,
        };
        toggle.Checked += (_, _) => Prefs.SetSilentInstall(true);
        toggle.Unchecked += (_, _) => Prefs.SetSilentInstall(false);
        silent.Children.Add(toggle);

        var allowBtn = UiKit.Pill($"允许静默安装的应用（{Prefs.SilentApprovedIds.Count}）", (_, _) =>
        {
            var w = new SilentAppsWindow { Owner = Window.GetWindow(this) };
            if (w.ShowDialog() == true) MainWindow.Instance?.Navigate("set");
        }, primary: false);
        allowBtn.Margin = new Thickness(0, 10, 0, 0);
        silent.Children.Add(allowBtn);
        page.Children.Add(UiKit.Card(silent, "SurfLow", 20, new Thickness(0, 0, 0, 10)));

        // 关于 / 获取客户端
        var client = new StackPanel();
        client.Children.Add(UiKit.T("关于", 15, true));
        client.Children.Add(UiKit.T($"Git App-Store {Prefs.AppVersion} · 原生 Windows 客户端（WPF / .NET 8）", 12, false, "OnSurfVar"));
        client.Children.Add(UiKit.T("开源协议 Apache-2.0 · 界面遵循 Material 3 Expressive（amber）", 12, false, "OnSurfVar"));
        var btns = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 10, 0, 0) };
        btns.Children.Add(UiKit.Pill("下载 Windows 安装包", (_, _) =>
            Downloader.Open(Api.Base + $"/downloads/GitAppStore-{Prefs.AppVersion}-Setup.exe")));
        var apk = UiKit.Pill("下载 Android 版", (_, _) => Downloader.Open(Api.Base + $"/downloads/GitAppStore-{Prefs.AppVersion}.apk"), primary: false);
        apk.Margin = new Thickness(10, 0, 0, 0);
        btns.Children.Add(apk);
        client.Children.Add(btns);
        page.Children.Add(UiKit.Card(client, "SurfLow", 20, new Thickness(0, 0, 0, 10)));

        // 账号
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

/// <summary>勾选哪些应用允许静默安装（等同手机端 Shizuku 的应用白名单）。</summary>
public class SilentAppsWindow : Window
{
    private readonly StackPanel _list = new();
    private readonly TextBlock _msg = new() { FontSize = 11.5, TextWrapping = TextWrapping.Wrap };

    public SilentAppsWindow()
    {
        Title = "允许静默安装的应用";
        Width = 520; Height = 620;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;
        Background = UiKit.B("Surface");

        var page = new StackPanel { Margin = new Thickness(20) };
        page.Children.Add(UiKit.T("允许静默安装的应用", 19, true));
        page.Children.Add(UiKit.T("只有勾选的应用才会静默安装，其它仍然弹正常安装向导", 11.5, false, "OnSurfVar"));
        page.Children.Add(_msg);

        var scroll = new ScrollViewer
        {
            Content = _list,
            Height = 420,
            VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
            Margin = new Thickness(0, 10, 0, 0),
        };
        page.Children.Add(scroll);

        var actions = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 12, 0, 0) };
        actions.Children.Add(UiKit.Pill("完成", (_, _) => { DialogResult = true; Close(); }));
        var cancel = UiKit.Pill("取消", (_, _) => Close(), primary: false);
        cancel.Margin = new Thickness(10, 0, 0, 0);
        actions.Children.Add(cancel);
        page.Children.Add(actions);

        Content = page;
        Loaded += async (_, _) => await LoadAsync();
    }

    private async System.Threading.Tasks.Task LoadAsync()
    {
        _msg.Text = "正在读取应用列表…";
        try
        {
            var paged = await Api.GetJson<Paged>("/api/apps?page=1&size=300");
            _list.Children.Clear();
            foreach (var app in paged.Items.OrderBy(a => a.Name, StringComparer.CurrentCulture))
            {
                var cb = new CheckBox
                {
                    Content = $"{app.Name}　·　{app.TypeLabel}",
                    IsChecked = Prefs.IsSilentAllowed(app.Id),
                    Margin = new Thickness(0, 4, 0, 4),
                    FontSize = 12.5,
                    Foreground = UiKit.B("OnSurface"),
                };
                var id = app.Id;
                cb.Checked += (_, _) => { Prefs.AllowSilent(id, true); _msg.Text = "已允许 " + app.Name; };
                cb.Unchecked += (_, _) => { Prefs.AllowSilent(id, false); _msg.Text = "已取消 " + app.Name; };
                _list.Children.Add(cb);
            }
            _msg.Text = $"共 {paged.Items.Count} 个应用，已允许 {Prefs.SilentApprovedIds.Count} 个";
        }
        catch (Exception ex)
        {
            _msg.Text = "读取失败：" + ex.Message;
            _msg.Foreground = UiKit.B("ErrorBrush");
        }
    }
}
