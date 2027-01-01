# Git App-Store 卸载脚本（控制面板「卸载」会调用它）
$ErrorActionPreference = 'SilentlyContinue'
$TargetDir = $PSScriptRoot
$self = Split-Path -Parent $PSCommandPath

Get-Process -Name 'GitAppStore' | Stop-Process -Force
Start-Sleep -Milliseconds 600

foreach ($dir in @([Environment]::GetFolderPath('Programs'), [Environment]::GetFolderPath('Desktop'))) {
    if ([string]::IsNullOrWhiteSpace($dir)) { continue }
    Remove-Item -LiteralPath (Join-Path $dir 'Git App-Store.lnk') -Force
}

Remove-Item -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\GitAppStore' -Recurse -Force

# 删掉除本脚本外的所有文件，然后让 cmd 在脚本退出后再清空目录
Get-ChildItem -LiteralPath $TargetDir -Force | Where-Object { $_.Name -ne 'uninstall.ps1' } | Remove-Item -Recurse -Force
Start-Process -FilePath 'cmd.exe' -ArgumentList ('/c ping 127.0.0.1 -n 3 >nul & rmdir /s /q "' + $TargetDir + '"') -WindowStyle Hidden
