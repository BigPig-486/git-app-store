# ============================================================================
# Git App-Store · 电脑版（Windows）免安装绿色包构建脚本
#
# 作用：不需要 Visual Studio / NSIS，直接拉取 Electron 运行时，把本项目
#       组装成「解压即用」的绿色版文件夹，并打成一个 zip。
#
# 用法（在 desktop 目录下，PowerShell 执行）：
#   powershell -ExecutionPolicy Bypass -File .\build_windows.ps1
#   powershell -ExecutionPolicy Bypass -File .\build_windows.ps1 -Server https://your-server.example.com
#
# 产物：dist\GitAppStore-<版本>-win-x64.zip
# ============================================================================
param(
  [string]$ElectronVersion = "45.8.3",
  [string]$Server = "",
  [string]$Arch = "x64"
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here

$pkg = Get-Content "package.json" -Raw | ConvertFrom-Json
$version = $pkg.version
$distDir = Join-Path $here "dist"
$stage = Join-Path $distDir "win-unpacked"
$zip = Join-Path $distDir ("GitAppStore-{0}-win-{1}.zip" -f $version, $Arch)

Write-Host "==> 1/5 清理旧产物" -ForegroundColor Cyan
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path $stage | Out-Null

Write-Host "==> 2/5 下载 Electron v$ElectronVersion ($Arch)" -ForegroundColor Cyan
$tmp = Join-Path $env:TEMP ("electron-v{0}-win32-{1}.zip" -f $ElectronVersion, $Arch)
if (-not (Test-Path $tmp)) {
  $url = "https://github.com/electron/electron/releases/download/v{0}/electron-v{0}-win32-{1}.zip" -f $ElectronVersion, $Arch
  Write-Host "    $url"
  curl.exe -L --fail -o $tmp $url
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::ExtractToDirectory($tmp, $stage)

Write-Host "==> 3/5 写入应用代码" -ForegroundColor Cyan
$appDir = Join-Path $stage "resources\app"
New-Item -ItemType Directory -Force -Path $appDir | Out-Null
Copy-Item "main.js","preload.js","package.json","icon.png" $appDir -Force

if ($Server -ne "") {
  $mainPath = Join-Path $appDir "main.js"
  $content = Get-Content $mainPath -Raw
  $content = [regex]::Replace($content, "(SERVER_URL = process\.env\.GAS_SERVER \|\| ')[^']*(')", ('${1}' + $Server + '${2}'))
  Set-Content $mainPath $content -Encoding UTF8
  Write-Host "    服务端地址 -> $Server"
}

Write-Host "==> 4/5 重命名主程序" -ForegroundColor Cyan
$exe = Join-Path $stage "electron.exe"
if (Test-Path $exe) { Move-Item $exe (Join-Path $stage "Git App-Store.exe") -Force }

Write-Host "==> 5/5 压缩为 zip" -ForegroundColor Cyan
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $zip -CompressionLevel Optimal

Write-Host ""
Write-Host "✅ 完成：$zip" -ForegroundColor Green
Write-Host "   解压后双击「Git App-Store.exe」即可运行；不会写入注册表，删除文件夹即卸载。"
