using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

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
        SetLoading(true);
        LoadingTip.Text = "正在加载…";
        try
        {
            var featured = await Api.List("featured", size: 12);
            FeatureList.Children.Clear();
            foreach (var app in featured.Items)
                FeatureList.Children.Add(UiKit.FeatureCard(app, a => MainWindow.Instance?.OpenDetail(a.Id)));

            var list = await Api.List(_tab, size: 40);
            RenderList(list.Items);

            var meta = await Api.Meta();
            StatApps.Text = (meta.Apps > 0 ? meta.Apps : list.Total).ToString();
            StatUsers.Text = meta.Users.ToString();
            StatUsersBox.Visibility = meta.Users > 0 ? Visibility.Visible : Visibility.Collapsed;
            StatReviews.Text = meta.Reviews.ToString();
            StatReviewsBox.Visibility = meta.Reviews > 0 ? Visibility.Visible : Visibility.Collapsed;
            LoadingTip.Text = list.Items.Count == 0 ? "这个分类暂时没有应用" : "";
            SetLoading(false);
        }
        catch (Exception ex)
        {
            AppList.Children.Clear();
            SetLoading(false);
            LoadingTip.Text = "加载失败：" + ex.Message;
        }
    }

    private void SetLoading(bool on)
        => HomeLoad.Visibility = on ? Visibility.Visible : Visibility.Collapsed;

    private void RenderList(System.Collections.Generic.List<AppItem> items)
    {
        AppList.Children.Clear();
        foreach (var app in items)
            AppList.Children.Add(UiKit.Row(app, a => MainWindow.Instance?.OpenDetail(a.Id)));
    }

    private async void Tab_Checked(object sender, RoutedEventArgs e)
    {
        if (sender is RadioButton rb && rb.Tag is string t && t != _tab)
        {
            _tab = t;
            SetLoading(true);
            LoadingTip.Text = "正在加载…";
            try
            {
                var list = await Api.List(_tab, size: 40);
                RenderList(list.Items);
                LoadingTip.Text = list.Items.Count == 0 ? "这个分类暂时没有应用" : "";
                SetLoading(false);
            }
            catch (Exception ex) { SetLoading(false); LoadingTip.Text = "加载失败：" + ex.Message; }
        }
    }

    private void GoSearch_Click(object sender, RoutedEventArgs e) => MainWindow.Instance?.Navigate("search");
}
