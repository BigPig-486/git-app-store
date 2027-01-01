using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;

namespace GitAppStore.Views;

public partial class HomeView : UserControl
{
    private string _tab = "featured";

    public HomeView()
    {
        InitializeComponent();
        Loaded += async (_, _) => await LoadAsync();
    }

    private async System.Threading.Tasks.Task LoadAsync()
    {
        try
        {
            var featured = await Api.List("featured", size: 12);
            FeatureList.ItemsSource = featured.Items;

            var list = await Api.List(_tab, size: 40);
            AppList.ItemsSource = list.Items;

            var meta = await Api.Meta();
            StatApps.Text = (meta.Apps > 0 ? meta.Apps : list.Total).ToString();
            StatUsers.Text = meta.Users.ToString();
            StatUsersBox.Visibility = meta.Users > 0 ? Visibility.Visible : Visibility.Collapsed;
            StatReviews.Text = meta.Reviews.ToString();
            StatReviewsBox.Visibility = meta.Reviews > 0 ? Visibility.Visible : Visibility.Collapsed;
        }
        catch (Exception ex)
        {
            AppList.ItemsSource = null;
            MessageBox.Show("加载失败：" + ex.Message, "Git App-Store", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void Tab_Checked(object sender, RoutedEventArgs e)
    {
        if (sender is RadioButton rb && rb.Tag is string t && t != _tab)
        {
            _tab = t;
            try { AppList.ItemsSource = (await Api.List(_tab, size: 40)).Items; } catch { }
        }
    }

    private void Row_Click(object sender, MouseButtonEventArgs e)
    {
        if (sender is FrameworkElement fe && fe.Tag is string id && !string.IsNullOrWhiteSpace(id))
            MainWindow.Instance?.OpenDetail(id);
    }

    private void GoSearch_Click(object sender, RoutedEventArgs e) => MainWindow.Instance?.Navigate("search");

    private void DlSplit_Click(object sender, RoutedEventArgs e)
    {
        var menu = new ContextMenu();
        var win = new MenuItem { Header = "下载 Windows 版（.exe 安装包）" };
        win.Click += (_, _) => Downloader.Open(Api.Base + "/downloads/GitAppStore-1.2.0-Setup.exe");
        var apk = new MenuItem { Header = "下载 Android 版（.apk）" };
        apk.Click += (_, _) => Downloader.Open(Api.Base + "/downloads/GitAppStore-1.2.0.apk");
        menu.Items.Add(win);
        menu.Items.Add(apk);
        menu.PlacementTarget = (UIElement)sender;
        menu.IsOpen = true;
    }
}
