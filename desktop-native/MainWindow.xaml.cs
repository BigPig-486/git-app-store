using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Threading;
using GitAppStore.Views;

namespace GitAppStore;

public partial class MainWindow : Window
{
    private string _current = "home";

    public static MainWindow? Instance { get; private set; }

    public MainWindow()
    {
        InitializeComponent();
        Instance = this;
        Prefs.Load();
        Api.LoadSession();
        Loaded += (_, _) => Navigate("home");
    }

    private void TitleBar_MouseDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ClickCount == 2) { ToggleMax(); return; }
        if (e.ButtonState == MouseButtonState.Pressed) DragMove();
    }

    private void Min_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;

    private void Max_Click(object sender, RoutedEventArgs e) => ToggleMax();

    private void Close_Click(object sender, RoutedEventArgs e) => Close();

    private void ToggleMax() =>
        WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;

    private void Nav_Click(object sender, RoutedEventArgs e)
    {
        if (sender is Button b)
        {
            var label = b.Tag as string;
            Navigate(label switch
            {
                "首页" => "home",
                "搜索" => "search",
                "收藏" => "lib",
                "更新" => "upd",
                "我的" => "mine",
                _ => "set",
            });
        }
    }

    public void Navigate(string key)
    {
        _current = key;
        Show(key switch
        {
            "home" => new HomeView(),
            "search" => new SearchView(),
            "lib" => new LibraryView(),
            "upd" => new UpdatesView(),
            "mine" => new MineView(),
            _ => new SettingsView(),
        }, forward: true);
    }

    /// <summary>重新构建当前页面（改字号 / 换头像后刷新用）。</summary>
    public void ReloadCurrent() => Navigate(_current);

    public void OpenDetail(string id) => Show(new DetailView(id), forward: true);

    public void OpenBrowser(string url, string title) => Show(new BrowserView(url, title), forward: true);

    public void Back()
    {
        if (Host.Content is DetailView or BrowserView) Navigate(_current);
    }

    /// <summary>页面切换动画：新页面淡入 + 横向推入 + 轻微缩放（前进右侧进入、返回左侧进入）。</summary>
    private void Show(object view, bool forward)
    {
        Host.Content = view;
        if (view is not FrameworkElement el) return;

        // 字号档位：整页等比缩放（小 / 标准 / 大 / 特大），保证文字和控件一起放大不挤压
        var fs = Prefs.FontScale;
        if (Math.Abs(fs - 1.0) > 0.001)
            el.LayoutTransform = new ScaleTransform(fs, fs);

        var dir = forward ? 26.0 : -26.0;
        var tg = new TransformGroup();
        var scale = new ScaleTransform(0.982, 0.982);
        var move = new TranslateTransform(dir, 0);
        tg.Children.Add(scale);
        tg.Children.Add(move);
        el.RenderTransformOrigin = new Point(0.5, 0.5);
        el.RenderTransform = tg;
        el.Opacity = 0;

        var ease = new CubicEase { EasingMode = EasingMode.EaseOut };
        var dur = TimeSpan.FromMilliseconds(300);

        el.BeginAnimation(OpacityProperty, new DoubleAnimation(0, 1, dur) { EasingFunction = ease });
        move.BeginAnimation(TranslateTransform.XProperty, new DoubleAnimation(dir, 0, dur) { EasingFunction = ease });
        scale.BeginAnimation(ScaleTransform.ScaleXProperty, new DoubleAnimation(0.982, 1, dur) { EasingFunction = ease });
        scale.BeginAnimation(ScaleTransform.ScaleYProperty, new DoubleAnimation(0.982, 1, dur) { EasingFunction = ease });
    }

    /// <summary>底部浮出的轻提示（Material 3 snackbar 风格）。</summary>
    public void Toast(string text)
    {
        if (Content is not Grid root) return;
        var box = new Border
        {
            Background = (Brush)Application.Current.Resources["OnSurface"],
            CornerRadius = new CornerRadius(12),
            Padding = new Thickness(16, 10, 16, 10),
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Bottom,
            Margin = new Thickness(0, 0, 0, 26),
            Child = new TextBlock
            {
                Text = text, FontSize = 12.5,
                Foreground = (Brush)Application.Current.Resources["Surface"],
            },
        };
        Panel.SetZIndex(box, 99);
        root.Children.Add(box);

        var tg = new TransformGroup();
        var move = new TranslateTransform(0, 14);
        tg.Children.Add(move);
        box.RenderTransform = tg;
        box.Opacity = 0;
        var ease = new CubicEase { EasingMode = EasingMode.EaseOut };
        box.BeginAnimation(OpacityProperty, new DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(180)));
        move.BeginAnimation(TranslateTransform.YProperty, new DoubleAnimation(14, 0, TimeSpan.FromMilliseconds(220)) { EasingFunction = ease });

        var t = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(1700) };
        t.Tick += (_, _) =>
        {
            t.Stop();
            box.BeginAnimation(OpacityProperty, new DoubleAnimation(1, 0, TimeSpan.FromMilliseconds(220)));
            var rm = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(240) };
            rm.Tick += (_, _) => { rm.Stop(); root.Children.Remove(box); };
            rm.Start();
        };
        t.Start();
    }
}
