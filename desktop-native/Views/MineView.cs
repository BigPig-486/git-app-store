using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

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
            Width = 64, Height = 64, CornerRadius = new CornerRadius(32),
            Background = UiKit.B("Primary"),
            ClipToBounds = true,
        };
        avatar.Child = new TextBlock
        {
            Text = string.IsNullOrWhiteSpace(Api.Email) ? "?" : Api.Email[..1].ToUpper(),
            FontSize = 24, FontWeight = FontWeights.Bold,
            Foreground = UiKit.B("OnPrimary"),
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center,
        };
        row.Children.Add(avatar);

        var info = new StackPanel { Margin = new Thickness(14, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center };
        var nameText = UiKit.T(Api.LoggedIn ? Api.Email! : "未登录", 16, true, "OnPrimaryContainer");
        var bioText = UiKit.T(Api.LoggedIn ? "登录后可设置昵称、简介和头像" : "登录后可评分评论、同步收藏", 11.5, false, "OnPrimaryContainer");
        info.Children.Add(nameText);
        info.Children.Add(bioText);
        row.Children.Add(info);

        var right = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Center };
        if (Api.LoggedIn)
        {
            var edit = UiKit.Pill("编辑资料", (_, _) =>
            {
                var w = new ProfileWindow { Owner = Window.GetWindow(this) };
                if (w.ShowDialog() == true) MainWindow.Instance?.Navigate("mine");
            }, primary: false);
            right.Children.Add(edit);
            var outBtn = UiKit.Pill("退出", (_, _) =>
            {
                Api.SignOut();
                MainWindow.Instance?.Navigate("mine");
            }, primary: false);
            outBtn.Margin = new Thickness(8, 0, 0, 0);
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
        var setCard = UiKit.Card(BuildRow("设置", "字号、静默安装、账号与关于", () => MainWindow.Instance?.Navigate("set")), "SurfLow");
        page.Children.Add(setCard);

        page.Children.Add(UiKit.T($"Git App-Store {Prefs.AppVersion} · 原生 Windows（WPF .NET 8）", 11, false, "OnSurfVar"));

        Content = UiKit.Scroll(page);

        if (Api.LoggedIn) _ = LoadProfileAsync(avatar, nameText, bioText);
    }

    private async System.Threading.Tasks.Task LoadProfileAsync(Border avatar, TextBlock nameText, TextBlock bioText)
    {
        try
        {
            var me = await Api.Me();
            if (!string.IsNullOrWhiteSpace(me.Name)) nameText.Text = me.Name;
            bioText.Text = string.IsNullOrWhiteSpace(me.Bio) ? "还没有简介，点「编辑资料」写一句" : me.Bio;
            if (!string.IsNullOrWhiteSpace(me.Avatar))
            {
                var bmp = UiKit.Img(Api.Abs(me.Avatar));
                if (bmp != null)
                {
                    avatar.Background = System.Windows.Media.Brushes.Transparent;
                    avatar.Child = new Image { Source = bmp, Stretch = Stretch.UniformToFill };
                }
            }
        }
        catch { }
    }

    private UIElement BuildCheckRow()
    {
        var sp = new StackPanel();
        var texts = new StackPanel();
        texts.Children.Add(UiKit.T("检查应用更新", 15, true));
        texts.Children.Add(UiKit.T("扫描本机已装软件，和目录里的最新版本逐个比对", 11.5, false, "OnSurfVar"));
        var btn = UiKit.Pill("打开", (_, _) => MainWindow.Instance?.Navigate("upd"), primary: false);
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

/// <summary>编辑资料：昵称、简介、头像（上传到服务器，手机端与网页端同步可见）。</summary>
public class ProfileWindow : Window
{
    private readonly TextBox _name = new();
    private readonly TextBox _bio = new() { AcceptsReturn = true, Height = 84 };
    private readonly Border _avatar = new()
    {
        Width = 72, Height = 72, CornerRadius = new CornerRadius(36),
        Background = UiKit.B("Primary"), ClipToBounds = true,
    };
    private readonly TextBlock _msg = new() { FontSize = 11.5, TextWrapping = TextWrapping.Wrap };
    private string _avatarUrl = "";

    public ProfileWindow()
    {
        Title = "编辑资料";
        Width = 460; Height = 560;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;
        Background = UiKit.B("Surface");
        ResizeMode = ResizeMode.NoResize;

        var page = new StackPanel { Margin = new Thickness(22) };
        page.Children.Add(UiKit.T("编辑资料", 20, true));

        var head = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 14, 0, 8) };
        _avatar.Child = new TextBlock
        {
            Text = string.IsNullOrWhiteSpace(Api.Email) ? "?" : Api.Email[..1].ToUpper(),
            FontSize = 26, FontWeight = FontWeights.Bold, Foreground = UiKit.B("OnPrimary"),
            HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center,
        };
        head.Children.Add(_avatar);
        var pick = UiKit.Pill("上传头像", (_, _) => PickAvatar(), primary: false);
        pick.Margin = new Thickness(14, 0, 0, 0);
        head.Children.Add(pick);
        page.Children.Add(head);

        page.Children.Add(UiKit.T("昵称", 11.5, false, "OnSurfVar"));
        _name.Style = (Style)Application.Current.Resources["PillText"];
        page.Children.Add(_name);

        page.Children.Add(UiKit.T("简介", 11.5, false, "OnSurfVar"));
        _bio.Style = (Style)Application.Current.Resources["PillText"];
        _bio.TextWrapping = TextWrapping.Wrap;
        _bio.VerticalContentAlignment = VerticalAlignment.Top;
        page.Children.Add(_bio);

        page.Children.Add(_msg);

        var actions = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 14, 0, 0) };
        actions.Children.Add(UiKit.Pill("保存", async (_, _) => await SaveAsync()));
        var cancel = UiKit.Pill("取消", (_, _) => Close(), primary: false);
        cancel.Margin = new Thickness(10, 0, 0, 0);
        actions.Children.Add(cancel);
        page.Children.Add(actions);

        Content = page;
        Loaded += async (_, _) =>
        {
            try
            {
                var me = await Api.Me();
                _name.Text = string.IsNullOrWhiteSpace(me.Name) ? Api.Email ?? "" : me.Name;
                _bio.Text = me.Bio;
                _avatarUrl = me.Avatar;
                if (!string.IsNullOrWhiteSpace(me.Avatar))
                {
                    var bmp = UiKit.Img(Api.Abs(me.Avatar));
                    if (bmp != null)
                    {
                        _avatar.Background = System.Windows.Media.Brushes.Transparent;
                        _avatar.Child = new Image { Source = bmp, Stretch = Stretch.UniformToFill };
                    }
                }
            }
            catch { }
        };
    }

    private void PickAvatar()
    {
        var dlg = new Microsoft.Win32.OpenFileDialog { Filter = "图片|*.png;*.jpg;*.jpeg;*.webp" };
        if (dlg.ShowDialog() != true) return;
        try
        {
            _msg.Text = "正在上传…";
            _msg.Foreground = UiKit.B("OnSurfVar");
            var url = Api.UploadMedia(dlg.FileName, "avatar").GetAwaiter().GetResult();
            if (string.IsNullOrWhiteSpace(url)) { _msg.Text = "上传失败：服务器没返回地址"; return; }
            _avatarUrl = url;
            var bmp = UiKit.Img(Api.Abs(url));
            if (bmp != null)
            {
                _avatar.Background = System.Windows.Media.Brushes.Transparent;
                _avatar.Child = new Image { Source = bmp, Stretch = Stretch.UniformToFill };
            }
            _msg.Text = "头像已上传，点保存生效";
            _msg.Foreground = UiKit.B("Primary");
        }
        catch (Exception ex)
        {
            _msg.Text = "上传失败：" + ex.Message;
            _msg.Foreground = UiKit.B("ErrorBrush");
        }
    }

    private async System.Threading.Tasks.Task SaveAsync()
    {
        try
        {
            await Api.UpdateProfile(_name.Text.Trim(), _bio.Text.Trim(), string.IsNullOrWhiteSpace(_avatarUrl) ? null : _avatarUrl);
            DialogResult = true;
            Close();
        }
        catch (Exception ex)
        {
            _msg.Text = "保存失败：" + ex.Message;
            _msg.Foreground = UiKit.B("ErrorBrush");
        }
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
