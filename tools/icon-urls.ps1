# 为每个 GitHub 应用解析真实应用图标 URL（simple-icons -> iconify search），输出 server/lib/icons.json
$ErrorActionPreference = 'Continue'
$proj = 'C:\Users\DVD\Doubao\chats\2026-12-31\new-chat\git-app-store'

$existing = @{}
if (Test-Path "$proj\server\lib\icons.json") {
  $j = Get-Content -LiteralPath "$proj\server\lib\icons.json" -Raw | ConvertFrom-Json
  foreach ($p in $j.PSObject.Properties) { $existing[$p.Name] = $p.Value }
}

$raw = Get-Content -LiteralPath "$proj\server\lib\github.js" -Raw
$fulls = [regex]::Matches($raw, "full:\s*'([^']+)'") | ForEach-Object { $_.Groups[1].Value }

function QueryFor([string]$full) {
  $name = $full.Split('/')[1].ToLower()
  foreach ($suf in @('-desktop', '-app', '-client', '-gui', '-qt', '-ts', '-android', '-web', '-core', '-menu', '-one', '-meet', '-pdf', '-pdf-reader')) {
    if ($name.EndsWith($suf)) { $name = $name.Substring(0, $name.Length - $suf.Length) }
  }
  return ($name -replace '[^a-z0-9 ]', ' ').Trim()
}

# 集合优先级：真实品牌彩色 logo 优先
$prefer = @('logos', 'simple-icons', 'devicon', 'skill-icons', 'vscode-icons', 'file-icons', 'material-icon-theme')

$results = $fulls | ForEach-Object -Parallel {
  $full = $_
  $existing = $using:existing
  $prefer = $using:prefer
  $name = $full.Split('/')[1].ToLower()
  foreach ($suf in @('-desktop', '-app', '-client', '-gui', '-qt', '-ts', '-android', '-web', '-core', '-menu', '-one', '-meet', '-pdf')) {
    if ($name.EndsWith($suf)) { $name = $name.Substring(0, $name.Length - $suf.Length) }
  }
  $q = ($name -replace '[^a-z0-9 ]', ' ').Trim()
  if ($existing.ContainsKey($full) -and $existing[$full]) {
    return [pscustomobject]@{ full = $full; url = ('https://cdn.simpleicons.org/' + $existing[$full]); src = 'simpleicons' }
  }
  try {
    $r = Invoke-RestMethod ("https://api.iconify.design/search?query=" + [uri]::EscapeDataString($q) + "&limit=40") -TimeoutSec 20
    $icons = @($r.icons)
    if ($icons.Count -gt 0) {
      $best = $null
      foreach ($p in $prefer) {
        $hit = $icons | Where-Object { $_ -like ($p + ':*') } | Select-Object -First 1
        if ($hit) { $best = $hit; break }
      }
      if (-not $best) { $best = $icons[0] }
      $parts = $best.Split(':')
      return [pscustomobject]@{ full = $full; url = ('https://api.iconify.design/' + $parts[0] + '/' + $parts[1] + '.svg'); src = $parts[0] }
    }
  } catch { }
  return [pscustomobject]@{ full = $full; url = ''; src = 'none' }
} -ThrottleLimit 8

$out = @{}
foreach ($r in $results) { if ($r.url) { $out[$r.full] = $r.url } }
$out | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath "$proj\server\lib\icons.json" -Encoding UTF8
"resolved $($out.Count) / $($fulls.Count)"
"--- unresolved ---"
$results | Where-Object { -not $_.url } | ForEach-Object { $_.full }
"--- by source ---"
$results | Group-Object src | Select-Object Name, Count | Format-Table -AutoSize
