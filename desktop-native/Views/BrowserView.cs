using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace GitAppStore.Views;

/// <summary>内置浏览器（WebView2），顶部显示链接可长按/右键复制，右上角三点菜单含「访问电脑版」。</summary>
public class BrowserView : UserControl
{
    private readonly WebView2 _web = new();
    private readonly TextBox _addr = new();
    private readonly string _url;
    private string _title;

    public BrowserView(string url, string title = "")
    {
        _url = url;
        _title = title;
        Background = UiKit.B("Surface");

        var root = new DockPanel();

        // 顶部工具条
        var bar = new Border
        {
            Background = UiKit.B("SurfLow"),
            Padding = new Thickness(14, 10, 14, 10),
        };
        var barGrid = new Grid();
        barGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        barGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        barGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });

        var back = IconBtn("\uE72B", () => { if (_web.CoreWebView2 != null && _web.CoreWebView2.CanGoBack) _web.CoreWebView2.GoBack(); });
        barGrid.Children.Add(back);

        _addr.Text = url;
        _addr.IsReadOnly = true;
        _addr.Height = 36;
        _addr.Margin = new Thickness(10, 0, 10, 0);
        _addr.Padding = new Thickness(12, 6, 12, 6);
        _addr.BorderThickness = new Thickness(0);
        _addr.Background = UiKit.B("SurfHigh");
        _addr.Foreground = UiKit.B("OnSurface");
        _addr.FontSize = 12;
        _addr.Cursor = Cursors.IBeam;
        _addr.ToolTip = "长按或右键可复制链接";
        _addr.PreviewMouseLeftButtonDown += (_, _) => { };
        _addr.ContextMenu = BuildCopyMenu();
        Grid.SetColumn(_addr, 1);
        barGrid.Children.Add(_addr);

        var menuBtn = IconBtn("\uE712", null);
        menuBtn.Click += (_, _) => ShowMenu(menuBtn);
        Grid.SetColumn(menuBtn, 2);
        barGrid.Children.Add(menuBtn);

        bar.Child = barGrid;
        DockPanel.SetDock(bar, Dock.Top);
        root.Children.Add(bar);

        root.Children.Add(_web);
        Content = root;

        Loaded += async (_, _) => await InitAsync();
    }

    private ContextMenu BuildCopyMenu()
    {
        var menu = new ContextMenu();
        var copy = new MenuItem { Header = "复制链接" };
        copy.Click += (_, _) => { try { Clipboard.SetText(_addr.Text); } catch { } };
        var open = new MenuItem { Header = "用系统浏览器打开" };
        open.Click += (_, _) => Downloader.Open(_addr.Text);
        menu.Items.Add(copy);
        menu.Items.Add(open);
        return menu;
    }

    private Button IconBtn(string glyph, Action? onClick)
    {
        var b = new Button
        {
            Content = new TextBlock { Text = glyph, FontFamily = new System.Windows.Media.FontFamily("Segoe MDL2 Assets"), FontSize = 15 },
            Style = (Style)Application.Current.Resources["RailBtn"],
            Width = 40, Height = 36, Padding = new Thickness(0),
        };
        if (onClick != null) b.Click += (_, _) => onClick();
        return b;
    }

    private void ShowMenu(Button anchor)
    {
        var menu = new ContextMenu();
        var desktop = new MenuItem { Header = "访问电脑版" };
        desktop.Click += (_, _) =>
        {
            try
            {
                _web.CoreWebView2.Settings.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
                _web.Reload();
            }
            catch { }
        };
        var mobile = new MenuItem { Header = "访问手机版" };
        mobile.Click += (_, _) =>
        {
            try
            {
                _web.CoreWebView2.Settings.UserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
                _web.Reload();
            }
            catch { }
        };
        var copy = new MenuItem { Header = "复制链接" };
        copy.Click += (_, _) => { try { Clipboard.SetText(_addr.Text); } catch { } };
        var ext = new MenuItem { Header = "用系统浏览器打开" };
        ext.Click += (_, _) => Downloader.Open(_addr.Text);
        var reload = new MenuItem { Header = "刷新" };
        reload.Click += (_, _) => _web.Reload();
        var back = new MenuItem { Header = "返回应用详情" };
        back.Click += (_, _) => MainWindow.Instance?.Back();

        menu.Items.Add(desktop);
        menu.Items.Add(mobile);
        menu.Items.Add(new Separator());
        menu.Items.Add(copy);
        menu.Items.Add(ext);
        menu.Items.Add(reload);
        menu.Items.Add(new Separator());
        menu.Items.Add(back);
        menu.PlacementTarget = anchor;
        menu.IsOpen = true;
    }

    private async System.Threading.Tasks.Task InitAsync()
    {
        try
        {
            var dataDir = System.IO.Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "GitAppStore", "webview");
            var env = await CoreWebView2Environment.CreateAsync(null, dataDir);
            await _web.EnsureCoreWebView2Async(env);
            _web.CoreWebView2.SourceChanged += (_, _) =>
            {
                try { _addr.Text = _web.CoreWebView2.Source; } catch { }
            };
            _web.CoreWebView2.Navigate(_url);
        }
        catch (Exception ex)
        {
            var sp = new StackPanel { Margin = new Thickness(20) };
            sp.Children.Add(UiKit.T("内置浏览器初始化失败：" + ex.Message, 13, false, "OnSurfVar"));
            var btn = UiKit.Pill("用系统浏览器打开", (_, _) => Downloader.Open(_url), primary: false);
            btn.HorizontalAlignment = HorizontalAlignment.Left;
            sp.Children.Add(btn);
            Content = sp;
        }
    }
}
