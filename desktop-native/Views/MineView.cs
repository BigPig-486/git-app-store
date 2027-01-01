using System;
using System.Windows;
using System.Windows.Controls;

namespace GitAppStore.Views;

public class MineView : UserControl
{
    public MineView()
    {
        Background = UiKit.B("Surface");
        var page = UiKit.Page();
        page.Children.Add(UiKit.T("我的", 22, true));

        var card = new Border
        {
            Background = UiKit.B("PrimaryContainer"),
            CornerRadius = new CornerRadius(24),
            Padding = new Thickness(18),
            Margin = new Thickness(0, 14, 0, 12),
        };
        var row = new StackPanel { Orientation = Orientation.Horizontal };
        var avatar = new Border
        {
            Width = 56, Height = 56, CornerRadius = new CornerRadius(28),
            Background = UiKit.B("Primary"),
            Child = new TextBlock
            {
                Text = string.IsNullOrWhiteSpace(Api.Email) ? "?" : Api.Email[..1].ToUpper(),
                FontSize = 22, FontWeight = FontWeights.Bold,
                Foreground = UiKit.B("OnPrimary"),
                HorizontalAlignment = HorizontalAlignment.Center,
                VerticalAlignment = VerticalAlignment.Center,
            },
        };
        row.Children.Add(avatar);

        var info = new StackPanel { Margin = new Thickness(14, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center };
        info.Children.Add(UiKit.T(Api.LoggedIn ? Api.Email! : "未登录", 15, true, "OnPrimaryContainer"));
        info.Children.Add(UiKit.T(Api.LoggedIn ? "已登录 · 可发表评分评论" : "登录后可评分评论、同步收藏", 11.5, false, "OnPrimaryContainer"));
        row.Children.Add(info);

        var right = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Center };
        if (Api.LoggedIn)
        {
            var outBtn = UiKit.Pill("退出", (_, _) =>
            {
                Api.SignOut();
                MainWindow.Instance?.Navigate("mine");
            }, primary: false);
            right.Children.Add(outBtn);
        }
        else
        {
            var login = UiKit.Pill("登录", (_, _) =>
            {
                var w = new AuthWindow { Owner = Window.GetWindow(this) };
                w.ShowDialog();
                MainWindow.Instance?.Navigate("mine");
            });
            right.Children.Add(login);
        }
        row.Children.Add(right);
        card.Child = row;
        page.Children.Add(card);

        var checkCard = UiKit.Card(BuildCheckRow(), "SurfLow");
        page.Children.Add(checkCard);
        var setCard = UiKit.Card(BuildRow("设置", "主题、账号与关于", () => MainWindow.Instance?.Navigate("set")), "SurfLow");
        page.Children.Add(setCard);

        page.Children.Add(UiKit.T("Git App-Store 1.2.0 · 原生 Windows（WPF .NET 8）", 11, false, "OnSurfVar"));

        Content = UiKit.Scroll(page);
    }

    private UIElement BuildCheckRow()
    {
        var sp = new StackPanel();
        var row = new StackPanel { Orientation = Orientation.Horizontal };
        var texts = new StackPanel();
        texts.Children.Add(UiKit.T("检查应用更新", 15, true));
        texts.Children.Add(UiKit.T("比对已装版本与最新 Release", 11.5, false, "OnSurfVar"));
        row.Children.Add(texts);
        Button btn = null!;
        btn = UiKit.Pill("检查", async (_, _) =>
        {
            btn.IsEnabled = false;
            try
            {
                var body = new { items = new[] { new { id = "custom:git-app-store-windows", version = "1.2.0", platform = "windows" } } };
                using var doc = await Api.PostJson("/api/updates", body);
                var has = doc.RootElement.TryGetProperty("items", out var arr) && arr.GetArrayLength() > 0;
                if (sp.Children.Count > 1) sp.Children.RemoveAt(1);
                sp.Children.Add(UiKit.T(has ? "发现新版本，可在详情页下载" : "已是最新版本", 11.5, false, "Primary"));
            }
            catch (Exception ex)
            {
                if (sp.Children.Count > 1) sp.Children.RemoveAt(1);
                sp.Children.Add(UiKit.T("检查失败：" + ex.Message, 11.5, false, "OnSurfVar"));
            }
            btn.IsEnabled = true;
        }, primary: false);
        row.Children.Add(btn);
        var wrap = new Grid();
        wrap.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        wrap.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        wrap.Children.Add(texts);
        Grid.SetColumn(btn, 1);
        wrap.Children.Add(btn);
        sp.Children.Add(wrap);
        return sp;
    }

    private UIElement BuildRow(string title, string sub, Action onClick)
    {
        var wrap = new Grid();
        wrap.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        wrap.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        var texts = new StackPanel();
        texts.Children.Add(UiKit.T(title, 15, true));
        texts.Children.Add(UiKit.T(sub, 11.5, false, "OnSurfVar"));
        wrap.Children.Add(texts);
        var arrow = UiKit.T("›", 20, false, "OnSurfVar", wrap: false);
        Grid.SetColumn(arrow, 1);
        wrap.Children.Add(arrow);
        var card = new Border { Child = wrap, Cursor = System.Windows.Input.Cursors.Hand, Background = System.Windows.Media.Brushes.Transparent };
        card.MouseLeftButtonUp += (_, _) => onClick();
        return card;
    }
}

/// <summary>邮箱验证码登录 / 注册（原生窗口，无 WebView）。</summary>
public class AuthWindow : Window
{
    private readonly TextBox _email = new();
    private readonly TextBox _code = new();
    private readonly PasswordBox _pwd = new();
    private readonly TextBlock _msg = new();
    private bool _register;

    public AuthWindow()
    {
        Title = "登录 Git App-Store";
        Width = 420; Height = 520;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;
        Background = UiKit.B("Surface");
        ResizeMode = ResizeMode.NoResize;
        WindowStyle = WindowStyle.SingleBorderWindow;

        var page = new StackPanel { Margin = new Thickness(24) };
        page.Children.Add(UiKit.T("邮箱登录", 22, true));
        page.Children.Add(UiKit.T("验证码邮件标题为 Your verification code", 11.5, false, "OnSurfVar"));

        _email.Style = (Style)Application.Current.Resources["PillText"];
        _email.Margin = new Thickness(0, 16, 0, 10);
        page.Children.Add(Label("邮箱"));
        page.Children.Add(_email);

        _code.Style = (Style)Application.Current.Resources["PillText"];
        _code.Margin = new Thickness(0, 8, 0, 0);
        var codeRow = new Grid { Margin = new Thickness(0, 8, 0, 0) };
        codeRow.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        codeRow.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        codeRow.Children.Add(_code);
        Button send = null!;
        send = UiKit.Pill("发送验证码", async (_, _) =>
        {
            send.IsEnabled = false;
            try
            {
                await Api.SendCode(_email.Text.Trim(), _register ? "register" : "reset");
                _msg.Text = "验证码已发送，请查收邮件";
                _msg.Foreground = UiKit.B("Primary");
            }
            catch (Exception ex) { _msg.Text = "发送失败：" + ex.Message; _msg.Foreground = UiKit.B("ErrorBrush"); }
            send.IsEnabled = true;
        }, primary: false);
        Grid.SetColumn(send, 1);
        send.Margin = new Thickness(8, 0, 0, 0);
        codeRow.Children.Add(send);
        page.Children.Add(Label("验证码（注册时需要）"));
        page.Children.Add(codeRow);

        _pwd.Style = null;
        _pwd.PasswordChar = '●';
        _pwd.Height = 42;
        _pwd.Margin = new Thickness(0, 8, 0, 0);
        _pwd.Padding = new Thickness(12, 8, 12, 8);
        _pwd.Background = UiKit.B("SurfHigh");
        _pwd.BorderThickness = new Thickness(0);
        page.Children.Add(Label("密码"));
        page.Children.Add(_pwd);

        _msg.Margin = new Thickness(0, 10, 0, 0);
        _msg.TextWrapping = TextWrapping.Wrap;
        _msg.FontSize = 11.5;
        page.Children.Add(_msg);

        var actions = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 16, 0, 0) };
        actions.Children.Add(UiKit.Pill("登录", async (_, _) => await SubmitAsync()));
        Button toggle = null!;
        toggle = UiKit.Pill("没有账号？注册", (_, _) =>
        {
            _register = !_register;
            toggle.Content = _register ? "已有账号？登录" : "没有账号？注册";
        }, primary: false);
        toggle.Margin = new Thickness(10, 0, 0, 0);
        actions.Children.Add(toggle);
        page.Children.Add(actions);

        Content = page;
    }

    private static TextBlock Label(string text) =>
        UiKit.T(text, 11.5, false, "OnSurfVar");

    private async System.Threading.Tasks.Task SubmitAsync()
    {
        try
        {
            using var doc = _register
                ? await Api.Register(_email.Text.Trim(), _code.Text.Trim(), _pwd.Password)
                : await Api.Login(_email.Text.Trim(), _pwd.Password);
            var token = doc.RootElement.TryGetProperty("token", out var t) ? t.GetString() : null;
            if (string.IsNullOrWhiteSpace(token)) { _msg.Text = "登录失败：未返回 token"; return; }
            Api.SaveSession(token, _email.Text.Trim());
            DialogResult = true;
            Close();
        }
        catch (Exception ex)
        {
            _msg.Text = ex.Message;
            _msg.Foreground = UiKit.B("ErrorBrush");
        }
    }
}
