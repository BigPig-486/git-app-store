# 生成 GitHub 开源应用 -> Simple Icons slug 的图标映射（避免使用作者头像）
$ErrorActionPreference = 'Stop'
$proj = 'C:\Users\DVD\Doubao\chats\2026-12-31\new-chat\git-app-store'

# 精选手工映射（应用真实品牌图标）
$manual = @{
  'rustdesk/rustdesk'                 = 'rustdesk'
  'jgraph/drawio-desktop'             = 'diagramsdotnet'
  'obsproject/obs-studio'             = 'obsstudio'
  'audacity/audacity'                 = 'audacity'
  'handbrake/HandBrake'               = 'handbrake'
  'localsend/localsend'               = 'localsend'
  'KeePassXC/KeePassXC'               = 'keepassxc'
  'bitwarden/clients'                 = 'bitwarden'
  'qBittorrent/qBittorrent'           = 'qbittorrent'
  'transmission/transmission'         = 'transmission'
  'ShareX/ShareX'                     = 'sharex'
  'flameshot-org/flameshot'           = 'flameshot'
  'hluk/CopyQ'                        = 'copyq'
  'notepad-plus-plus/notepad-plus-plus' = 'notepadplusplus'
  'VSCodium/vscodium'                 = 'vscodium'
  'neovim/neovim'                     = 'neovim'
  'alacritty/alacritty'               = 'alacritty'
  'dbeaver/dbeaver'                   = 'dbeaver'
  'libreoffice/core'                  = 'libreoffice'
  'FreeCAD/FreeCAD'                   = 'freecad'
  'inkscape/inkscape'                 = 'inkscape'
  'Krita/Krita'                       = 'krita'
  'KDE/krita'                         = 'krita'
  'blender/blender'                   = 'blender'
  'darktable-org/darktable'           = 'darktable'
  'TeamNewPipe/NewPipe'               = 'newpipe'
  'AntennaPod/AntennaPod'             = 'antennapod'
  'Aegisub/Aegisub'                   = 'aegisub'
  'zulip/zulip-desktop'               = 'zulip'
  'microsoft/vscode'                  = 'visualstudiocode'
  'zed-industries/zed'                = 'zedindustries'
  'wezterm/wezterm'                   = 'wezterm'
  'microsoft/terminal'                = 'windowsterminal'
  'desktop/desktop'                   = 'github'
  'beekeeper-studio/beekeeper-studio' = 'beekeeperstudio'
  'sqlitebrowser/sqlitebrowser'       = 'sqlite'
  'hoppscotch/hoppscotch'             = 'hoppscotch'
  'Kong/insomnia'                     = 'insomnia'
  'tailscale/tailscale'               = 'tailscale'
  'netbirdio/netbird'                 = 'netbird'
  'zerotier/ZeroTierOne'              = 'zerotier'
  'syncthing/syncthing'               = 'syncthing'
  'rclone/rclone'                     = 'rclone'
  'nextcloud/desktop'                 = 'nextcloud'
  'ip7z/7zip'                         = '7zip'
  'pbatard/rufus'                     = 'rufus'
  'ventoy/Ventoy'                     = 'ventoy'
  'balena-io/etcher'                  = 'balenaetcher'
  'Genymobile/scrcpy'                 = 'scrcpy'
  'termux/termux-app'                 = 'termux'
  'topjohnwu/Magisk'                  = 'magisk'
  'KDE/kdeconnect-android'            = 'kdeconnect'
  'libre-tube/LibreTube'              = 'libretube'
  'mpv-player/mpv'                    = 'mpv'
  'videolan/vlc'                      = 'vlc'
  'IINA/iina'                         = 'iina'
  'xbmc/xbmc'                         = 'kodi'
  'jellyfin/jellyfin'                 = 'jellyfin'
  'shotcut/shotcut'                   = 'shotcut'
  'kdenlive/kdenlive'                 = 'kdenlive'
  'OpenShot/openshot-qt'              = 'openshot'
  'musescore/MuseScore'               = 'musescore'
  'LMMS/LMMS'                         = 'lmms'
  'ffmpeg/ffmpeg'                     = 'ffmpeg'
  'aria2/aria2'                       = 'aria2'
  'Motrix/Motrix'                     = 'motrix'
  'marktext/marktext'                 = 'marktext'
  'Zettlr/Zettlr'                     = 'zettlr'
  'siyuan-note/siyuan'                = 'siyuan'
  'logseq/logseq'                     = 'logseq'
  'laurent22/joplin'                  = 'joplin'
  'toeverything/AFFiNE'               = 'affine'
  'AppFlowy-IO/AppFlowy'              = 'appflowy'
  'standardnotes/app'                 = 'standardnotes'
  'anytypeio/anytype-ts'              = 'anytype'
  'excalidraw/excalidraw'             = 'excalidraw'
  'penpot/penpot'                     = 'penpot'
  'GNOME/gimp'                        = 'gimp'
  'openscad/openscad'                 = 'openscad'
  'arduino/Arduino'                   = 'arduino'
  'calibre/calibre'                   = 'calibre'
  'cryptomator/cryptomator'           = 'cryptomator'
  'veracrypt/VeraCrypt'               = 'veracrypt'
  'signalapp/Signal-Desktop'          = 'signal'
  'element-hq/element-web'            = 'element'
  'mattermost/mattermost'             = 'mattermost'
  'RocketChat/Rocket.Chat'            = 'rocketchat'
  'jitsi/jitsi-meet'                  = 'jitsi'
  'mumble-voip/mumble'                = 'mumble'
  'go-gitea/gitea'                    = 'gitea'
  'gitlabhq/gitlabhq'                 = 'gitlab'
  'portainer/portainer'               = 'portainer'
  'netdata/netdata'                   = 'netdata'
  'grafana/grafana'                   = 'grafana'
  'prometheus/prometheus'             = 'prometheus'
  'uptime-kuma/uptime-kuma'           = 'uptimekuma'
  'wekan/wekan'                       = 'wekan'
  'vikunja/vikunja'                   = 'vikunja'
  'immich-app/immich'                 = 'immich'
  'photoprism/photoprism'             = 'photoprism'
  'searxng/searxng'                   = 'searxng'
  'organicmaps/organicmaps'           = 'organicmaps'
  'osmandapp/OsmAnd'                  = 'osmand'
  'AutoHotkey/AutoHotkey'             = 'autohotkey'
}

$raw = Get-Content -LiteralPath "$proj\server\lib\github.js" -Raw
$fulls = [regex]::Matches($raw, "full:\s*'([^']+)'") | ForEach-Object { $_.Groups[1].Value }

function SlugsFor([string]$full) {
  if ($manual.ContainsKey($full)) { return @($manual[$full]) }
  $owner, $name = $full.Split('/')
  $n = $name.ToLower()
  $out = @()
  foreach ($suf in @('-desktop', '-app', '-client', '-gui', '-qt', '-ts', '-android', '-web', '-core', '-menu', '-one')) {
    if ($n.EndsWith($suf)) { $n = $n.Substring(0, $n.Length - $suf.Length) }
  }
  $out += ($n -replace '[^a-z0-9]', '')
  $out += ($name.ToLower() -replace '[^a-z0-9]', '')
  $out += ($owner.ToLower() -replace '[^a-z0-9]', '')
  return ($out | Select-Object -Unique)
}

$jobs = $fulls | ForEach-Object { [pscustomobject]@{ full = $_; slugs = (SlugsFor $_) } }

$results = $jobs | ForEach-Object -Parallel {
  $full = $_.full
  foreach ($s in $_.slugs) {
    if (-not $s) { continue }
    try {
      $r = Invoke-WebRequest ("https://cdn.simpleicons.org/" + $s) -Method Head -UseBasicParsing -TimeoutSec 12
      if ($r.StatusCode -eq 200) { return [pscustomobject]@{ full = $full; slug = $s } }
    } catch { }
  }
  return [pscustomobject]@{ full = $full; slug = '' }
} -ThrottleLimit 10

$map = @{}
foreach ($r in $results) { if ($r.slug) { $map[$r.full] = $r.slug } }
$map | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath "$proj\server\lib\icons.json" -Encoding UTF8
"matched $($map.Count) / $($fulls.Count)"
$results | Where-Object { -not $_.slug } | ForEach-Object { $_.full }
