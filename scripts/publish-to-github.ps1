# 把 Git App-Store 源码整仓推送到 GitHub（纯 REST API，不需要本机装 git）
#
# 用法：
#   $env:GH_TOKEN = 'ghp_xxx'                       # 建议用环境变量，别把 token 写进文件
#   .\scripts\publish-to-github.ps1 -Owner BigPig-486 -Repo git-app-store -Public
#
# 参数说明：
#   -Owner    GitHub 用户名（或组织名）
#   -Repo     仓库名，默认 git-app-store
#   -Token    不传则读 $env:GH_TOKEN
#   -Public   仓库设为公开（默认私有；本项为 false 时会主动把已有仓库改成 private）
#   -Message  提交信息
#   -DryRun   只统计将要上传的文件，不发请求

param(
    [Parameter(Mandatory = $true)][string]$Owner,
    [string]$Repo = 'git-app-store',
    [string]$Token = $env:GH_TOKEN,
    [switch]$Public,
    [string]$Message = 'feat: Git App-Store 1.2.0 三端原生版（网页 / Android / Windows）',
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot

if (-not $DryRun -and [string]::IsNullOrWhiteSpace($Token)) {
    throw '缺少 token：请先设置 $env:GH_TOKEN，或用 -Token 传入（需要 repo 权限）'
}

# 不参与上传的目录 / 文件（与 .gitignore 保持一致）
$SkipDirs = @('node_modules', '.gradle', 'bin', 'obj', 'publish', 'dist', 'build', 'downloads', 'shots', '.git', '.vs', '.idea', 'zip-cache')
$SkipExt  = @('.exe', '.msi', '.apk', '.aab', '.zip', '.log', '.pdb', '.dll', '.keystore', '.jks')
$SkipName = @('.DS_Store', 'Thumbs.db')

# 公开上传前必须脱敏：真实服务器地址、邮箱授权码、账号邮箱一律替换成占位符，
# 保证公开仓库里看不到任何私有凭据（本地文件不受影响，照常可编译可运行）。
$Sanitize = [ordered]@{
    'https://your-server.example.com' = 'https://your-server.example.com'
    'your-server.example.com'        = 'your-server.example.com'
    'YOUR_163_SMTP_AUTH_CODE'               = 'YOUR_163_SMTP_AUTH_CODE'
    'your-account@163.com'            = 'your-account@163.com'
}
$TextExt = @('.js', '.mjs', '.cjs', '.ts', '.kt', '.kts', '.cs', '.java', '.xml', '.json',
             '.md', '.txt', '.ps1', '.sh', '.html', '.htm', '.css', '.yml', '.yaml',
             '.gradle', '.properties', '.svg', '.tsx', '.jsx', '.bat', '.cmd')

$files = Get-ChildItem -LiteralPath $Root -Recurse -File -Force | Where-Object {
    $rel = [System.IO.Path]::GetRelativePath($Root, $_.FullName).Replace('\', '/')
    $segs = $rel -split '/'
    if ($segs.Count -gt 1) {
        $dirSegs = $segs[0..($segs.Count - 2)]
        foreach ($seg in $dirSegs) { if ($SkipDirs -contains $seg) { return $false } }
    }
    if ($SkipExt -contains $_.Extension.ToLower()) { return $false }
    if ($SkipName -contains $_.Name) { return $false }
    if ($rel -like 'server/data/*') { return $false }
    return $true
}

$total = ($files | Measure-Object Length -Sum).Sum
Write-Host ("待上传 {0} 个文件，共 {1:N1} MB" -f $files.Count, ($total / 1MB))

if ($DryRun) {
    $files | Group-Object { ([System.IO.Path]::GetRelativePath($Root, $_.DirectoryName)).Split('\')[0] } |
        Sort-Object Name | ForEach-Object { "{0,-24} {1,4} 个文件  {2,8:N1} MB" -f $_.Name, $_.Count, (($_.Group | Measure-Object Length -Sum).Sum / 1MB) }
    return
}

$H = @{
    Authorization          = "Bearer $Token"
    Accept                 = 'application/vnd.github+json'
    'X-GitHub-Api-Version' = '2022-11-28'
    'User-Agent'           = 'GitAppStore-Publisher'
}
$Api = 'https://api.github.com'

function Invoke-Gh($Method, $Path, $Body) {
    $uri = if ($Path -like 'http*') { $Path } else { "$Api$Path" }
    for ($try = 1; $try -le 4; $try++) {
        try {
            if ($null -ne $Body) {
                return Invoke-RestMethod -Method $Method -Uri $uri -Headers $H -Body ($Body | ConvertTo-Json -Depth 12 -Compress) -ContentType 'application/json; charset=utf-8'
            }
            return Invoke-RestMethod -Method $Method -Uri $uri -Headers $H
        }
        catch {
            $code = $null
            if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
            if ($try -eq 4) {
                $detail = ''
                try { $detail = [System.IO.StreamReader]::new($_.Exception.Response.GetResponseStream()).ReadToEnd() } catch { }
                throw "GitHub $Method $Path 失败（HTTP $code）：$detail"
            }
            Start-Sleep -Seconds (2 * $try)
        }
    }
}

# 1) 校验身份
$me = Invoke-Gh GET '/user'
Write-Host "已登录：$($me.login)"

# 2) 确保仓库存在，并设置可见性
$repoPath = "/repos/$Owner/$Repo"
$exists = $true
try { $info = Invoke-Gh GET $repoPath } catch { $exists = $false }

if (-not $exists) {
    $body = @{
        name        = $Repo
        description = '开源应用商店 · 网页 / Android / Windows 三端原生 · Material 3 Expressive'
        private     = (-not $Public)
        has_issues  = $true
        has_wiki    = $false
        auto_init   = $false
        license_template = 'apache-2.0'
    }
    $info = Invoke-Gh POST '/user/repos' $body
    Write-Host "已创建仓库：$($info.full_name)"
}
elseif ($Public -and $info.private) {
    $info = Invoke-Gh PATCH $repoPath @{ private = $false }
    Write-Host '已把仓库改为公开'
}

# 3) 逐个文件建 blob
$tree = New-Object System.Collections.Generic.List[object]
$i = 0
foreach ($f in $files) {
    $i++
    $rel = $f.FullName.Substring($Root.Length + 1).Replace('\', '/')
    if ($i % 20 -eq 0) { Write-Host ("  上传中 {0}/{1}" -f $i, $files.Count) }
    $bytes = [System.IO.File]::ReadAllBytes($f.FullName)
    if ($TextExt -contains $f.Extension.ToLower()) {
        $text = [System.Text.Encoding]::UTF8.GetString($bytes)
        $clean = $text
        foreach ($k in $Sanitize.Keys) { $clean = $clean.Replace($k, $Sanitize[$k]) }
        if ($clean -ne $text) { $bytes = [System.Text.Encoding]::UTF8.GetBytes($clean) }
    }
    $b64 = [Convert]::ToBase64String($bytes)
    $blob = Invoke-Gh POST "/repos/$Owner/$Repo/git/blobs" @{ content = $b64; encoding = 'base64' }
    $tree.Add(@{ path = $rel; mode = '100644'; type = 'blob'; sha = $blob.sha })
}

# 4) 建 tree
$newTree = Invoke-Gh POST "/repos/$Owner/$Repo/git/trees" @{ tree = $tree.ToArray() }

# 5) 建 commit（有父提交就带上，空仓库则没有父）
$parent = $null
try {
    $refs = Invoke-Gh GET "/repos/$Owner/$Repo/git/refs/heads/main"
    $parent = $refs.object.sha
} catch { }

$commitBody = @{ message = $Message; tree = $newTree.sha }
if ($parent) { $commitBody.parents = @($parent) }
$commit = Invoke-Gh POST "/repos/$Owner/$Repo/git/commits" $commitBody

# 6) 更新 / 创建 main 分支引用
if ($parent) {
    Invoke-Gh PATCH "/repos/$Owner/$Repo/git/refs/heads/main" @{ sha = $commit.sha; force = $false } | Out-Null
}
else {
    Invoke-Gh POST "/repos/$Owner/$Repo/git/refs" @{ ref = 'refs/heads/main'; sha = $commit.sha } | Out-Null
}

Write-Host ''
Write-Host "完成：https://github.com/$Owner/$Repo"
Write-Host ("提交 {0}，{1} 个文件" -f $commit.sha.Substring(0, 7), $files.Count)
