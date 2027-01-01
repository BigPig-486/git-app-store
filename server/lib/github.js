'use strict';
/**
 * GitHub 开源应用数据层
 * 数据源优先级：ungh.cc（免鉴权代理，额度宽松）→ api.github.com（可用 Token 提升额度）
 * README 走 raw.githubusercontent.com（不受 API 限额影响）
 * 全部结果落盘缓存（data/gh-cache.json），额度耗尽或断网时继续可用
 */
const fs = require('fs');
const path = require('path');
const dbm = require('./db');

/* 真实应用图标映射（由 tools/icon-resolve.mjs 解析：仓库内图标文件 → simple-icons 品牌图标） */
let ICON_MAP = {};
try { ICON_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, 'icons.json'), 'utf8')); } catch (e) { ICON_MAP = {}; }

function iconFor(full) {
  const u = ICON_MAP[full];
  if (!u) return '';
  return '/api/icon?u=' + encodeURIComponent(u);
}

const UA = 'GitAppStore/1.0 (+https://github.com/)';
const CACHE_FILE = path.join(dbm.DATA_DIR, 'gh-cache.json');
const TTL = 6 * 3600 * 1000;

/* 精选开源应用清单（license 为项目自身许可证，用于展示） */
const SEED_REPOS = [
  { full: 'rustdesk/rustdesk', category: '远程控制', license: 'AGPL-3.0', tags: ['远程桌面', '自建服务器', '跨平台'], featured: true , title: 'RustDesk', desc: '开源自托管远程桌面，TeamViewer 替代方案，跨平台低延迟。' },
  { full: 'jgraph/drawio-desktop', category: '办公绘图', license: 'Apache-2.0', tags: ['流程图', '离线可用'], featured: true , title: 'draw.io Desktop' },
  { full: 'obsproject/obs-studio', category: '影音直播', license: 'GPL-2.0', tags: ['录屏', '直播推流'], featured: true , title: 'OBS Studio', desc: '免费开源的录屏与直播推流软件，支持多场景与插件。' },
  { full: 'audacity/audacity', category: '影音剪辑', license: 'GPL-2.0', tags: ['音频编辑', '多轨']  },
  { full: 'handbrake/HandBrake', category: '影音转码', license: 'GPL-2.0', tags: ['视频转码', '压缩'] , title: 'HandBrake' },
  { full: 'localsend/localsend', category: '文件传输', license: 'MIT', tags: ['局域网传输', '跨平台'], featured: true , title: 'LocalSend', desc: '跨平台局域网文件互传，类似 AirDrop，无需联网即可传。' },
  { full: 'KeePassXC/KeePassXC', category: '安全工具', license: 'GPL-2.0', tags: ['密码管理', '离线'] , title: 'KeePassXC' },
  { full: 'bitwarden/clients', category: '安全工具', license: 'GPL-3.0', tags: ['密码管理', '自建'] , title: 'Bitwarden', desc: 'Bitwarden 各端客户端：开源密码管理器，可自建服务端。' },
  { full: 'qBittorrent/qBittorrent', category: '下载工具', license: 'GPL-2.0', tags: ['BT', '无广告'] , title: 'qBittorrent' },
  { full: 'transmission/transmission', category: '下载工具', license: 'GPL-3.0', tags: ['BT', '轻量'] , title: 'Transmission' },
  { full: 'microsoft/PowerToys', category: '系统工具', license: 'MIT', tags: ['效率', 'Windows'], featured: true  },
  { full: 'ShareX/ShareX', category: '截图录屏', license: 'GPL-3.0', tags: ['截图', '上传']  },
  { full: 'flameshot-org/flameshot', category: '截图录屏', license: 'GPL-3.0', tags: ['截图', '标注'] , title: 'Flameshot' },
  { full: 'hluk/CopyQ', category: '效率工具', license: 'GPL-3.0', tags: ['剪贴板', '历史'] , title: 'CopyQ' },
  { full: 'notepad-plus-plus/notepad-plus-plus', category: '开发工具', license: 'GPL-3.0', tags: ['文本编辑', '代码'] , title: 'Notepad++' },
  { full: 'VSCodium/vscodium', category: '开发工具', license: 'MIT', tags: ['代码编辑器', '无遥测'], featured: true , title: 'VSCodium' },
  { full: 'neovim/neovim', category: '开发工具', license: 'Apache-2.0', tags: ['Vim', '终端']  },
  { full: 'alacritty/alacritty', category: '开发工具', license: 'Apache-2.0', tags: ['终端', 'GPU']  },
  { full: 'dbeaver/dbeaver', category: '开发工具', license: 'Apache-2.0', tags: ['数据库', 'SQL']  },
  { full: 'libreoffice/core', category: '办公套件', license: 'MPL-2.0', tags: ['文档', '表格', '演示'] , title: 'LibreOffice', desc: 'LibreOffice 官方镜像：开源办公套件，文档/表格/演示/绘图全套。' },
  { full: 'SumatraPDF/SumatraPDF', category: '办公阅读', license: 'GPL-3.0', tags: ['PDF', '电子书'] , title: 'SumatraPDF' },
  { full: 'FreeCAD/FreeCAD', category: '设计建模', license: 'LGPL-2.1', tags: ['3D', 'CAD']  },
  { full: 'inkscape/inkscape', category: '设计建模', license: 'GPL-2.0', tags: ['矢量绘图']  },
  { full: 'Krita/Krita', category: '设计建模', license: 'GPL-3.0', tags: ['绘画', '数位板']  },
  { full: 'blender/blender', category: '设计建模', license: 'GPL-3.0', tags: ['3D', '动画'], featured: true  },
  { full: 'darktable-org/darktable', category: '摄影后期', license: 'GPL-3.0', tags: ['RAW', '修图'] , title: 'darktable' },
  { full: 'TeamNewPipe/NewPipe', category: 'Android 影音', license: 'GPL-3.0', tags: ['视频', '无广告'] , title: 'NewPipe' },
  { full: 'AntennaPod/AntennaPod', category: 'Android 播客', license: 'GPL-3.0', tags: ['播客', '订阅'] , title: 'AntennaPod' },
  { full: 'markusfisch/BinaryEye', category: 'Android 工具', license: 'MIT', tags: ['扫码', '条码'] , title: 'BinaryEye' },
  { full: 'FossifyOrg/Calendar', category: 'Android 工具', license: 'GPL-3.0', tags: ['日历', '离线'] , title: 'Fossify Calendar' },
  { full: 'Aegisub/Aegisub', category: '影音剪辑', license: 'BSD-3-Clause', tags: ['字幕']  },
  { full: 'zulip/zulip-desktop', category: '沟通协作', license: 'Apache-2.0', tags: ['团队消息'] , title: 'Zulip Desktop' },
  { full: 'everettjf/PocketNT', category: '虚拟机', license: 'GPL-3.0', tags: ['安卓虚拟机', '本地运行', '免Root'], featured: true, pin: true, title: 'PocketNT', desc: '在安卓手机本地离线运行虚拟机的开源项目，可直接导入镜像，无需 Root。' },
  { full: 'NarYuki/Droidmony', category: '虚拟机', license: 'GPL-3.0', tags: ['安卓虚拟机', '容器', '轻量'], featured: true, pin: true, title: 'Droidmony', desc: '轻量级安卓虚拟机/容器方案，启动快、资源占用低，用于在本机跑独立环境。' },
  { full: 'weishu/iDroid', category: '虚拟机', license: 'Apache-2.0', tags: ['应用虚拟化', '双开', '免Root'], featured: true, pin: true, title: 'iDroid', desc: '面向安卓的应用虚拟化/多开框架，可在同一设备隔离运行多份应用。' },
  { full: 'AndVM-Dev/AndVM', category: '虚拟机', license: 'GPL-3.0', tags: ['安卓虚拟机', '镜像导入', '开源'], featured: true, pin: true, title: 'AndVM', desc: '开源的安卓虚拟机项目，支持镜像导入与本地离线运行，适合开发测试。' },  { full: 'microsoft/vscode', category: '代码编辑', license: 'MIT', tags: ['编辑器', '插件'] , featured: true, title: 'Visual Studio Code', desc: '微软开源的代码编辑器，插件生态庞大。' },
  { full: 'helix-editor/helix', category: '代码编辑', license: 'MPL-2.0', tags: ['终端', '模态'], title: 'Helix', desc: '模态编辑器，内置 LSP 与多光标。' },
  { full: 'zed-industries/zed', category: '代码编辑', license: 'GPL-3.0', tags: ['协作', '高性能'], title: 'Zed', desc: 'GPU 渲染的高性能协作代码编辑器。' },
  { full: 'Eugeny/tabby', category: '终端工具', license: 'MIT', tags: ['SSH', '分屏'], title: 'Tabby', desc: '现代化终端，支持 SSH 与分屏。' },
  { full: 'wezterm/wezterm', category: '终端工具', license: 'MIT', tags: ['多路复用', 'GPU'], title: 'WezTerm', desc: 'GPU 加速终端与多路复用器。' },
  { full: 'sharkdp/bat', category: '终端工具', license: 'Apache-2.0', tags: ['命令行'], title: 'bat', desc: '带语法高亮的 cat 替代品。' },
  { full: 'junegunn/fzf', category: '终端工具', license: 'MIT', tags: ['命令行'], title: 'fzf', desc: '命令行模糊查找器。' },
  { full: 'BurntSushi/ripgrep', category: '终端工具', license: 'Unlicense', tags: ['命令行'], title: 'ripgrep', desc: '极快的递归文本搜索工具。' },
  { full: 'microsoft/terminal', category: '终端工具', license: 'MIT', tags: ['终端', 'Windows'] , featured: true, title: 'Windows Terminal', desc: '微软现代终端，多标签与分屏。' },
  { full: 'desktop/desktop', category: '开发工具', license: 'MIT', tags: ['Git', '图形界面'] , featured: true, title: 'GitHub Desktop', desc: 'GitHub 官方开源的图形化 Git 客户端。' },
  { full: 'beekeeper-studio/beekeeper-studio', category: '数据库', license: 'GPL-3.0', tags: ['SQL'], title: 'Beekeeper Studio', desc: '现代轻量 SQL 客户端。' },
  { full: 'sqlitebrowser/sqlitebrowser', category: '数据库', license: 'GPL-3.0', tags: ['SQLite'], title: 'DB Browser for SQLite', desc: 'SQLite 可视化浏览与编辑。' },
  { full: 'hoppscotch/hoppscotch', category: '开发工具', license: 'MIT', tags: ['API', 'HTTP'] , featured: true, title: 'Hoppscotch', desc: '开源 API 调试工具，Postman 替代。' },
  { full: 'Kong/insomnia', category: '开发工具', license: 'Apache-2.0', tags: ['API', 'GraphQL'], title: 'Insomnia', desc: 'API 客户端，支持 GraphQL 与 REST。' },
  { full: 'tailscale/tailscale', category: '网络工具', license: 'BSD-3-Clause', tags: ['组网', 'WireGuard'] , featured: true, title: 'Tailscale', desc: '基于 WireGuard 的零配置组网。' },
  { full: 'netbirdio/netbird', category: '网络工具', license: 'BSD-3-Clause', tags: ['组网'], title: 'NetBird', desc: '开源 WireGuard 组网与访问控制。' },
  { full: 'zerotier/ZeroTierOne', category: '网络工具', license: 'BSL-1.1', tags: ['组网'], title: 'ZeroTier', desc: '虚拟局域网工具，跨平台组网。' },
  { full: 'syncthing/syncthing', category: '文件同步', license: 'MPL-2.0', tags: ['同步', 'P2P'] , featured: true, title: 'Syncthing', desc: '点对点文件同步，无需云盘。' },
  { full: 'rclone/rclone', category: '文件同步', license: 'MIT', tags: ['云存储'] , featured: true, title: 'Rclone', desc: '支持数十种云存储的命令行同步工具。' },
  { full: 'nextcloud/desktop', category: '文件同步', license: 'GPL-2.0', tags: ['网盘', '自建'], title: 'Nextcloud Desktop', desc: '自建网盘的桌面客户端。' },
  { full: 'filebrowser/filebrowser', category: '文件管理', license: 'Apache-2.0', tags: ['网盘', 'Web'], title: 'File Browser', desc: '网页版文件管理器，可自建网盘。' },
  { full: 'files-community/Files', category: '系统工具', license: 'MIT', tags: ['Windows', '资源管理'] , featured: true, title: 'Files', desc: '现代化 Windows 文件管理器。' },
  { full: 'TranslucentTB/TranslucentTB', category: '系统工具', license: 'GPL-3.0', tags: ['Windows', '美化'], title: 'TranslucentTB', desc: 'Windows 任务栏透明化。' },
  { full: 'Flow-Launcher/Flow.Launcher', category: '系统工具', license: 'MIT', tags: ['启动器', '效率'] , featured: true, title: 'Flow Launcher', desc: 'Windows 快捷启动器，插件丰富。' },
  { full: 'Open-Shell/Open-Shell-Menu', category: '系统工具', license: 'MIT', tags: ['开始菜单'], title: 'Open-Shell', desc: '经典开始菜单回归。' },
  { full: 'ip7z/7zip', category: '压缩工具', license: 'LGPL-3.0', tags: ['压缩', '解压'] , featured: true, title: '7-Zip', desc: '高压缩率开源压缩软件。' },
  { full: 'pbatard/rufus', category: '系统工具', license: 'GPL-3.0', tags: ['U盘', '启动盘'] , featured: true, title: 'Rufus', desc: '制作 Windows/Linux 启动 U 盘。' },
  { full: 'ventoy/Ventoy', category: '系统工具', license: 'GPL-3.0', tags: ['U盘', '多启动'] , featured: true, title: 'Ventoy', desc: '多 ISO 启动 U 盘，无需反复刻录。' },
  { full: 'balena-io/etcher', category: '系统工具', license: 'Apache-2.0', tags: ['镜像', '烧录'], title: 'balenaEtcher', desc: '镜像写入 U 盘与 SD 卡。' },
  { full: 'Genymobile/scrcpy', category: '手机工具', license: 'Apache-2.0', tags: ['投屏', 'ADB'] , featured: true, title: 'scrcpy', desc: '用电脑显示并控制安卓手机。' },
  { full: 'viarotel-org/escrcpy', category: '手机工具', license: 'Apache-2.0', tags: ['投屏', 'GUI'], title: 'Escrcpy', desc: 'scrcpy 的图形界面版。' },
  { full: 'termux/termux-app', category: '手机工具', license: 'GPL-3.0', tags: ['终端', '安卓'] , featured: true, title: 'Termux', desc: '安卓上的 Linux 终端环境。' },
  { full: 'topjohnwu/Magisk', category: '手机工具', license: 'GPL-3.0', tags: ['Root', '模块'], title: 'Magisk', desc: '安卓 root 与模块管理。' },
  { full: 'AuroraOSS/AuroraStore', category: '手机工具', license: 'GPL-3.0', tags: ['商店', '安卓'], title: 'Aurora Store', desc: '匿名下载 Google Play 应用。' },
  { full: 'KDE/kdeconnect-android', category: '互联工具', license: 'GPL-2.0', tags: ['互联', '通知'], title: 'KDE Connect', desc: '手机与电脑互联，通知同步与文件传输。' },
  { full: 'libre-tube/LibreTube', category: '影音播放', license: 'GPL-3.0', tags: ['视频', '隐私'], title: 'LibreTube', desc: '注重隐私的 YouTube 前端。' },
  { full: 'mpv-player/mpv', category: '影音播放', license: 'GPL-2.0', tags: ['播放器'], title: 'mpv', desc: '极简高效的视频播放器。' },
  { full: 'videolan/vlc', category: '影音播放', license: 'GPL-2.0', tags: ['播放器', '格式全'] , featured: true, title: 'VLC', desc: '全能开源播放器，格式支持极全。' },
  { full: 'IINA/iina', category: '影音播放', license: 'GPL-3.0', tags: ['macOS', '播放器'], title: 'IINA', desc: 'macOS 上的现代播放器。' },
  { full: 'xbmc/xbmc', category: '影音播放', license: 'GPL-2.0', tags: ['媒体中心'], title: 'Kodi', desc: '家庭影院媒体中心。' },
  { full: 'jellyfin/jellyfin', category: '影音播放', license: 'GPL-2.0', tags: ['媒体服务器', '自建'] , featured: true, title: 'Jellyfin', desc: '自建媒体服务器，替代 Plex。' },
  { full: 'shotcut/shotcut', category: '影音剪辑', license: 'GPL-3.0', tags: ['剪辑'], title: 'Shotcut', desc: '跨平台开源视频剪辑。' },
  { full: 'kdenlive/kdenlive', category: '影音剪辑', license: 'GPL-2.0', tags: ['剪辑', '多轨'], title: 'Kdenlive', desc: 'KDE 视频剪辑软件，多轨专业。' },
  { full: 'OpenShot/openshot-qt', category: '影音剪辑', license: 'GPL-3.0', tags: ['剪辑'], title: 'OpenShot', desc: '简单易用的视频编辑器。' },
  { full: 'musescore/MuseScore', category: '音乐制作', license: 'GPL-3.0', tags: ['打谱', '作曲'], title: 'MuseScore', desc: '开源打谱与作曲软件。' },
  { full: 'LMMS/LMMS', category: '音乐制作', license: 'GPL-2.0', tags: ['编曲', 'DAW'], title: 'LMMS', desc: '数字音频工作站，编曲制作。' },
  { full: 'ffmpeg/ffmpeg', category: '影音转码', license: 'LGPL-2.1', tags: ['转码', '命令行'], title: 'FFmpeg', desc: '音视频处理的事实标准工具链。' },
  { full: 'yt-dlp/yt-dlp', category: '下载工具', license: 'Unlicense', tags: ['下载', '视频'] , featured: true, title: 'yt-dlp', desc: '强大的在线视频下载工具。' },
  { full: 'aria2/aria2', category: '下载工具', license: 'GPL-2.0', tags: ['下载', '命令行'], title: 'aria2', desc: '轻量多协议命令行下载器。' },
  { full: 'Motrix/Motrix', category: '下载工具', license: 'MIT', tags: ['下载', 'GUI'] , featured: true, title: 'Motrix', desc: '全能下载管理器，界面现代。' },
  { full: 'marktext/marktext', category: '写作工具', license: 'MIT', tags: ['Markdown'], title: 'MarkText', desc: '简洁的 Markdown 编辑器。' },
  { full: 'Zettlr/Zettlr', category: '写作工具', license: 'GPL-3.0', tags: ['Markdown', '学术'], title: 'Zettlr', desc: '面向学术写作的 Markdown 工具。' },
  { full: 'siyuan-note/siyuan', category: '笔记知识', license: 'AGPL-3.0', tags: ['笔记', '双链'] , featured: true, title: 'SiYuan 思源笔记', desc: '本地优先的双链笔记。' },
  { full: 'logseq/logseq', category: '笔记知识', license: 'AGPL-3.0', tags: ['笔记', '大纲'] , featured: true, title: 'Logseq', desc: '大纲式双链笔记与知识库。' },
  { full: 'laurent22/joplin', category: '笔记知识', license: 'AGPL-3.0', tags: ['笔记', '加密'] , featured: true, title: 'Joplin', desc: '端到端加密的跨平台笔记。' },
  { full: 'toeverything/AFFiNE', category: '笔记知识', license: 'MIT', tags: ['知识库', '白板'] , featured: true, title: 'AFFiNE', desc: '文档、白板、表格一体的知识库。' },
  { full: 'AppFlowy-IO/AppFlowy', category: '笔记知识', license: 'AGPL-3.0', tags: ['笔记', 'Notion'] , featured: true, title: 'AppFlowy', desc: 'Notion 的开源替代。' },
  { full: 'standardnotes/app', category: '笔记知识', license: 'AGPL-3.0', tags: ['笔记', '加密'], title: 'Standard Notes', desc: '端到端加密的简洁笔记。' },
  { full: 'anytypeio/anytype-ts', category: '笔记知识', license: 'AGPL-3.0', tags: ['知识库', '加密'], title: 'Anytype', desc: '本地优先的加密知识库。' },
  { full: 'excalidraw/excalidraw', category: '办公绘图', license: 'MIT', tags: ['白板', '手绘'] , featured: true, title: 'Excalidraw', desc: '手绘风格白板，适合画草图。' },
  { full: 'penpot/penpot', category: '设计工具', license: 'MPL-2.0', tags: ['设计', '协作'] , featured: true, title: 'Penpot', desc: '开源设计与原型协作平台。' },
  { full: 'KDE/krita', category: '设计工具', license: 'GPL-3.0', tags: ['绘画', '插画'] , featured: true, title: 'Krita', desc: '数字绘画与插画软件。' },
  { full: 'GNOME/gimp', category: '图像处理', license: 'GPL-3.0', tags: ['修图', '图像'] , featured: true, title: 'GIMP', desc: '开源图像处理软件，Photoshop 替代。' },
  { full: 'openscad/openscad', category: '三维设计', license: 'GPL-2.0', tags: ['CAD', '脚本'], title: 'OpenSCAD', desc: '用代码写三维模型。' },
  { full: 'arduino/Arduino', category: '开发工具', license: 'GPL-2.0', tags: ['硬件', '单片机'], title: 'Arduino IDE', desc: '单片机与硬件开发环境。' },
  { full: 'calibre/calibre', category: '阅读工具', license: 'GPL-3.0', tags: ['电子书', '转换'] , featured: true, title: 'Calibre', desc: '电子书管理与格式转换。' },
  { full: 'sumatrapdfreader/sumatrapdf', category: '阅读工具', license: 'AGPL-3.0', tags: ['PDF', '轻量'] , featured: true, title: 'SumatraPDF', desc: '轻量快速的 PDF 阅读器。' },
  { full: 'Stirling-Tools/Stirling-PDF', category: '文档工具', license: 'MIT', tags: ['PDF', '自建'] , featured: true, title: 'Stirling PDF', desc: '本地部署的 PDF 工具箱。' },
  { full: 'cryptomator/cryptomator', category: '安全工具', license: 'GPL-3.0', tags: ['加密', '云盘'] , featured: true, title: 'Cryptomator', desc: '云盘文件透明加密。' },
  { full: 'veracrypt/VeraCrypt', category: '安全工具', license: 'Apache-2.0', tags: ['加密', '磁盘'] , featured: true, title: 'VeraCrypt', desc: '磁盘与文件加密。' },
  { full: 'beemdevelopment/Aegis', category: '安全工具', license: 'GPL-3.0', tags: ['2FA', '安卓'], title: 'Aegis Authenticator', desc: '开源两步验证器。' },
  { full: 'signalapp/Signal-Desktop', category: '通讯社交', license: 'GPL-3.0', tags: ['加密聊天'] , featured: true, title: 'Signal Desktop', desc: '端到端加密聊天。' },
  { full: 'element-hq/element-web', category: '通讯社交', license: 'AGPL-3.0', tags: ['Matrix', '聊天'], title: 'Element', desc: 'Matrix 协议的聊天客户端。' },
  { full: 'mattermost/mattermost', category: '团队协作', license: 'AGPL-3.0', tags: ['协作', '自建'], title: 'Mattermost', desc: '自建团队协作与聊天。' },
  { full: 'RocketChat/Rocket.Chat', category: '团队协作', license: 'MIT', tags: ['聊天', '自建'], title: 'Rocket.Chat', desc: '开源团队聊天平台。' },
  { full: 'jitsi/jitsi-meet', category: '视频会议', license: 'Apache-2.0', tags: ['会议', '自建'] , featured: true, title: 'Jitsi Meet', desc: '开源自建视频会议。' },
  { full: 'mumble-voip/mumble', category: '语音通话', license: 'BSD-3-Clause', tags: ['语音', '低延迟'], title: 'Mumble', desc: '低延迟语音通话服务器与客户端。' },
  { full: 'go-gitea/gitea', category: '开发工具', license: 'MIT', tags: ['Git', '自建'] , featured: true, title: 'Gitea', desc: '轻量自建 Git 服务。' },
  { full: 'gitlabhq/gitlabhq', category: '开发工具', license: 'MIT', tags: ['Git', 'CI/CD'], title: 'GitLab', desc: '一体化 DevOps 平台。' },
  { full: 'portainer/portainer', category: '运维工具', license: 'Zlib', tags: ['Docker', '容器'] , featured: true, title: 'Portainer', desc: 'Docker 图形化管理。' },
  { full: 'netdata/netdata', category: '运维工具', license: 'GPL-3.0', tags: ['监控'], title: 'Netdata', desc: '实时服务器监控面板。' },
  { full: 'grafana/grafana', category: '运维工具', license: 'AGPL-3.0', tags: ['监控', '看板'] , featured: true, title: 'Grafana', desc: '指标可视化与看板。' },
  { full: 'prometheus/prometheus', category: '运维工具', license: 'Apache-2.0', tags: ['监控'], title: 'Prometheus', desc: '开源监控与告警系统。' },
  { full: 'uptime-kuma/uptime-kuma', category: '运维工具', license: 'MIT', tags: ['监控', '自建'] , featured: true, title: 'Uptime Kuma', desc: '自建站点可用性监控。' },
  { full: 'wekan/wekan', category: '团队协作', license: 'MIT', tags: ['看板', '任务'], title: 'Wekan', desc: '看板式任务管理。' },
  { full: 'vikunja/vikunja', category: '效率工具', license: 'AGPL-3.0', tags: ['待办', '自建'], title: 'Vikunja', desc: '自建待办与项目管理。' },
  { full: 'immich-app/immich', category: '照片管理', license: 'AGPL-3.0', tags: ['相册', '自建'] , featured: true, title: 'Immich', desc: '自建照片备份，替代 Google Photos。' },
  { full: 'photoprism/photoprism', category: '照片管理', license: 'AGPL-3.0', tags: ['相册', 'AI'], title: 'PhotoPrism', desc: '自建照片管理与 AI 分类。' },
  { full: 'searxng/searxng', category: '搜索工具', license: 'AGPL-3.0', tags: ['搜索', '自建'] , featured: true, title: 'SearXNG', desc: '自建元搜索引擎，聚合多个来源。' },
  { full: 'organicmaps/organicmaps', category: '地图导航', license: 'Apache-2.0', tags: ['离线', '地图'] , featured: true, title: 'Organic Maps', desc: '离线开源地图导航。' },
  { full: 'osmandapp/OsmAnd', category: '地图导航', license: 'GPL-3.0', tags: ['离线', '导航'], title: 'OsmAnd', desc: '功能强大的离线地图与导航。' },
  { full: 'AutoHotkey/AutoHotkey', category: '效率工具', license: 'GPL-2.0', tags: ['自动化', '脚本'], title: 'AutoHotkey', desc: 'Windows 自动化脚本。' },
  { full: 'johannesjo/super-productivity', category: '效率工具', license: 'MIT', tags: ['待办', '计时'], title: 'Super Productivity', desc: '待办与时间追踪结合的生产力工具。' },
];

const COLOR_POOL = ['#FFB300', '#FB8C00', '#F4511E', '#8E24AA', '#3949AB', '#039BE5', '#00897B', '#43A047', '#6D4C41', '#546E7A'];

const memory = { apps: null, appsAt: 0, readme: new Map() };
let disk = null;
function loadDisk() {
  if (disk) return disk;
  try { disk = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) { disk = { apps: null, appsAt: 0, detail: {} }; }
  if (!disk.detail) disk.detail = {};
  // 每次启动都用最新的图标映射刷新缓存里的 icon，避免旧索引把作者头像/错误图标带出来
  try {
    if (Array.isArray(disk.apps)) {
      for (const a of disk.apps) {
        if (!a || typeof a.id !== 'string') continue;
        const full = a.id.indexOf('gh:') === 0 ? a.id.slice(3) : a.sourceUrl ? String(a.sourceUrl).replace('https://github.com/', '') : '';
        if (!full) continue;
        const ic = iconFor(full);
        if (ic) a.icon = ic;
      }
    }
    if (disk.detail) {
      for (const k of Object.keys(disk.detail)) {
        const d = disk.detail[k];
        if (!d) continue;
        const ic = iconFor(k);
        if (ic) d.icon = ic;
      }
    }
  } catch (e) { }
  return disk;
}
let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.writeFileSync(CACHE_FILE, JSON.stringify(loadDisk())); } catch (e) {}
  }, 800);
}

function token() {
  return loadDisk().token || (dbm.load().settings.githubToken || '') || '';
}

async function getJSON(url, opts) {
  const o = Object.assign({ headers: { 'user-agent': UA, accept: 'application/json' } }, opts || {});
  try {
    const r = await fetch(url, Object.assign(o, { signal: AbortSignal.timeout(15000) }));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } catch (e) { throw e; }
}
const ghHeaders = () => {
  const h = { 'user-agent': UA, accept: 'application/vnd.github+json' };
  if (token()) h.authorization = 'Bearer ' + token();
  return h;
};

/* ---------- 元数据 ---------- */
async function repoMeta(full) {
  const cache = loadDisk();
  const key = 'meta:' + full;
  const hit = cache.detail[key];
  if (hit && Date.now() - hit.ts < TTL) return hit.data;
  let data = null;
  try {
    const j = await getJSON('https://ungh.cc/repos/' + full);
    if (j && j.repo) {
      data = {
        description: j.repo.description || '', stars: j.repo.stars || 0, forks: j.repo.forks || 0,
        pushedAt: j.repo.pushedAt || j.repo.updatedAt || '', defaultBranch: j.repo.defaultBranch || 'main',
        openIssues: 0, homepage: '', license: '', topics: []
      };
    }
  } catch (e) {}
  if (!data) {
    try {
      const j = await getJSON('https://api.github.com/repos/' + full, { headers: ghHeaders() });
      data = {
        description: j.description || '', stars: j.stargazers_count || 0, forks: j.forks_count || 0,
        pushedAt: j.pushed_at || '', defaultBranch: j.default_branch || 'main', openIssues: j.open_issues_count || 0,
        homepage: j.homepage || '', license: (j.license && j.license.spdx_id) || '', topics: j.topics || []
      };
    } catch (e) {}
  }
  if (data) { cache.detail[key] = { ts: Date.now(), data }; persist(); return data; }
  if (hit) return hit.data;
  return { description: '', stars: 0, forks: 0, pushedAt: '', defaultBranch: 'main', openIssues: 0, homepage: '', license: '', topics: [] };
}

const BAD_ASSET = /(blockmap|\.yml$|\.yaml$|\.sha256$|\.sha512$|\.asc$|\.sig$|\.txt$|\.json$|\.jsonl$|\.zsync|\.torrent|\.md$|checksums)/i;
const assetName = (a) => a.name || (() => {
  try { return decodeURIComponent(String(a.downloadUrl || '').split('/').pop() || ''); } catch (e) { return ''; }
})();
function platformOf(name) {
  const n = name.toLowerCase();
  if (/\.apk$/.test(n)) return 'android';
  if (/\.(exe|msi|msix)$/.test(n)) return 'windows';
  if (/win(dows)?/.test(n)) return 'windows';
  if (/\.(dmg|pkg)$/.test(n)) return 'macos';
  if (/mac|darwin|osx/.test(n)) return 'macos';
  if (/\.(appimage|deb|rpm|flatpak)$/.test(n)) return 'linux';
  if (/linux/.test(n)) return 'linux';
  return '';
}
function scoreAsset(name, plat) {
  const n = name.toLowerCase();
  let s = 0;
  if (plat === 'android' && n.endsWith('.apk')) s += 60;
  if (plat === 'windows' && n.endsWith('.exe')) s += 40;
  if (plat === 'windows' && n.endsWith('.msi')) s += 30;
  if (plat === 'macos' && n.endsWith('.dmg')) s += 40;
  if (plat === 'linux' && n.endsWith('.appimage')) s += 40;
  if (/x64|x86_64|amd64|64/.test(n)) s += 12;
  if (/universal|all/.test(n)) s += 8;
  if (/arm|aarch/.test(n)) s -= 4;
  if (/x86(?!_64)/.test(n)) s -= 6;
  if (/setup|install/.test(n)) s += 6;
  return s;
}

async function repoReleases(full) {
  const cache = loadDisk();
  const key = 'rel:' + full;
  const hit = cache.detail[key];
  if (hit && Date.now() - hit.ts < TTL) return hit.data;
  let releases = [];
  try {
    const j = await getJSON('https://ungh.cc/repos/' + full + '/releases');
    releases = (j.releases || []).map((r) => ({
      tag: r.tag || '', name: r.name || r.tag || '', prerelease: !!r.prerelease,
      publishedAt: r.publishedAt || r.createdAt || '', body: String(r.markdown || '').slice(0, 1200),
      assets: (r.assets || []).map((a) => ({ name: assetName(a), size: a.size || 0, downloadUrl: a.downloadUrl || '', downloadCount: a.downloadCount || 0 }))
    }));
  } catch (e) {}
  if (!releases.length) {
    try {
      const j = await getJSON('https://api.github.com/repos/' + full + '/releases?per_page=10', { headers: ghHeaders() });
      releases = (j || []).map((r) => ({
        tag: r.tag_name || '', name: r.name || r.tag_name || '', prerelease: !!r.prerelease,
        publishedAt: r.published_at || '', body: String(r.body || '').slice(0, 1200),
        assets: (r.assets || []).map((a) => ({ name: a.name || '', size: a.size || 0, downloadUrl: a.browser_download_url || '', downloadCount: a.download_count || 0 }))
      }));
    } catch (e) {}
  }
  const data = releases.filter((r) => !r.prerelease && r.tag).slice(0, 8);
  if (data.length) { cache.detail[key] = { ts: Date.now(), data }; persist(); return data; }
  if (hit) return hit.data;
  return [];
}

async function repoReadme(full, branch) {
  if (memory.readme.has(full)) return memory.readme.get(full);
  const names = ['README.md', 'readme.md', 'README.MD', 'README.rst', 'README.txt', 'README'];
  for (const b of [branch || 'HEAD', 'HEAD', 'main', 'master']) {
    for (const n of names) {
      try {
        const r = await fetch(`https://raw.githubusercontent.com/${full}/${b}/${n}`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(12000) });
        if (r.ok) {
          let t = await r.text();
          if (t.length > 60000) t = t.slice(0, 60000) + '\n\n…';
          t = t.replace(/!\[([^\]]*)\]\((?!https?:)([^)\s]+)\)/g,
            (m, alt, src) => `![${alt}](https://raw.githubusercontent.com/${full}/${b}/${src.replace(/^\.\//, '')})`);
          memory.readme.set(full, t);
          return t;
        }
      } catch (e) {}
    }
  }
  memory.readme.set(full, '');
  return '';
}

function pickAssets(assets) {
  const byPlat = {};
  for (const a of (assets || [])) {
    if (!a.name || !a.downloadUrl || BAD_ASSET.test(a.name)) continue;
    const p = platformOf(a.name);
    if (!p) continue;
    const cur = byPlat[p];
    if (!cur || scoreAsset(a.name, p) > scoreAsset(cur.name, p)) byPlat[p] = a;
  }
  return byPlat;
}

function prettyName(full) {
  return full.split('/')[1].replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildApp(seed, meta, releases, base) {
  const color = COLOR_POOL[Math.abs(hash(seed.full)) % COLOR_POOL.length];
  const latest = (releases && releases[0]) || null;
  const byPlat = pickAssets((latest && latest.assets) || []);
  const plats = Object.keys(byPlat || {});
  const primary = byPlat.android || byPlat.windows || byPlat.macos || byPlat.linux || null;
  return {
    id: 'gh:' + seed.full,
    type: 'github',
    name: seed.title || prettyName(seed.full),
    developer: seed.full.split('/')[0],
    description: seed.desc || (meta && meta.description) || '开源项目，点击查看源码与发布版本。',
    icon: iconFor(seed.full),
    color,
    platform: plats.length ? plats : ['windows', 'macos', 'linux'],
    version: latest ? String(latest.tag).replace(/^v/, '') : '',
    category: seed.category || '开源项目',
    tags: (seed.tags || []).concat((meta && meta.topics) || []).slice(0, 8),
    license: (meta && meta.license) || seed.license || '',
    stars: meta ? meta.stars : 0,
    forks: meta ? meta.forks : 0,
    openIssues: meta ? meta.openIssues : 0,
    homepage: (meta && meta.homepage) || 'https://github.com/' + seed.full,
    sourceUrl: 'https://github.com/' + seed.full,
    downloadUrl: primary ? absDownload(primary.downloadUrl, base) : '',
    size: primary ? primary.size : 0,
    updatedAt: (latest && latest.publishedAt) || (meta && meta.pushedAt) || '',
    createdAt: '',
    featured: !!seed.featured,
    pin: !!seed.pin,
    changelog: latest ? String(latest.body || '').slice(0, 300) : '',
    releases: (releases || []).slice(0, 8).map((r) => {
      const pa = pickAssets(r.assets);
      const a = pa.android || pa.windows || pa.macos || pa.linux || null;
      return {
        tag: r.tag, name: r.name, publishedAt: r.publishedAt,
        assetName: a ? a.name : '', size: a ? a.size : 0, downloadUrl: a ? absDownload(a.downloadUrl, base) : '',
        assets: (r.assets || []).filter((x) => x.downloadUrl && !BAD_ASSET.test(x.name)).slice(0, 10).map((x) => ({
          name: x.name, size: x.size || 0, downloadUrl: absDownload(x.downloadUrl, base), platform: platformOf(x.name) || 'all'
        }))
      };
    })
  };
}

function absDownload(url, base) {
  if (!url) return '';
  if (url.startsWith('/')) return (base || '') + url;
  return url;
}

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

function compareVersion(a, b) {
  const clean = (v) => String(v == null ? '' : v).replace(/^v/i, '').split(/[.\-+_]/).map((x) => {
    const m = String(x).match(/^\d+/);
    return m ? Number(m[0]) : 0;
  });
  const pa = clean(a), pb = clean(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/* ---------- 对外接口 ---------- */
async function allApps(opts) {
  const force = !!(opts && opts.force);
  const base = (opts && opts.base) || '';
  const cache = loadDisk();
  if (!force && memory.apps && Date.now() - memory.appsAt < TTL) return memory.apps;
  if (!force && cache.apps && cache.apps.length && Date.now() - cache.appsAt < TTL) {
    memory.apps = cache.apps; memory.appsAt = cache.appsAt;
    return memory.apps;
  }
  const apps = [];
  const queue = SEED_REPOS.slice();
  const workers = Array.from({ length: 6 }, async () => {
    while (queue.length) {
      const seed = queue.shift();
      try {
        const meta = await repoMeta(seed.full);
        const rel = await repoReleases(seed.full);
        apps.push(buildApp(seed, meta, rel, base));
      } catch (e) {
        apps.push(buildApp(seed, null, [], base));
      }
    }
  });
  await Promise.all(workers);
  if (apps.length) {
    memory.apps = apps; memory.appsAt = Date.now();
    cache.apps = apps; cache.appsAt = Date.now();
    persist();
  } else if (cache.apps) {
    memory.apps = cache.apps; memory.appsAt = cache.appsAt;
  }
  return memory.apps || apps;
}

async function appDetail(id, base) {
  const full = String(id).slice(3);
  const seed = SEED_REPOS.find((s) => s.full.toLowerCase() === full.toLowerCase()) || { full, category: '开源项目' };
  const meta = await repoMeta(seed.full);
  const releases = await repoReleases(seed.full);
  const app = buildApp(seed, meta, releases, base);
  app.readme = await repoReadme(seed.full, meta.defaultBranch);
  return app;
}

async function checkUpdates(items) {
  const out = [];
  for (const it of items || []) {
    const full = String(it.id || '').slice(3);
    if (!full) continue;
    try {
      const releases = await repoReleases(full);
      const latest = releases[0];
      if (!latest) continue;
      const tag = String(latest.tag).replace(/^v/, '');
      const pa = pickAssets(latest.assets);
      const asset = pa[it.platform] || pa.android || pa.windows || pa.macos || pa.linux || null;
      out.push({
        id: it.id,
        name: prettyName(full),
        current: it.version || '',
        latest: tag,
        hasUpdate: it.version ? compareVersion(tag, it.version) > 0 : true,
        downloadUrl: asset ? asset.downloadUrl : '',
        notes: String(latest.body || '').slice(0, 200),
        sourceUrl: 'https://github.com/' + full
      });
    } catch (e) {}
  }
  return out;
}

function warmup() {
  allApps({}).then((apps) => console.log(`[github] 已索引 ${apps.length} 个仓库`)).catch((e) => console.log('[github] 索引失败', e.message));
}

module.exports = { token, allApps, appDetail, checkUpdates, compareVersion, warmup, SEED_REPOS };
