# Git App-Store Windows 安装脚本（由安装包解压后自动执行，中途不弹任何自定义界面）
param([string]$TargetDir = '')

$ErrorActionPreference = 'SilentlyContinue'
$Version = '1.3.0'

if ([string]::IsNullOrWhiteSpace($TargetDir)) {
    $TargetDir = Join-Path $env:LOCALAPPDATA 'Programs\GitAppStore'
}

# 1) 结束正在运行的旧版本，避免文件占用
Get-Process -Name 'GitAppStore' | Stop-Process -Force
Start-Sleep -Milliseconds 600

# 2) 复制主程序
New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null
$srcExe = Join-Path $PSScriptRoot 'GitAppStore.exe'
$dstExe = Join-Path $TargetDir 'GitAppStore.exe'
Copy-Item -LiteralPath $srcExe -Destination $dstExe -Force

$srcUn = Join-Path $PSScriptRoot 'uninstall.ps1'
if (Test-Path -LiteralPath $srcUn) {
    Copy-Item -LiteralPath $srcUn -Destination (Join-Path $TargetDir 'uninstall.ps1') -Force
}

# 3) 开始菜单 / 桌面快捷方式
$ws = New-Object -ComObject WScript.Shell
$programs = [Environment]::GetFolderPath('Programs')
$desktop = [Environment]::GetFolderPath('Desktop')
foreach ($dir in @($programs, $desktop)) {
    if ([string]::IsNullOrWhiteSpace($dir)) { continue }
    $lnk = Join-Path $dir 'Git App-Store.lnk'
    $sc = $ws.CreateShortcut($lnk)
    $sc.TargetPath = $dstExe
    $sc.WorkingDirectory = $TargetDir
    $sc.IconLocation = $dstExe
    $sc.Description = 'Git App-Store'
    $sc.Save()
}

# 4) 写入卸载信息（控制面板可见）
$regKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\GitAppStore'
New-Item -Path $regKey -Force | Out-Null
Set-ItemProperty -Path $regKey -Name 'DisplayName' -Value 'Git App-Store'
Set-ItemProperty -Path $regKey -Name 'DisplayVersion' -Value $Version
Set-ItemProperty -Path $regKey -Name 'Publisher' -Value 'Git App-Store'
Set-ItemProperty -Path $regKey -Name 'DisplayIcon' -Value $dstExe
Set-ItemProperty -Path $regKey -Name 'InstallLocation' -Value $TargetDir
Set-ItemProperty -Path $regKey -Name 'UninstallString' -Value ('powershell.exe -NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $TargetDir 'uninstall.ps1') + '"')
Set-ItemProperty -Path $regKey -Name 'NoModify' -Value 1 -Type DWord
Set-ItemProperty -Path $regKey -Name 'NoRepair' -Value 1 -Type DWord

# 5) 安装完成直接启动
Start-Process -FilePath $dstExe
