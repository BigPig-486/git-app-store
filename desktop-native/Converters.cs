using System;
using System.Globalization;
using System.Windows;
using System.Windows.Data;

namespace GitAppStore;

public class BoolToVis : IValueConverter
{
    public object Convert(object value, Type targetType, object parameter, CultureInfo culture) =>
        value is true ? Visibility.Visible : Visibility.Collapsed;

    public object ConvertBack(object value, Type targetType, object parameter, CultureInfo culture) =>
        value is Visibility.Visible;
}

public class NullToVis : IValueConverter
{
    public object Convert(object value, Type targetType, object parameter, CultureInfo culture) =>
        string.IsNullOrWhiteSpace(value as string) ? Visibility.Collapsed : Visibility.Visible;

    public object ConvertBack(object value, Type targetType, object parameter, CultureInfo culture) => false;
}

public class RatingText : IValueConverter
{
    public object Convert(object value, Type targetType, object parameter, CultureInfo culture)
    {
        if (value is Rating r && r.Count > 0) return $"{r.Avg:F1} · {r.Count} 条";
        return "暂无评分";
    }
    public object ConvertBack(object value, Type targetType, object parameter, CultureInfo culture) => 0;
}

public class StarsText : IValueConverter
{
    public object Convert(object value, Type targetType, object parameter, CultureInfo culture)
    {
        double avg = value is Rating r ? r.Avg : 0;
        var full = (int)Math.Round(avg);
        var s = "";
        for (var i = 0; i < 5; i++) s += i < full ? "★" : "☆";
        return s;
    }
    public object ConvertBack(object value, Type targetType, object parameter, CultureInfo culture) => 0;
}
