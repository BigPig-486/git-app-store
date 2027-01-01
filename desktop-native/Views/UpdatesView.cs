using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace GitAppStore.Views;

/// <summary>检查更新：真实读取本机已安装软件版本，再和服务端目录比对，不是空壳。</summary>
public class UpdatesView : UserControl
{
    private readonly StackPanel _page = new();
    private readonly StackPanel _result = new();
    private readonly ProgressBar _bar = new()
    {
        IsIndeterminate = true,
        Height = 4,
        Background = UiKit.B("SurfHigh"),
        Foreground = UiKit.B("Primary"),
        BorderThickness = new Thickness(0),
        Margin = new Thickness(0, 10, 0, 10),
    };

    public UpdatesView()
    {
        Background = UiKit.B("Surface");
        Content = UiKit.Scroll(_page);

        _page.Children.Add(UiKit.T("检查更新", 22, true));
        _page.Children.Add(UiKit.T($"当前版本 v{Prefs.AppVersion} · 会对比本机已安装软件的版本", 12, false, "OnSurfVar"));

        var actions = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 12, 0, 4) };
        actions.Children.Add(UiKit.Pill("立即检查", async (_, _) => await CheckAsync()));
        var openStore = UiKit.Pill("去商店看新版", (_, _) => MainWindow.Instance?.OpenDetail("custom:git-app-store-windows"), primary: false);
        openStore.Margin = new Thickness(10, 0, 0, 0);
        actions.Children.Add(openStore);
        _page.Children.Add(actions);

        _page.Children.Add(_bar);
        _page.Children.Add(_result);
        _page.Children.Add(new Border { Height = 24 });

        Loaded += async (_, _) => await CheckAsync();
    }

    private async System.Threading.Tasks.Task CheckAsync()
    {
        _result.Children.Clear();
        _bar.Visibility = Visibility.Visible;
        _result.Children.Add(UiKit.T("正在扫描本机已安装软件…", 12, false, "OnSurfVar"));

        List<InstalledApp> installed;
        Paged catalog;
        try
        {
            installed = await System.Threading.Tasks.Task.Run(WindowsApps.Scan);
            catalog = await Api.GetJson<Paged>("/api/apps?page=1&size=300");
        }
        catch (Exception ex)
        {
            _bar.Visibility = Visibility.Collapsed;
            _result.Children.Clear();
            _result.Children.Add(UiKit.T("检查失败：" + ex.Message, 12, false, "OnSurfVar"));
            return;
        }

        var apps = catalog.Items;
        foreach (var a in apps)
        {
            a.Icon = Api.Abs(a.Icon);
            a.DownloadUrl = Api.Abs(a.DownloadUrl);
        }

        // 1. 本应用自身
        var self = apps.FirstOrDefault(a => a.Id == "custom:git-app-store-windows");
        var selfNewer = self != null && WindowsApps.IsNewer(self.Version, Prefs.AppVersion);

        _result.Children.Clear();
        _bar.Visibility = Visibility.Collapsed;

        var selfCard = new StackPanel();
        selfCard.Children.Add(UiKit.T("Git App-Store 本体", 15, true));
        selfCard.Children.Add(UiKit.T(
            self == null ? $"已装 v{Prefs.AppVersion}" : $"已装 v{Prefs.AppVersion} · 最新 v{self.Version}",
            12, false, "OnSurfVar"));
        var selfRow = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 10, 0, 0) };
        if (selfNewer && self != null)
        {
            selfRow.Children.Add(UiKit.DownloadChip(self));
            var note = UiKit.T("发现新版本，点「下载」后点「安装」即可升级", 11.5, false, "Primary");
            note.Margin = new Thickness(10, 0, 0, 0);
            selfRow.Children.Add(note);
        }
        else
        {
            selfRow.Children.Add(UiKit.T("已是最新版本", 12, false, "Primary"));
        }
        selfCard.Children.Add(selfRow);
        _result.Children.Add(UiKit.Card(selfCard, "SurfLow", 20, new Thickness(0, 6, 0, 10)));

        // 2. 目录里能对上的已装应用
        var updatable = new List<(AppItem app, InstalledApp local)>();
        foreach (var app in apps)
        {
            if (app.Id == "custom:git-app-store-windows") continue;
            var local = WindowsApps.Find(installed, app.Name);
            if (local == null) continue;
            if (WindowsApps.IsNewer(app.Version, local.Version)) updatable.Add((app, local));
        }

        _result.Children.Add(UiKit.T("应用更新", 17, true, brush: "OnSurface"));
        _result.Children.Add(UiKit.T(
            $"扫描到本机已安装软件 {installed.Count} 个，其中 {apps.Count(a => WindowsApps.Find(installed, a.Name) != null)} 个在本店目录内",
            11.5, false, "OnSurfVar"));

        if (updatable.Count == 0)
        {
            _result.Children.Add(UiKit.Card(
                UiKit.T("目录内的应用都已是新版；目录外的软件请用各自商店更新", 12, false, "OnSurfVar"),
                "SurfLow", 18, new Thickness(0, 8, 0, 8)));
            return;
        }

        foreach (var (app, local) in updatable)
        {
            var grid = new Grid();
            grid.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(104) });
            grid.Children.Add(UiKit.IconBox(app, 44, 14));

            var mid = new StackPanel { Margin = new Thickness(12, 0, 8, 0), VerticalAlignment = VerticalAlignment.Center };
            mid.Children.Add(UiKit.T(app.Name, 14.5, true, wrap: false));
            mid.Children.Add(UiKit.T($"已装 v{(string.IsNullOrWhiteSpace(local.Version) ? "未知" : local.Version)} → 最新 v{app.Version}", 11.5, false, "Primary"));
            mid.Children.Add(UiKit.T(app.Developer, 11, false, "OnSurfVar"));
            Grid.SetColumn(mid, 1);
            grid.Children.Add(mid);

            var chip = UiKit.DownloadChip(app);
            Grid.SetColumn(chip, 2);
            grid.Children.Add(chip);

            var card = UiKit.Card(grid, "SurfLow", 18, new Thickness(0, 4, 0, 4));
            card.Cursor = System.Windows.Input.Cursors.Hand;
            card.MouseLeftButtonUp += (_, _) => MainWindow.Instance?.OpenDetail(app.Id);
            _result.Children.Add(card);
        }
    }
}
