# Git App-Store

> **开源应用商店 · 一码三端（网页 / Android / Windows）**
> Material 3 Expressive（amber 主题）· Node.js 服务端 · 163 邮箱验证码登录 · 内置浏览器查看源码

Git App-Store 参考 [sam-reza/Github-Store](https://github.com/sam-reza/Github-Store) 的核心体验：把 **GitHub 开源项目的最新 Release 安装包** 直接变成可安装的商店条目。在此基础上扩展为三端同源的完整应用商店：

- 收录 **GitHub 开源应用**、**手机应用商店 App**（微信、支付宝、抖音…带包名与商店页）、**自制应用**（后台上传 APK/EXE/ZIP 直接托管）
- **检测更新**：逐个比对 GitHub 最新 Release 与自制应用版本号，我的应用里一键更新
- **评分 + 评论 + 审核**：1–5 星评分、文字评论，自动规则审核 + 人工复核
- **内置浏览器**：详情页「在应用内打开」直接看仓库，顶部地址栏可长按/右键复制，右上角 ⋮ 可「访问电脑版 / 手机版」
- **邮箱登录注册**：163 SMTP 发验证码，邮件标题固定 `Your verification code`，中英文双语正文
- 界面严格采用附件给出的 **Material 3 Expressive + amber 调色板 + full 圆角 + 波浪进度条 + 弹性动效**，深浅色双主题

---

## 界面预览

| 手机首页 | 应用详情 | 内置浏览器（查看开源地址） |
|---|---|---|
| ![手机首页](docs/screens/mobile-home.png) | ![应用详情](docs/screens/mobile-detail.png) | ![内置浏览器](docs/screens/mobile-browser.png) |

| 内置浏览器 ⋮ 菜单 | 评分与评论 | 管理后台（评论审核） |
|---|---|---|
| ![菜单](docs/screens/mobile-browser-menu.png) | ![评分评论](docs/screens/mobile-reviews.png) | ![后台](docs/screens/mobile-admin-reviews.png) |

| 电脑版首页 | 电脑版详情 | 暗色主题 |
|---|---|---|
| ![桌面首页](docs/screens/desktop-home.png) | ![桌面详情](docs/screens/desktop-detail.png) | ![暗色](docs/screens/mobile-dark.png) |

> 更多截图见 [`docs/screens/`](docs/screens)。

---

## 1.2.0 · 三端全部原生（不再用 WebView 套壳）

| 端 | 技术 | 产物 |
|---|---|---|
| 网页 | 原生 HTML/CSS/JS（无框架） | 由 Node 服务端直接托管 |
| Android | Kotlin + Jetpack Compose（Material 3 Expressive） | `GitAppStore-1.2.0.apk` |
| Windows | WPF / .NET 8（self-contained 单文件） | `GitAppStore-1.2.0-Setup.exe`（NSIS 安装器） |

1.2.0 的主要变化：

- **原生重写**：Windows 端从 Electron 套壳改为 WPF 自绘窗口（自绘标题栏 −/□/×、矢量侧栏图标、自定义滚动条），Android 端从 WebView 壳改为 Compose 原生界面；两端共用同一套 REST API。
- **转场动画**：页面切换统一「淡入 + 横向推入 + 0.982→1 缩放」300ms CubicEase；按钮按下缩到 0.955；网页端 `nav-push / nav-pop` 方向性动画；Android 用 `AnimatedContent` 做方向性滑入滑出。
- **去掉点击虚线框**：WPF 端全局 `FocusVisualStyle=null`（Button / CheckBox / TextBox / ListBoxItem / ScrollViewer … 全覆盖）。
- **图标体系**：服务端 `server/lib/icons.json` 记录 129 个仓库的真实应用图标（仓库内 icon/logo + simpleicons + iconify），统一经 `sharp` 栅格化为 PNG 再由 `/api/icon` 提供；绝不使用作者头像。无图标时显示首字母色块而不是张冠李戴。
- **详情页补齐**：应用介绍图（无截图则留白占位）、开源地址块（点击复制 / 在应用内打开）、历史版本列表、评分评论（支持图片与视频）。
- **更新说明清洗**：README 风格的 Markdown 尾巴（`**`、链接、表格符号）统一清成纯文本再展示。

---

## 快速开始

```bash
# 1) 服务端（同时托管网页端）
cd server && npm install && npm start        # 默认 2041 端口，PUBLIC_BASE 可用环境变量覆盖

# 2) Windows 原生客户端（.NET 8 SDK）
dotnet publish desktop-native/GitAppStore.csproj -c Release -r win-x64 --self-contained true \
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true \
  -p:EnableCompressionInSingleFile=true -o desktop-native/publish

# 3) Android 原生客户端（JDK 17 + Gradle 8.9）
gradle -p android-native assembleRelease      # 签名库放入 android-native/android/release.keystore
```

## 推送本仓库到 GitHub

仓库骨架（`LICENSE` Apache-2.0、`.gitignore`、本 README、部署脚本）已就绪。整仓推送不需要本机装 git，用 REST API 一次建 commit：

```powershell
$env:GH_TOKEN = 'ghp_xxx'      # classic token，勾选 repo 权限即可
.\scripts\publish-to-github.ps1 -Owner <你的用户名> -Repo git-app-store -Public
```

脚本会：校验身份 → 创建（或复用）仓库 → 逐文件建 blob（支持二进制）→ 一次性提交到 `main` → 公开仓库。默认跳过 `node_modules / build / bin / obj / publish / dist / downloads` 与 `*.exe / *.apk / *.zip / *.keystore`，实际只推 106 个源码文件（约 1.1 MB）。

> 密钥类文件（邮箱 SMTP 授权码、签名库）请勿入库；服务端的发信配置请用环境变量或 `server/data` 下的本地配置提供。

---

## 8 项需求对照

| # | 需求 | 实现位置 |
|---|------|---------|
| 1 | 检测软件更新 | `GET /api/updates?items=[{id,version,platform}]`；`server/lib/github.js#checkUpdates` 比对 Release tag 与已装版本；`web/app.js#checkUpdates` + 「我的应用」页；后台可下发客户端版本号，命中后弹更新提示 |
| 2 | 打分、评论、审核 | `POST /api/reviews`；`server/lib/moderation.js` 自动打分 → `approved / pending / rejected`；后台「评论审核」通过 / 拒绝 / 删除；每人每个应用一条，可重新编辑 |
| 3 | 商店 App + 自制 App | `server/lib/seed.js`（10 个应用商店条目）；后台「应用上架」上传文件到 `/files/*` 并写 `catalog`，前台按 `type=store / custom` 分类展示 |
| 4 | 查看开源地址 + 内置浏览器 | 详情页「源码」页签与「在应用内打开」→ `openBrowser()`；`/api/proxy` 反向代理（重写 base/href/action、剥 X-Frame-Options、注入导航脚本）；地址栏长按/右键/双击复制；⋮ 菜单含「访问电脑版 / 手机版」等 6 项 |
| 5 | 电脑版 + 手机版 + 网页版 | `web/`（PWA，可直接安装到桌面）、`android/`（WebView 壳 + 原生下载安装桥）、`desktop/`（Electron，含 Windows 绿色包构建脚本） |
| 6 | 界面样式参考附件 | `web/app.css`：amber 全套 M3 色板（亮/暗）、`--r-full` 全圆角、启动页波浪圆形 + 波浪百分比条、`cubic-bezier(.2,1.12,.24,1)` 弹性动效、手机底部导航 / 桌面侧栏 |
| 7 | 邮箱登录注册 | `server/lib/mail.js`（smtp.163.com:465）；`/api/auth/send-code|register|login|reset`；邮件标题 `Your verification code`，正文中英文双语；网页端 60 秒倒计时 |
| 8 | 命名为 Git App-Store | `web/manifest.webmanifest`、安卓 `app_name`、Electron `productName`、页面标题一致 |

**审核策略（需求里说「审核你看着办」，这里的选择）**：先自动审核再人工兜底——命中垃圾/违规特征（广告联系方式、外链 ≥2、全大写刷屏、重复字符、过短）进 `pending` 等人工处理，正常评论直接发布；后台保留通过 / 拒绝 / 删除三档，管理员可封禁用户。

---

## 技术架构

```
浏览器 / Android WebView / Electron  ──HTTP──▶  同一个 Node 服务端（同一套 web/ 前端）
                                                ├─ 静态托管 web/（响应式，三端复用）
                                                ├─ REST API（应用、评论、账号、更新、后台）
                                                ├─ /api/proxy 内置浏览器反向代理
                                                └─ /files/* /downloads/* 安装包托管
```

**前端**：零构建的原生 JS + CSS（无框架），三端共用 `web/`；通过 `AndroidBridge` / `desktopBridge` 调用原生下载、复制、外部打开。
**后端**：Node 22 + 内置 `http`，唯一依赖 `nodemailer`；数据用 JSON 文件（`server/data/db.json`），无需数据库。
**GitHub 数据源**：优先 `ungh.cc`（免鉴权、额度宽松）→ 失败回落 `api.github.com`（可在后台配 Token）；README 走 `raw.githubusercontent.com`；结果落盘缓存 6 小时，限流/断网时继续用缓存。

### 主要接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/apps?tab=featured\|popular\|updated\|new\|store\|custom&q=&platform=&type=&page=&size=` | 列表（含评分聚合） |
| GET | `/api/apps/:id?sub=reviews` | 详情（README、版本、下载直链）/ 评论列表 |
| GET | `/api/updates?items=[…]` | 更新检测 |
| POST | `/api/reviews` | 提交评分评论（触发审核） |
| POST | `/api/auth/send-code` `/register` `/login` `/reset` `/logout` | 邮箱验证码账号体系 |
| GET | `/api/proxy?url=&mode=mobile\|desktop` | 内置浏览器代理 |
| POST | `/api/admin/{catalog,moderate,users/ban,settings,mail-test,refresh}`、`PUT /api/admin/upload` | 管理后台 |

---

## 目录结构

```
git-app-store/
├── server/                 # 服务端（Node.js）
│   ├── server.js           # 路由：静态托管 + API + 内置浏览器代理
│   ├── lib/db.js           # JSON 存储 + scrypt 口令 + 会话
│   ├── lib/github.js       # GitHub 数据源（ungh.cc → api.github.com）+ 缓存 + 更新比对
│   ├── lib/mail.js         # 163 SMTP 双语验证码邮件
│   ├── lib/moderation.js   # 评论自动审核规则
│   ├── lib/seed.js         # 应用商店条目 + 自制应用
│   ├── downloads/          # 自托管安装包（把 APK 放这里即可让 App 自我分发）
│   └── data/               # 运行时数据（db.json / gh-cache.json / uploads）
├── web/                    # 三端共用的前端（PWA）
│   ├── index.html          # 启动动画（波浪圆形 + 波浪百分比条）+ 各层容器
│   ├── app.css             # M3 Expressive / amber / 全圆角 / 波浪进度 / 明暗双主题
│   ├── app.js              # 路由、首页、搜索、详情、评论、我的、后台、内置浏览器
│   └── manifest.webmanifest / icon.svg
├── android/                # 手机版（WebView + 原生下载安装桥）
│   ├── app/src/main/...    # Manifest / MainActivity(AndroidBridge) / res
│   └── build_apk.sh        # 命令行构建 APK（aapt2+d8+zipalign+apksigner，无需 Gradle）
├── desktop/                # 电脑版（Electron）
│   ├── main.js preload.js  # 窗口、原生下载、系统浏览器
│   └── build_windows.ps1   # 一键打 Windows 绿色包（无需 VS/NSIS）
├── docs/screens/           # 界面截图
├── README.md / LICENSE     # Apache-2.0
```

---

## 快速开始

### 1. 启动服务端（三端都连它）

```bash
cd server
npm install                 # 只装 nodemailer
node server.js              # 默认 0.0.0.0:2041
```

打开 `http://localhost:2041` 就是网页版。首次部署请在 `server/data/db.json` 的 `settings.mail` 里配好发信邮箱，或登录后台「设置」里填（**第一个注册的账号自动成为管理员**）。

### 2. 邮箱验证码（163 SMTP）

发信配置不写死在代码里，按下面任选一种方式提供：

| 方式 | 做法 |
|---|---|
| 环境变量 | `SMTP_USER=你的邮箱@163.com`、`SMTP_PASS=你的IMAP/SMTP授权码` |
| 后台设置 | 第一个注册的账号自动成为管理员，进后台「设置 → 邮件」填账号与授权码 |
| db.json | `server/data/db.json` 的 `settings.mail`（该文件不入库） |

默认走 `smtp.163.com`，端口 `465`（SSL）。邮件标题固定 `Your verification code`，正文中英文双语（含 10 分钟有效期说明）。

> 授权码在 163 邮箱里单独生成，等同于密码：只放在本地 `db.json` / 环境变量里，别提交到仓库。换自己的邮箱时改后台「设置 → 邮件」即可，无需改代码。

### 3. 手机版（APK）

```bash
cd android
ANDROID_SDK=/path/to/android-sdk JAVA_HOME=/path/to/jdk17 ./build_apk.sh
# 可选：指定内置服务端地址
GAS_SERVER=http://你的域名 ./build_apk.sh
```

- 产物：`android/build/GitAppStore-<版本>.apk`（自签名，仅自用分发；要上架请换自己的 keystore）
- 只需 `build-tools`（aapt2 / d8 / zipalign / apksigner）+ `platforms/android-34/android.jar` + JDK17，**不需要 Gradle / Android Studio**
- 安装后若提示「未知来源」，按系统引导授权即可；下载 APK 完成后会自动拉起系统安装器
- 连不上服务器时（cpolar 免费域名变化、换网络等），App 会弹窗让你直接填新的服务端地址，保存后就地重连，无需重装

- 也可以直接用现成的：把 APK 放进 `server/downloads/`，在后台「应用上架」填下载地址 `/downloads/xxx.apk`，即可让 App 自我分发与更新

### 4. 电脑版（Windows）

两种方式，任选：

**A. 免安装绿色包（推荐，无需装 Node）**

```powershell
cd desktop
powershell -ExecutionPolicy Bypass -File .\build_windows.ps1 -Server http://你的域名
# 产物：desktop/dist/GitAppStore-<版本>-win-x64.zip
```

脚本会拉取 Electron 运行时、塞入应用代码并压缩，解压后双击 `Git App-Store.exe` 即用（不写注册表，删文件夹即卸载）。

**B. 用 Electron 直接跑 / 自行打包**

```bash
cd desktop
npm install
set GAS_SERVER=http://你的域名   # Windows CMD；或 PowerShell: $env:GAS_SERVER="..."
npm start                        # 开发运行
npm run dist                     # electron-packager 出 win32 目录（需要 wine，若在 Linux 上打 Windows 包）
```

**C. 最省事的「电脑版」**：用 Edge / Chrome 打开网页版 → 地址栏「安装」→ 得到一个独立窗口、带图标的桌面应用（PWA）。

### 5. 公网访问（cpolar）

当前隧道指向本机 2041 端口：

```yaml
# C:\Users\DVD\.cpolar\cpolar.yml
tunnels:
  github app store:
    proto: http
    addr: 2041
```

- 隧道建好后拿到的公网地址，填到这三处（三端就连得上了）：`server/server.js` 的 `BASE`（或启动时 `PUBLIC_BASE=`）、安卓 `MainActivity.SERVER_URL`、`desktop/main.js` 的 `SERVER_URL`（构建脚本支持 `-Server` / `GAS_SERVER` 覆盖）

---

## 内置浏览器说明

- 服务端 `/api/proxy` 拉取目标页、重写 `<base>`/链接/表单，注入脚本把站内点击转成 `postMessage` 给 App 层，因此点站内链接仍在 App 内跳转，不会跳出
- 「访问电脑版」会给页面注入 `width=1280` viewport 并用桌面 UA 重新抓取，GitHub 页面在手机里也能看到电脑版排版
- 顶部地址栏：点击 / 长按 550ms / 右键 / 双击均可复制链接；⋮ 菜单：访问电脑版、访问手机版、刷新、复制链接、用系统浏览器打开、关闭
- 安全边界：代理页运行在沙箱 iframe 中；为让 GitHub 这类重 JS 站点正常渲染，iframe 允许同源脚本执行，**请不要在内置浏览器里登录网银等敏感站点**

---

## 已知限制

- GitHub 匿名 API 额度有限（60 次/小时，且按出口 IP 共享），所以默认走 `ungh.cc` 并缓存 6 小时；后台配置 GitHub Token 可显著提升额度与新鲜度
- GitHub 页面的部分动态组件（依赖其私有接口）在内置代理下可能不可用，属反代固有局限；不影响看 README、文件列表与 Release
- 应用商店条目只做「展示 + 跳转官方商店页」，不提供第三方商店包下载
- 自制应用签名/安装器需要自己提供；本项目只负责托管与分发

## 开源协议

Apache License 2.0，见 [LICENSE](LICENSE)。参考项目 [sam-reza/Github-Store](https://github.com/sam-reza/Github-Store) 亦为开源项目，本项目仅借鉴其产品形态，代码为独立实现。
