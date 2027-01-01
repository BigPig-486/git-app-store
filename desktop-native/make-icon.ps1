# 生成与 Android 端完全一致的「G」标，并输出多尺寸 icon.ico（供 exe 与安装包使用）
Add-Type -AssemblyName System.Drawing

$outDir = $PSScriptRoot
$sizes = @(256, 128, 64, 48, 32, 24, 16)

function New-Mark([int]$size) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.Clear([System.Drawing.Color]::Transparent)

    $r = [double]$size * 0.235
    $d2 = $r * 2
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddArc(0.0, 0.0, [single]$d2, [single]$d2, 180.0, 90.0)
    $path.AddArc([single]($size - $d2), 0.0, [single]$d2, [single]$d2, 270.0, 90.0)
    $path.AddArc([single]($size - $d2), [single]($size - $d2), [single]$d2, [single]$d2, 0.0, 90.0)
    $path.AddArc(0.0, [single]($size - $d2), [single]$d2, [single]$d2, 90.0, 90.0)
    $path.CloseFigure()

    $p1 = New-Object System.Drawing.Point(0, 0)
    $p2 = New-Object System.Drawing.Point($size, $size)
    $c1 = [System.Drawing.Color]::FromArgb(255, 255, 217, 142)
    $c2 = [System.Drawing.Color]::FromArgb(255, 242, 185, 80)
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($p1, $p2, $c1, $c2)
    $g.FillPath($brush, $path)

    $font = New-Object System.Drawing.Font('Segoe UI Black', [single]($size * 0.56), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
    $rect = New-Object System.Drawing.RectangleF(0, 0, $size, $size)
    $tb = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 90, 63, 0))
    $g.DrawString('G', $font, $tb, $rect, $sf)
    $g.Dispose()
    return $bmp
}

$pngs = @()
foreach ($s in $sizes) {
    $bmp = New-Mark $s
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngs += , @($s, $ms.ToArray())
    $bmp.Dispose()
}

$out = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter($out)
$bw.Write([UInt16]0)
$bw.Write([UInt16]1)
$bw.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
foreach ($p in $pngs) {
    $s = [int]$p[0]
    $bytes = [byte[]]$p[1]
    $wh = 0
    if ($s -lt 256) { $wh = $s }
    $bw.Write([byte]$wh)
    $bw.Write([byte]$wh)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([UInt16]1)
    $bw.Write([UInt16]32)
    $bw.Write([UInt32]$bytes.Length)
    $bw.Write([UInt32]$offset)
    $offset += $bytes.Length
}
foreach ($p in $pngs) { $bw.Write([byte[]]$p[1]) }
$bw.Flush()
[System.IO.File]::WriteAllBytes((Join-Path $outDir 'icon.ico'), $out.ToArray())
$bw.Dispose()

$big = New-Mark 512
$big.Save((Join-Path $outDir 'icon-512.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$big.Dispose()

Write-Output ("icon.ico " + (Get-Item (Join-Path $outDir 'icon.ico')).Length + " bytes; icon-512.png ok")
