using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace GitAppStore.Views;

/// <summary>收藏（收藏 ID 保存在本地）。</summary>
public class LibraryView : UserControl
{
    public static string FavFile => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "GitAppStore", "favs.txt");

    public static HashSet<string> LoadFavs()
    {
        try
        {
            if (!File.Exists(FavFile)) return new HashSet<string>();
            return File.ReadAllLines(FavFile).Where(x => x.Trim().Length > 0).ToHashSet();
        }
        catch { return new HashSet<string>(); }
    }

    public static void SaveFavs(HashSet<string> favs)
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(FavFile)!);
            File.WriteAllLines(FavFile, favs);
        }
        catch { }
    }

    public static bool Toggle(string id)
    {
        var favs = LoadFavs();
        var added = favs.Add(id);
        if (!added) favs.Remove(id);
        SaveFavs(favs);
        return added;
    }

    public LibraryView()
    {
        Background = UiKit.B("Surface");
        var page = UiKit.Page();
        page.Children.Add(UiKit.T("我的收藏", 22, true));
        Content = UiKit.Scroll(page);
        Loaded += async (_, _) => await Render(page);
    }

    private async System.Threading.Tasks.Task Render(StackPanel page)
    {
        var favs = LoadFavs();
        for (var i = page.Children.Count - 1; i >= 1; i--) page.Children.RemoveAt(i);
        if (favs.Count == 0)
        {
            page.Children.Add(UiKit.T("还没有收藏，去应用详情页点「收藏」", 13, false, "OnSurfVar"));
            return;
        }
        foreach (var id in favs)
        {
            try
            {
                var app = await Api.Detail(id);
                page.Children.Add(UiKit.Row(app, a => MainWindow.Instance?.OpenDetail(a.Id)));
            }
            catch { }
        }
    }
}
