using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace GitAppStore.Views;

/// <summary>原生控件工厂（统一的 M3 Expressive 视觉：圆角、琥珀色、印章）。</summary>
public static class UiKit
{
    public static Brush B(string key) => (Brush)Application.Current.Resources[key];

    /// <summary>把 README 风格的 Markdown 清成纯文本，避免详情页出现 *** 与表格符号。</summary>
    public static string PlainMd(string? s)
    {
        if (string.IsNullOrWhiteSpace(s)) return "";
        var t = System.Text.RegularExpressions.Regex.Replace(s, @"!\[[^\]]*\]\([^)]*\)", "");
        t = System.Text.RegularExpressions.Regex.Replace(t, @"\[([^\]]+)\]\([^)]*\)", "$1");
        t = System.Text.RegularExpressions.Regex.Replace(t, @"(\*\*|__|`{1,3})", "");
        t = System.Text.RegularExpressions.Regex.Replace(t, @"(?m)^\s{0,3}#{1,6}\s*", "");
        t = t.Replace("|", " ");
        t = System.Text.RegularExpressions.Regex.Replace(t, @"(?m)^\s*(?:[-–—]{2,}\s*)+$", "");
        t = System.Text.RegularExpressions.Regex.Replace(t, @"(?im)^\s*(Download|Downloads|Install|Windows|macOS|Linux|Android|iOS|ARM64|APK|Beta|alpha|beta)\s*$", "");
        t = System.Text.RegularExpressions.Regex.Replace(t, @"[ \t]{2,}", " ");
        t = System.Text.RegularExpressions.Regex.Replace(t, @"\n{3,}", "\n\n");
        return t.Trim();
    }

    public static TextBlock T(string text, double size = 13, bool bold = false, string? brush = null, bool wrap = true) => new()
    {
        Text = text,
        FontSize = size,
        FontWeight = bold ? FontWeights.SemiBold : FontWeights.Normal,
        Foreground = B(brush ?? "OnSurface"),
        TextWrapping = wrap ? TextWrapping.Wrap : TextWrapping.NoWrap,
        TextTrimming = TextTrimming.CharacterEllipsis,
        VerticalAlignment = VerticalAlignment.Center,
    };

    /// <summary>按 URI 交给 WPF 自己加载（与 XAML 里 Image Source=… 完全一致，首页图标正是这么显示的）。</summary>
    public static BitmapImage? Img(string url)
    {
        var abs = Api.Abs(url);
        if (string.IsNullOrWhiteSpace(abs)) return null;
        try
        {
            var bmp = new BitmapImage();
            bmp.BeginInit();
            bmp.UriSource = new Uri(abs, UriKind.Absolute);
            bmp.EndInit();
            return bmp;
        }
        catch (Exception ex)
        {
            try
            {
                System.IO.File.AppendAllText(@"C:\Users\DVD\Doubao\chats\2026-12-31\new-chat\git-app-store\desktop-native\img-err.log",
                    $"{DateTime.Now:HH:mm:ss} {ex.GetType().Name}: {ex.Message} | {abs}\n");
            }
            catch { }
            return null;
        }
    }

    private static BitmapImage? FromBytes(byte[] bytes)
    {
        if (bytes == null || bytes.Length == 0) return null;
        try
        {
            using var ms = new System.IO.MemoryStream(bytes);
            var bmp = new BitmapImage();
            bmp.BeginInit();
            bmp.StreamSource = ms;
            bmp.CacheOption = BitmapCacheOption.OnLoad;
            bmp.EndInit();
            bmp.Freeze();
            return bmp;
        }
        catch { return null; }
    }

    /// <summary>异步把图片塞进容器（URI 加载，由 WPF 后台下载，不阻塞 UI）。</summary>
    public static void FillImage(Border host, string url, Stretch stretch = Stretch.UniformToFill, double fadeMs = 220, bool priority = false,
        double clipW = 0, double clipH = 0, double clipR = 0, double pad = 0)
    {
        if (string.IsNullOrWhiteSpace(url)) return;
        var bmp = Img(url);
        if (bmp == null) return;
        var img = new Image { Source = bmp, Stretch = stretch, Opacity = 0 };
        if (pad > 0) img.Margin = new Thickness(pad);
        if (clipW > 0 && clipH > 0)
            img.Clip = new RectangleGeometry(new Rect(0, 0, clipW, clipH), clipR, clipR);
        host.Child = img;
        img.BeginAnimation(UIElement.OpacityProperty,
            new System.Windows.Media.Animation.DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(fadeMs)));
    }

    public static Border IconBox(AppItem app, double size = 56, double radius = 16, bool priority = false)
    {
        // 统一容器：白底 + 圆角 + 等比缩放，所有应用图标视觉尺寸一致（与手机端完全相同）
        var border = new Border
        {
            Width = size, Height = size,
            CornerRadius = new CornerRadius(radius),
            Background = string.IsNullOrWhiteSpace(app.Icon) ? (Brush)B("SurfHighest") : Brushes.White,
            ClipToBounds = true,
        };
        var letter = new TextBlock
        {
            Text = app.Name.Length > 0 ? app.Name[..1] : "?",
            FontSize = size * 0.4, FontWeight = FontWeights.Bold,
            Foreground = B("Primary"),
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center,
        };
        border.Child = letter;
        if (!string.IsNullOrWhiteSpace(app.Icon))
        {
            FillImage(border, app.Icon, Stretch.Uniform, clipW: size, clipH: size, clipR: radius,
                pad: size * 0.08);
        }
        return border;
    }

    /// <summary>列表行里的下载按钮：未下载显示「下载」，下载中显示百分比，完成后显示「安装」。</summary>
    public static Button DownloadChip(AppItem app, double width = 92)
    {
        var btn = new Button
        {
            Style = (Style)Application.Current.Resources["Ghost"],
            Height = 32,
            MinWidth = width,
            Padding = new Thickness(10, 0, 10, 0),
            FontSize = 12,
            Cursor = Cursors.Hand,
            VerticalAlignment = VerticalAlignment.Center,
        };

        void Refresh(DownloadState? st)
        {
            if (st == null) { btn.Content = "下载"; btn.IsEnabled = true; return; }
            if (st.File != null) { btn.Content = "安装"; btn.IsEnabled = true; return; }
            if (st.Error != null) { btn.Content = "重试"; btn.IsEnabled = true; return; }
            btn.Content = st.Total > 0 ? $"{(int)Math.Round(st.Progress * 100)}%" : "下载中";
            btn.IsEnabled = false;
        }

        void OnChanged(string key, DownloadState st)
        {
            if (key != app.Id) return;
            btn.Dispatcher.Invoke(() => Refresh(st));
        }

        Downloader.Changed += OnChanged;
        btn.Unloaded += (_, _) => Downloader.Changed -= OnChanged;

        btn.Click += async (_, _) =>
        {
            if (Downloader.States.TryGetValue(app.Id, out var st) && st.File != null)
            {
                var tip = Installer.Install(app, st.File!);
                MainWindow.Instance?.Toast(tip);
                return;
            }
            await Downloader.StartAppAsync(app);
        };

        Refresh(Downloader.States.TryGetValue(app.Id, out var cur) ? cur : null);
        return btn;
    }

    public static Border Seal(string text = "开源", double size = 10)
    {
        return new Border
        {
            Background = new SolidColorBrush(Color.FromArgb(20, 179, 38, 30)),
            BorderBrush = new SolidColorBrush(Color.FromRgb(179, 38, 30)),
            BorderThickness = new Thickness(1.4),
            CornerRadius = new CornerRadius(5),
            Padding = new Thickness(6, 1, 6, 1),
            Margin = new Thickness(7, 0, 0, 0),
            Child = new TextBlock
            {
                Text = text, FontSize = size, FontWeight = FontWeights.Black,
                Foreground = new SolidColorBrush(Color.FromRgb(179, 38, 30)),
            },
        };
    }

    public static Button Pill(string text, RoutedEventHandler onClick, bool primary = true, double? width = null)
    {
        var b = new Button
        {
            Content = text,
            Style = (Style)Application.Current.Resources[primary ? "Pill" : "Ghost"],
        };
        if (width.HasValue) b.Width = width.Value;
        b.Click += onClick;
        return b;
    }

    public static Border Card(UIElement child, string brush = "SurfLow", double radius = 20, Thickness? margin = null)
    {
        return new Border
        {
            Background = B(brush),
            CornerRadius = new CornerRadius(radius),
            Padding = new Thickness(14),
            Margin = margin ?? new Thickness(0, 5, 0, 5),
            Child = child,
        };
    }

    /// <summary>应用列表行（原生控件，点击进详情）。</summary>
    public static Border Row(AppItem app, Action<AppItem> onClick)
    {
        var grid = new Grid();
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(104) });

        var icon = IconBox(app);
        grid.Children.Add(icon);

        var mid = new StackPanel { Margin = new Thickness(13, 0, 8, 0), VerticalAlignment = VerticalAlignment.Center };
        var titleRow = new StackPanel { Orientation = Orientation.Horizontal };
        titleRow.Children.Add(T(app.Name, 15, true, wrap: false));
        if (app.OpenSource) titleRow.Children.Add(Seal());
        mid.Children.Add(titleRow);
        mid.Children.Add(T(app.Developer, 11.5, false, "OnSurfVar"));
        var desc = T(app.Description, 12, false, "OnSurfVar");
        desc.MaxHeight = 34;
        desc.Margin = new Thickness(0, 3, 0, 0);
        mid.Children.Add(desc);
        var metaRow = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 4, 0, 0) };
        metaRow.Children.Add(T(app.TypeLabel, 10.5, false, "Primary"));
        var stars = T(StarText(app.Rating.Avg), 11.5, false, "#E7A400");
        stars.Margin = new Thickness(8, 0, 0, 0);
        metaRow.Children.Add(stars);
        metaRow.Children.Add(T(app.Rating.Count > 0 ? $"{app.Rating.Avg:F1} · {app.Rating.Count} 条" : "暂无评分", 11, false, "OnSurfVar"));
        mid.Children.Add(metaRow);
        Grid.SetColumn(mid, 1);
        grid.Children.Add(mid);

        var right = new StackPanel { VerticalAlignment = VerticalAlignment.Center, Width = 100 };
        var ver = T(app.Version, 10.5, false, "OnSurfVar", wrap: false);
        ver.TextAlignment = TextAlignment.Center;
        ver.HorizontalAlignment = HorizontalAlignment.Center;
        right.Children.Add(ver);
        var chip = DownloadChip(app, 92);
        chip.HorizontalAlignment = HorizontalAlignment.Center;
        chip.Margin = new Thickness(0, 6, 0, 0);
        right.Children.Add(chip);
        Grid.SetColumn(right, 2);
        grid.Children.Add(right);

        var card = Card(grid);
        card.Cursor = Cursors.Hand;
        card.MouseLeftButtonUp += (_, _) => onClick(app);
        return card;
    }

    public static Border FeatureCard(AppItem app, Action<AppItem> onClick)
    {
        var sp = new StackPanel();
        var head = new StackPanel { Orientation = Orientation.Horizontal };
        head.Children.Add(IconBox(app, 44, 14));
        var txt = new StackPanel { Margin = new Thickness(10, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center };
        txt.Children.Add(T(app.Name, 14.5, true, wrap: false));
        txt.Children.Add(T(app.Developer, 11, false, "OnSurfVar"));
        head.Children.Add(txt);
        sp.Children.Add(head);
        var d = T(app.Description, 12, false, "OnSurfVar");
        d.MaxHeight = 36;
        d.Margin = new Thickness(0, 10, 0, 0);
        sp.Children.Add(d);

        var card = Card(sp, "PrimaryContainer", 24, new Thickness(0, 0, 10, 0));
        card.Width = 248;
        card.Cursor = Cursors.Hand;
        card.MouseLeftButtonUp += (_, _) => onClick(app);
        return card;
    }

    public static string StarText(double avg)
    {
        var full = (int)Math.Round(avg);
        var s = "";
        for (var i = 0; i < 5; i++) s += i < full ? "★" : "☆";
        return s;
    }

    public static StackPanel Page()
    {
        return new StackPanel { Margin = new Thickness(26, 16, 26, 20) };
    }

    public static ScrollViewer Scroll(UIElement content)
    {
        return new ScrollViewer
        {
            Content = content,
            VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
            HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled,
            Background = B("Surface"),
        };
    }
}
