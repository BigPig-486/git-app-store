using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Threading;

namespace GitAppStore.Views;

public class DetailView : UserControl
{
    private readonly string _id;
    private readonly StackPanel _page = new();
    private readonly DispatcherTimer _timer = new() { Interval = TimeSpan.FromMilliseconds(400) };

    public DetailView(string id)
    {
        _id = id;
        Background = UiKit.B("Surface");
        Content = UiKit.Scroll(_page);
        _page.Children.Add(UiKit.T("应用详情", 22, true));
        Loaded += async (_, _) => await LoadAsync();
        Unloaded += (_, _) => _timer.Stop();
    }

    private async System.Threading.Tasks.Task LoadAsync()
    {
        try
        {
            var app = await Api.Detail(_id);
            if (app.Adult && !Prefs.AgeVerified)
            {
                RenderAdultGate(app);
                return;
            }
            List<Review> reviews;
            try { reviews = await Api.Reviews(_id); } catch { reviews = new(); }
            Render(app, reviews);
            _timer.Tick += (_, _) => UpdateDownload(app);
            _timer.Start();
        }
        catch (Exception ex)
        {
            _page.Children.Add(UiKit.T("加载失败：" + ex.Message, 13, false, "OnSurfVar"));
        }
    }

    /// <summary>成人内容确认：先提示已标记，再填出生日期，满 18 岁才放行。</summary>
    private void RenderAdultGate(AppItem app)
    {
        _page.Children.Clear();
        var card = new StackPanel();
        card.Children.Add(UiKit.T("Git App-Store 已标记成人内容", 20, true));
        card.Children.Add(UiKit.T("这个应用包含仅供成年人查看的内容。继续之前请填写你的出生日期。", 12.5, false, "OnSurfVar"));

        var inputRow = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 14, 0, 0) };
        var birth = new TextBox
        {
            Style = (Style)Application.Current.Resources["PillText"],
            Width = 180,
            Text = "",
            ToolTip = "格式：1998-05-20",
        };
        inputRow.Children.Add(birth);
        var tip = UiKit.T("格式 YYYY-MM-DD", 11.5, false, "OnSurfVar");
        tip.Margin = new Thickness(10, 0, 0, 0);
        inputRow.Children.Add(tip);
        card.Children.Add(inputRow);

        var msg = UiKit.T("", 12, false, "OnSurfVar");
        msg.Margin = new Thickness(0, 8, 0, 0);
        card.Children.Add(msg);

        var actions = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 12, 0, 0) };
        actions.Children.Add(UiKit.Pill("我已满 18 岁，继续", (_, _) =>
        {
            var text = (birth.Text ?? "").Trim();
            if (!DateTime.TryParse(text, out var date) || date.Year < 1900 || date > DateTime.Today)
            {
                msg.Text = "出生日期格式不对，请按 1998-05-20 这样填";
                msg.Foreground = UiKit.B("ErrorBrush");
                return;
            }
            var age = DateTime.Today.Year - date.Year - (DateTime.Today.DayOfYear < date.DayOfYear ? 1 : 0);
            if (age < 18)
            {
                msg.Text = $"你今年 {age} 岁，未满 18 岁不能查看这个应用";
                msg.Foreground = UiKit.B("ErrorBrush");
                return;
            }
            Prefs.VerifyAge();
            _page.Children.Clear();
            _page.Children.Add(UiKit.T("应用详情", 22, true));
            _ = ReloadAsync();
        }, primary: true));
        var back = UiKit.Pill("返回", (_, _) => MainWindow.Instance?.Back(), primary: false);
        back.Margin = new Thickness(10, 0, 0, 0);
        actions.Children.Add(back);
        card.Children.Add(actions);

        _page.Children.Add(UiKit.Card(card, "SurfLow", 24, new Thickness(0, 18, 0, 10)));
        _page.Children.Add(UiKit.T($"应用：{app.Name} · {app.Developer}", 11.5, false, "OnSurfVar"));
    }

    private void OnLoadedNoop(object sender, RoutedEventArgs e) { }

    private async System.Threading.Tasks.Task ReloadAsync()
    {
        try
        {
            var app = await Api.Detail(_id);
            List<Review> reviews;
            try { reviews = await Api.Reviews(_id); } catch { reviews = new(); }
            Render(app, reviews);
        }
        catch (Exception ex)
        {
            _page.Children.Add(UiKit.T("加载失败：" + ex.Message, 13, false, "OnSurfVar"));
        }
    }

    private void Render(AppItem app, List<Review> reviews)
    {
        // 头部
        var head = new Grid { Margin = new Thickness(0, 14, 0, 6) };
        head.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        head.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        head.Children.Add(UiKit.IconBox(app, 84, 24, priority: true));

        var info = new StackPanel { Margin = new Thickness(16, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center };
        var nameRow = new StackPanel { Orientation = Orientation.Horizontal };
        nameRow.Children.Add(UiKit.T(app.Name, 22, true, wrap: false));
        if (app.OpenSource) nameRow.Children.Add(UiKit.Seal("开源", 12));
        info.Children.Add(nameRow);
        info.Children.Add(UiKit.T(app.Developer, 12.5, false, "OnSurfVar"));
        info.Children.Add(UiKit.T(
            string.Join(" · ", new[]
            {
                string.IsNullOrWhiteSpace(app.Version) ? null : "v" + app.Version,
                string.IsNullOrWhiteSpace(app.Category) ? null : app.Category,
                string.IsNullOrWhiteSpace(app.License) ? null : app.License,
                string.IsNullOrWhiteSpace(app.SizeText) ? null : app.SizeText,
            }.Where(x => x != null)!), 11.5, false, "OnSurfVar"));
        Grid.SetColumn(info, 1);
        head.Children.Add(info);
        _page.Children.Add(head);

        // 操作区
        var actions = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 6, 0, 12) };
        var dlHost = new StackPanel();
        actions.Children.Add(dlHost);
        BuildDownloadButton(app, dlHost);

        if (!string.IsNullOrWhiteSpace(app.StoreUrl))
        {
            var official = UiKit.Pill("官网下载", (_, _) => MainWindow.Instance?.OpenBrowser(app.StoreUrl, app.Name), primary: false);
            official.Margin = new Thickness(10, 0, 0, 0);
            actions.Children.Add(official);
        }

        if (!string.IsNullOrWhiteSpace(app.SourceUrl))
        {
            var view = UiKit.Pill("查看源码", (_, _) => MainWindow.Instance?.OpenBrowser(app.SourceUrl, app.Name), primary: false);
            view.Margin = new Thickness(10, 0, 0, 0);
            actions.Children.Add(view);
        }
        Button favBtn = null!;
        favBtn = UiKit.Pill(LibraryView.LoadFavs().Contains(app.Id) ? "已收藏" : "收藏", (_, _) =>
        {
            var on = LibraryView.Toggle(app.Id);
            favBtn.Content = on ? "已收藏" : "收藏";
        }, primary: false);
        favBtn.Margin = new Thickness(10, 0, 0, 0);
        actions.Children.Add(favBtn);
        _page.Children.Add(actions);

        // 介绍图（没有截图就留白占位，保持版面一致）
        _page.Children.Add(UiKit.T("应用介绍图", 17, true, brush: "OnSurface"));
        var strip = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 8, 0, 6) };
        if (app.Shots.Count == 0)
        {
            for (var i = 0; i < 3; i++)
            {
                var ph = new Border
                {
                    Width = 220, Height = 132, CornerRadius = new CornerRadius(16),
                    Background = UiKit.B("SurfHigh"), Margin = new Thickness(0, 0, 10, 0),
                    Child = new TextBlock
                    {
                        Text = "暂无截图", FontSize = 11.5, Foreground = UiKit.B("OnSurfVar"),
                        HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center,
                    },
                };
                strip.Children.Add(ph);
            }
        }
        else
        {
            foreach (var s in app.Shots)
            {
                var border = new Border
                {
                    Width = 220, Height = 132, CornerRadius = new CornerRadius(16),
                    Background = UiKit.B("SurfHigh"), Margin = new Thickness(0, 0, 10, 0), ClipToBounds = true,
                };
                UiKit.FillImage(border, s, clipW: 220, clipH: 132, clipR: 16);
                strip.Children.Add(border);
            }
        }
        var shotScroll = new ScrollViewer { Content = strip, HorizontalScrollBarVisibility = ScrollBarVisibility.Auto, VerticalScrollBarVisibility = ScrollBarVisibility.Disabled };
        _page.Children.Add(shotScroll);

        // 简介
        var desc = new StackPanel();
        desc.Children.Add(UiKit.T("简介", 15, true));
        var body = UiKit.PlainMd(app.Description);
        var change = UiKit.PlainMd(app.Changelog);
        if (!string.IsNullOrWhiteSpace(change)) body += "\n\n更新说明：" + change;
        desc.Children.Add(UiKit.T(body, 12.5, false, "OnSurfVar"));
        _page.Children.Add(UiKit.Card(desc, "SurfLow", 20, new Thickness(0, 10, 0, 10)));

        // 开源地址
        if (!string.IsNullOrWhiteSpace(app.SourceUrl))
        {
            var src = new StackPanel();
            var srcHead = new Grid();
            srcHead.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            srcHead.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            srcHead.Children.Add(UiKit.T("开源地址", 15, true));
            srcHead.Children.Add(UiKit.T("点击复制", 11, false, "OnSurfVar"));
            Grid.SetColumn(srcHead.Children[1], 1);
            src.Children.Add(srcHead);
            var urlBox = new Border
            {
                Background = UiKit.B("Surface"), CornerRadius = new CornerRadius(10),
                Padding = new Thickness(12, 8, 12, 8), Margin = new Thickness(0, 8, 0, 10),
                Cursor = Cursors.Hand,
                Child = UiKit.T(app.SourceUrl, 11.5, false, "OnSurface", wrap: false),
            };
            urlBox.MouseLeftButtonUp += (_, _) =>
            {
                try { Clipboard.SetText(app.SourceUrl); } catch { }
                MainWindow.Instance?.Toast("链接已复制");
            };
            src.Children.Add(urlBox);
            var srcActions = new StackPanel { Orientation = Orientation.Horizontal };
            srcActions.Children.Add(UiKit.Pill("在应用内打开", (_, _) => MainWindow.Instance?.OpenBrowser(app.SourceUrl, app.Name)));
            var copy = UiKit.Pill("复制链接", (_, _) =>
            {
                try { Clipboard.SetText(app.SourceUrl); } catch { }
                MainWindow.Instance?.Toast("链接已复制");
            }, primary: false);
            copy.Margin = new Thickness(10, 0, 0, 0);
            srcActions.Children.Add(copy);
            src.Children.Add(srcActions);
            _page.Children.Add(UiKit.Card(src, "SurfLow", 20, new Thickness(0, 0, 0, 15)));
        }

        // 历史版本
        if (app.Releases.Count > 0)
        {
            _page.Children.Add(UiKit.T("历史版本", 17, true));
            foreach (var r in app.Releases)
            {
                var row = new Grid();
                row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
                var left = new StackPanel();
                left.Children.Add(UiKit.T(string.IsNullOrWhiteSpace(r.Name) ? r.Tag : r.Name, 13.5, true));
                left.Children.Add(UiKit.T(
                    string.Join(" · ", new[]
                    {
                        r.Tag,
                        r.PublishedAt.Length >= 10 ? r.PublishedAt[..10] : r.PublishedAt,
                        r.Size > 0 ? $"{r.Size / 1024.0 / 1024.0:F1} MB" : "",
                    }.Where(x => !string.IsNullOrWhiteSpace(x))), 11, false, "OnSurfVar"));
                row.Children.Add(left);
                if (!string.IsNullOrWhiteSpace(r.DownloadUrl))
                {
                    var dl = UiKit.Pill("下载", (_, _) =>
                        _ = Downloader.StartAsync(app.Id + r.Tag, r.DownloadUrl, $"{app.Name}-{r.Tag}.bin"), primary: false);
                    Grid.SetColumn(dl, 1);
                    row.Children.Add(dl);
                }
                _page.Children.Add(UiKit.Card(row, "SurfLow", 18, new Thickness(0, 4, 0, 4)));
            }
        }

        // 评论
        var cmtHead = new Grid { Margin = new Thickness(0, 16, 0, 6) };
        cmtHead.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        cmtHead.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        cmtHead.Children.Add(UiKit.T("评分与评论", 17, true));
        var write = UiKit.Pill("写评论", (_, _) =>
        {
            if (!Api.LoggedIn)
            {
                var w = new AuthWindow { Owner = Window.GetWindow(this) };
                w.ShowDialog();
                return;
            }
            var rw = new ReviewWindow(app) { Owner = Window.GetWindow(this) };
            if (rw.ShowDialog() == true) MainWindow.Instance?.OpenDetail(app.Id);
        }, primary: false);
        Grid.SetColumn(write, 1);
        cmtHead.Children.Add(write);
        _page.Children.Add(cmtHead);

        if (reviews.Count == 0) _page.Children.Add(UiKit.T("还没有评论，来说两句", 12.5, false, "OnSurfVar"));
        foreach (var rv in reviews)
        {
            var sp = new StackPanel();
            var top = new StackPanel { Orientation = Orientation.Horizontal };
            top.Children.Add(UiKit.T(rv.Author, 13.5, true, wrap: false));
            var stars = UiKit.T(UiKit.StarText(rv.Rating), 12, false, "#E7A400", wrap: false);
            stars.Margin = new Thickness(8, 0, 0, 0);
            top.Children.Add(stars);
            top.Children.Add(UiKit.T(rv.CreatedAt.Length >= 10 ? rv.CreatedAt[..10] : rv.CreatedAt, 11, false, "OnSurfVar", wrap: false));
            sp.Children.Add(top);
            if (!string.IsNullOrWhiteSpace(rv.Content)) sp.Children.Add(UiKit.T(rv.Content, 12.5, false, "OnSurface"));
            if (rv.Media.Count > 0)
            {
                var media = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 8, 0, 0) };
                foreach (var m in rv.Media)
                {
                    var b = new Border { Width = 76, Height = 76, CornerRadius = new CornerRadius(12), Background = UiKit.B("SurfHigh"), Margin = new Thickness(0, 0, 6, 0), ClipToBounds = true };
                    UiKit.FillImage(b, m, clipW: 76, clipH: 76, clipR: 12);
                    media.Children.Add(b);
                }
                sp.Children.Add(media);
            }
            if (rv.Status == "pending") sp.Children.Add(UiKit.T("审核中", 11, false, "Primary"));
            _page.Children.Add(UiKit.Card(sp, "SurfLow", 18, new Thickness(0, 4, 0, 4)));
        }

        _page.Children.Add(new Border { Height = 24 });
    }

    private void BuildDownloadButton(AppItem app, StackPanel host)
    {
        host.Children.Clear();
        var row = new StackPanel { Orientation = Orientation.Horizontal };
        row.Children.Add(UiKit.DownloadChip(app, 110));
        host.Children.Add(row);

        var bar = new M3CircularProgress
        {
            Width = M3CircularProgress.SpecSize,
            Height = M3CircularProgress.SpecSize,
            Margin = new Thickness(0, 10, 0, 0),
            HorizontalAlignment = HorizontalAlignment.Left,
            Wavy = true,
            Value = 0,
            Visibility = Visibility.Collapsed,
        };
        host.Children.Add(bar);

        var reveal = UiKit.Pill("打开所在文件夹", (_, _) =>
        {
            if (Downloader.States.TryGetValue(app.Id, out var s) && s.File != null) Installer.OpenFolder(s.File!);
        }, primary: false);
        reveal.Visibility = Visibility.Collapsed;
        reveal.Margin = new Thickness(0, 8, 0, 0);
        host.Children.Add(reveal);

        void OnChanged(string key, DownloadState st)
        {
            if (key != app.Id) return;
            Dispatcher.Invoke(() =>
            {
                var running = st.File == null && st.Error == null;
                bar.Visibility = running ? Visibility.Visible : Visibility.Collapsed;
                bar.IsIndeterminate = running && st.Total <= 0;
                bar.Value = st.Progress;
                reveal.Visibility = st.File != null ? Visibility.Visible : Visibility.Collapsed;
            });
        }

        Downloader.Changed += OnChanged;
        Unloaded += (_, _) => Downloader.Changed -= OnChanged;
        if (Downloader.States.TryGetValue(app.Id, out var cur)) OnChanged(app.Id, cur);
    }

    private void UpdateDownload(AppItem app)
    {
        if (!Downloader.States.TryGetValue(app.Id, out var st)) return;
        if (st.File != null || st.Error != null) return;
    }

    private static string FileNameOf(AppItem app)
    {
        var baseName = string.IsNullOrWhiteSpace(app.Name) ? "app" : app.Name.Replace(" ", "-");
        if (!string.IsNullOrWhiteSpace(app.DownloadUrl))
        {
            try
            {
                var path = new Uri(app.DownloadUrl).AbsolutePath;
                var file = System.IO.Path.GetFileName(path);
                if (!string.IsNullOrWhiteSpace(file) && file.Contains('.')) return file;
            }
            catch { }
        }
        return baseName + ".bin";
    }
}

/// <summary>写评论（原生窗口，支持图片/视频附件上传）。</summary>
public class ReviewWindow : Window
{
    private readonly AppItem _app;
    private readonly TextBox _content = new() { AcceptsReturn = true, Height = 90 };
    private readonly StackPanel _mediaRow = new() { Orientation = Orientation.Horizontal };
    private readonly List<string> _media = new();
    private readonly TextBlock _msg = new() { FontSize = 11.5, TextWrapping = TextWrapping.Wrap };
    private int _rating = 5;

    public ReviewWindow(AppItem app)
    {
        _app = app;
        Title = "给 " + app.Name + " 评分";
        Width = 460; Height = 520;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;
        Background = UiKit.B("Surface");

        var page = new StackPanel { Margin = new Thickness(22) };
        page.Children.Add(UiKit.T("评分", 18, true));
        var stars = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 6, 0, 10) };
        var starButtons = new List<Button>();
        for (var i = 1; i <= 5; i++)
        {
            var idx = i;
            var b = new Button
            {
                Content = "★", FontSize = 26, Background = Brushes.Transparent, BorderThickness = new Thickness(0),
                Foreground = new SolidColorBrush(Color.FromRgb(231, 164, 0)), Cursor = Cursors.Hand, Padding = new Thickness(2),
            };
            b.Click += (_, _) =>
            {
                _rating = idx;
                for (var k = 0; k < starButtons.Count; k++)
                    starButtons[k].Content = k < idx ? "★" : "☆";
            };
            starButtons.Add(b);
            stars.Children.Add(b);
        }
        page.Children.Add(stars);

        _content.Style = (Style)Application.Current.Resources["PillText"];
        _content.TextWrapping = TextWrapping.Wrap;
        _content.VerticalContentAlignment = VerticalAlignment.Top;
        page.Children.Add(UiKit.T("评论内容", 11.5, false, "OnSurfVar"));
        page.Children.Add(_content);

        var attach = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 10, 0, 0) };
        attach.Children.Add(UiKit.Pill("添加图片/视频", (_, _) => PickMedia(), primary: false));
        page.Children.Add(attach);
        page.Children.Add(_mediaRow);
        page.Children.Add(_msg);

        var actions = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 14, 0, 0) };
        actions.Children.Add(UiKit.Pill("发布", async (_, _) =>
        {
            try
            {
                await Api.PostReview(_app.Id, _rating, _content.Text.Trim(), _media);
                DialogResult = true;
                Close();
            }
            catch (Exception ex)
            {
                _msg.Text = "提交失败：" + ex.Message;
                _msg.Foreground = UiKit.B("ErrorBrush");
            }
        }));
        page.Children.Add(actions);

        Content = page;
    }

    private void PickMedia()
    {
        var dlg = new Microsoft.Win32.OpenFileDialog
        {
            Multiselect = true,
            Filter = "图片或视频|*.png;*.jpg;*.jpeg;*.gif;*.webp;*.mp4;*.webm",
        };
        if (dlg.ShowDialog() != true) return;
        foreach (var file in dlg.FileNames)
        {
            if (_media.Count >= 4) break;
            try
            {
                var url = Api.UploadMedia(file).GetAwaiter().GetResult();
                if (string.IsNullOrWhiteSpace(url)) continue;
                _media.Add(url);
                var b = new Border { Width = 70, Height = 70, CornerRadius = new CornerRadius(12), Background = UiKit.B("SurfHigh"), Margin = new Thickness(0, 8, 8, 0), ClipToBounds = true };
                UiKit.FillImage(b, url);
                _mediaRow.Children.Add(b);
            }
            catch (Exception ex)
            {
                _msg.Text = "上传失败：" + ex.Message;
            }
        }
    }
}
