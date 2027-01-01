using System;
using System.Windows;
using System.Windows.Media;

namespace GitAppStore;

/// <summary>
/// M3 Expressive loadingIndicator（设计规格：size 48 / variant filled / shape full / motion expressive）。
/// 48 容器内图形直径 34，实心、无轨道、无缺口；超椭圆在 n=2（圆）与 n=5（圆角方）之间 morph，
/// 一个周期 2.2 秒，形状同步旋转一圈。
/// </summary>
public sealed class M3LoadingIndicator : FrameworkElement
{
    public const double SpecSize = 48;
    private const double Diameter = 34;
    private const double Cycle = 2.2;

    private readonly System.Diagnostics.Stopwatch _clock = System.Diagnostics.Stopwatch.StartNew();
    private bool _hooked;

    public M3LoadingIndicator()
    {
        Width = SpecSize;
        Height = SpecSize;
        IsHitTestVisible = false;
        Loaded += (_, _) => Hook(true);
        Unloaded += (_, _) => Hook(false);
    }

    private void Hook(bool on)
    {
        if (on == _hooked) return;
        if (on) CompositionTarget.Rendering += OnTick; else CompositionTarget.Rendering -= OnTick;
        _hooked = on;
    }

    private void OnTick(object? sender, EventArgs e) => InvalidateVisual();

    protected override void OnRender(DrawingContext dc)
    {
        double t = _clock.Elapsed.TotalSeconds;
        double cyc = (t % Cycle) / Cycle;
        double n = 2 + 3 * (0.5 - 0.5 * Math.Cos(cyc * Math.PI * 2));   /* 2 → 5 → 2 */
        double rot = cyc * Math.PI * 2;
        double c = SpecSize / 2, r = Diameter / 2;

        var geo = new StreamGeometry();
        using (var g = geo.Open())
        {
            const int steps = 180;
            for (int i = 0; i <= steps; i++)
            {
                double th = rot + i / (double)steps * Math.PI * 2;
                double cs = Math.Cos(th), sn = Math.Sin(th);
                double k = 1 / Math.Pow(Math.Pow(Math.Abs(cs), n) + Math.Pow(Math.Abs(sn), n), 1 / n);
                var p = new Point(c + cs * r * k, c + sn * r * k);
                if (i == 0) g.BeginFigure(p, true, true);
                else g.LineTo(p, true, false);
            }
        }
        geo.Freeze();
        dc.DrawGeometry(Res("Primary"), null, geo);
    }

    internal static Brush Res(string key, double alpha = 1)
        => Application.Current?.TryFindResource(key) as Brush
           ?? new SolidColorBrush(Color.FromArgb((byte)(alpha * 255), 0x7A, 0x59, 0x00));
}

/// <summary>
/// M3 Expressive circularProgress（设计规格：size 48 / trackThickness 6 / variant filled / 可 wavy）。
/// 轨道半径 (48-6)/2 = 21，圆心 24；波浪沿弧线正弦扰动，波长 46°、振幅 1.1px（≈厚度 1/5）。
/// <see cref="Value"/> 取 0..1；<see cref="IsIndeterminate"/> 为真时弧长在 26°→286° 之间呼吸并整圈旋转。
/// </summary>
public sealed class M3CircularProgress : FrameworkElement
{
    public const double SpecSize = 48;
    private const double Track = 6;
    private const double WaveAmp = 1.1;
    private const double WaveDeg = 46;

    public static readonly DependencyProperty ValueProperty =
        DependencyProperty.Register(nameof(Value), typeof(double), typeof(M3CircularProgress),
            new FrameworkPropertyMetadata(0d, FrameworkPropertyMetadataOptions.AffectsRender));

    public static readonly DependencyProperty IsIndeterminateProperty =
        DependencyProperty.Register(nameof(IsIndeterminate), typeof(bool), typeof(M3CircularProgress),
            new FrameworkPropertyMetadata(false, FrameworkPropertyMetadataOptions.AffectsRender));

    public static readonly DependencyProperty WavyProperty =
        DependencyProperty.Register(nameof(Wavy), typeof(bool), typeof(M3CircularProgress),
            new FrameworkPropertyMetadata(true, FrameworkPropertyMetadataOptions.AffectsRender));

    public double Value { get => (double)GetValue(ValueProperty); set => SetValue(ValueProperty, value); }
    public bool IsIndeterminate { get => (bool)GetValue(IsIndeterminateProperty); set => SetValue(IsIndeterminateProperty, value); }
    public bool Wavy { get => (bool)GetValue(WavyProperty); set => SetValue(WavyProperty, value); }

    private readonly System.Diagnostics.Stopwatch _clock = System.Diagnostics.Stopwatch.StartNew();
    private bool _hooked;

    public M3CircularProgress()
    {
        Width = SpecSize;
        Height = SpecSize;
        IsHitTestVisible = false;
        Loaded += (_, _) => Hook(true);
        Unloaded += (_, _) => Hook(false);
    }

    private void Hook(bool on)
    {
        if (on == _hooked) return;
        if (on) CompositionTarget.Rendering += OnTick; else CompositionTarget.Rendering -= OnTick;
        _hooked = on;
    }

    private void OnTick(object? sender, EventArgs e) => InvalidateVisual();

    protected override void OnRender(DrawingContext dc)
    {
        double t = _clock.Elapsed.TotalSeconds;
        double c = SpecSize / 2, r = (SpecSize - Track) / 2;
        var brush = M3LoadingIndicator.Res("Primary");

        /* 轨道：厚 6，透明度 18% */
        dc.PushOpacity(0.18);
        dc.DrawEllipse(null, new Pen(brush, Track), new Point(c, c), r, r);
        dc.Pop();

        double startDeg, sweepDeg, phase;
        if (IsIndeterminate)
        {
            double grow = 0.5 - 0.5 * Math.Cos(t * Math.PI * 2 / 1.6);
            sweepDeg = 26 + grow * 260;
            startDeg = -90 + (t * 360 / 1.4) % 360;
            phase = -t * Math.PI * 2 * 0.9;
        }
        else
        {
            sweepDeg = Math.Max(0.5, Math.Min(1, Value) * 360);
            startDeg = -90;
            phase = -t * Math.PI * 2 / 1.1;   /* 波浪相位 1.1 秒一流 */
        }

        double amp = Wavy ? WaveAmp * Math.Min(1, sweepDeg / 14) : 0;
        double waves = Math.Max(1, sweepDeg / WaveDeg);
        int steps = Math.Max(20, (int)Math.Round(sweepDeg));

        var geo = new StreamGeometry();
        using (var g = geo.Open())
        {
            for (int i = 0; i <= steps; i++)
            {
                double p = i / (double)steps;
                double a = (startDeg + sweepDeg * p) * Math.PI / 180;
                double rr = r + Math.Sin(p * Math.PI * 2 * waves + phase) * amp;
                var pt = new Point(c + Math.Cos(a) * rr, c + Math.Sin(a) * rr);
                if (i == 0) g.BeginFigure(pt, false, false);
                else g.LineTo(pt, true, false);
            }
        }
        geo.Freeze();
        var pen = new Pen(brush, Track) { StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round };
        dc.DrawGeometry(null, pen, geo);
    }
}
