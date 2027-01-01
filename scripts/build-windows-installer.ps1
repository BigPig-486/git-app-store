# 一键构建 Windows 安装包（单文件 exe）：
#   1) dotnet publish 出自包含单文件主程序（压缩）
#   2) 把主程序 + 安装/卸载脚本打成 zip 负载
#   3) 用 .NET Framework 自带编译器编出安装器外壳（无需额外运行时）
#   4) 外壳 + 负载 + 尾部标记拼接成一个 Setup.exe：双击进度条走完即安装并启动
# 用法： pwsh -File scripts\build-windows-installer.ps1
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$desk = Join-Path $root 'desktop-native'
$dotnet = 'C:\dotnet\dotnet.exe'
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$version = '1.3.0'

$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'

Write-Output '[1/5] 重新生成应用图标'
& (Join-Path $desk 'make-icon.ps1')

Write-Output '[2/5] 发布单文件主程序'
Push-Location $desk
& $dotnet publish GitAppStore.csproj -c Release -r win-x64 --self-contained true `
    -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true `
    -p:EnableCompressionInSingleFile=true -p:DebugType=none -p:DebugSymbols=false -o publish
if ($LASTEXITCODE -ne 0) { throw 'dotnet publish 失败' }
Pop-Location

$exe = Join-Path $desk 'publish\GitAppStore.exe'
if (-not (Test-Path -LiteralPath $exe)) { throw '没有生成 publish\GitAppStore.exe' }

Write-Output '[3/5] 打包负载 zip'
$stage = Join-Path $desk 'installer-stage'
if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path $stage | Out-Null
Copy-Item -LiteralPath $exe -Destination (Join-Path $stage 'GitAppStore.exe') -Force
Copy-Item -LiteralPath (Join-Path $desk 'install.ps1') -Destination (Join-Path $stage 'install.ps1') -Force
Copy-Item -LiteralPath (Join-Path $desk 'uninstall.ps1') -Destination (Join-Path $stage 'uninstall.ps1') -Force

$zip = Join-Path $desk 'installer-stage-payload.zip'
if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip -Force }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip, [System.IO.Compression.CompressionLevel]::Optimal, $false)

Write-Output '[4/5] 编译安装器外壳'
$stub = Join-Path $stage 'stub.exe'
$src = Join-Path $desk 'installer-src\Installer.cs'
& $csc /nologo /target:winexe /optimize+ /out:$stub "/win32icon:$(Join-Path $desk 'icon.ico')" `
    /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll $src
if ($LASTEXITCODE -ne 0) { throw '安装器外壳编译失败' }

Write-Output '[5/5] 拼接单文件安装包'
$setupName = "GitAppStore-$version-Setup.exe"
$setupPath = Join-Path $desk $setupName
if (Test-Path -LiteralPath $setupPath) { Remove-Item -LiteralPath $setupPath -Force }

$stubBytes = [System.IO.File]::ReadAllBytes($stub)
$zipBytes = [System.IO.File]::ReadAllBytes($zip)
$trailer = New-Object System.Collections.Generic.List[byte]
$trailer.AddRange([System.Text.Encoding]::ASCII.GetBytes('GASPKG01'))
$trailer.AddRange([System.BitConverter]::GetBytes([Int64]$zipBytes.Length))

$out = New-Object System.IO.MemoryStream
$out.Write($stubBytes, 0, $stubBytes.Length)
$out.Write($zipBytes, 0, $zipBytes.Length)
$out.Write($trailer.ToArray(), 0, $trailer.Count)
[System.IO.File]::WriteAllBytes($setupPath, $out.ToArray())
$out.Dispose()

$size = [math]::Round((Get-Item -LiteralPath $setupPath).Length / 1MB, 1)
Write-Output ("完成: " + $setupPath + "  " + $size + " MB")
