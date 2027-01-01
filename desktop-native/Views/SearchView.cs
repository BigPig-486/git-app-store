using System;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;

namespace GitAppStore.Views;

public class SearchView : UserControl
{
    private readonly StackPanel _list = new();
    private readonly TextBox _box;
    private readonly DispatcherTimer _timer = new() { Interval = TimeSpan.FromMilliseconds(350) };

    public SearchView()
    {
        Background = UiKit.B("Surface");
        var page = UiKit.Page();
        var title = UiKit.T("搜索", 22, true);
        page.Children.Add(title);

        _box = new TextBox { Style = (Style)Application.Current.Resources["PillText"], Margin = new Thickness(0, 12, 0, 12) };
        _box.TextChanged += (_, _) => { _timer.Stop(); _timer.Start(); };
        page.Children.Add(_box);

        _list.Children.Add(UiKit.T("输入关键词开始搜索", 13, false, "OnSurfVar"));
        page.Children.Add(_list);

        Content = UiKit.Scroll(page);
        _timer.Tick += async (_, _) =>
        {
            _timer.Stop();
            await RunAsync(_box.Text.Trim());
        };
        Loaded += async (_, _) => await RunAsync("");
    }

    private async System.Threading.Tasks.Task RunAsync(string q)
    {
        _list.Children.Clear();
        if (string.IsNullOrWhiteSpace(q))
        {
            _list.Children.Add(UiKit.T("输入关键词开始搜索", 13, false, "OnSurfVar"));
            return;
        }
        List<AppItem> items;
        try { items = (await Api.List("popular", q: q, size: 30)).Items; }
        catch (Exception ex)
        {
            _list.Children.Add(UiKit.T("搜索失败：" + ex.Message, 13, false, "OnSurfVar"));
            return;
        }
        if (items.Count == 0) { _list.Children.Add(UiKit.T("没有找到相关应用", 13, false, "OnSurfVar")); return; }
        foreach (var app in items) _list.Children.Add(UiKit.Row(app, a => MainWindow.Instance?.OpenDetail(a.Id)));
    }
}
