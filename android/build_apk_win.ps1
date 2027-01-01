# Git App-Store · Windows 端 APK 构建（不依赖 Gradle，只用 build-tools + JDK）
# 用法：pwsh -File android\build_apk_win.ps1 -Version 1.1.0 -Server "http://xxx.cpolar.top"
param(
  [string]$Version = '1.1.0',
  [string]$Server = 'https://your-server.example.com',
  [string]$Sdk = 'C:\Android\Sdk',
  [string]$Jdk = 'C:\Android\jdk-17',
  [string]$BuildTools = '34.0.0',
  [string]$Platform = 'android-34'
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$src = Join-Path $here 'app\src\main'
$out = Join-Path $here 'build'
$bt = Join-Path $Sdk "build-tools\$BuildTools"
$ajar = Join-Path $Sdk "platforms\$Platform\android.jar"
$javaExe = Join-Path $Jdk 'bin\java.exe'
$javac = Join-Path $Jdk 'bin\javac.exe'

foreach ($f in @("$bt\aapt2.exe", "$bt\d8.bat", "$bt\zipalign.exe", "$bt\apksigner.bat", $ajar, $javac)) {
  if (-not (Test-Path -LiteralPath $f)) { throw "缺少 $f" }
}
if (Test-Path -LiteralPath $out) { Remove-Item -LiteralPath $out -Recurse -Force }
New-Item -ItemType Directory -Path $out, "$out\gen", "$out\classes", "$out\dex", "$out\java" -Force | Out-Null

Write-Host '==> 1/7 aapt2 compile'
& "$bt\aapt2.exe" compile --dir "$src\res" -o "$out\res.zip"
if ($LASTEXITCODE -ne 0) { throw 'aapt2 compile 失败' }

Write-Host '==> 2/7 aapt2 link'
& "$bt\aapt2.exe" link -o "$out\base.apk" -I $ajar --manifest "$src\AndroidManifest.xml" `
  --java "$out\gen" --min-sdk-version 24 --target-sdk-version 34 `
  --version-code 2 --version-name $Version --auto-add-overlay "$out\res.zip"
if ($LASTEXITCODE -ne 0) { throw 'aapt2 link 失败' }

Write-Host '==> 3/7 javac（注入服务端地址）'
Copy-Item -Path "$src\java\*" -Destination "$out\java" -Recurse -Force
Get-ChildItem -Path "$out\java" -Filter *.java -Recurse | ForEach-Object {
  $t = Get-Content -LiteralPath $_.FullName -Raw -Encoding UTF8
  $t2 = [regex]::Replace($t, '(SERVER_URL\s*=\s*")[^"]*(")', ('${1}' + $Server + '${2}'))
  if ($t2 -ne $t) { Set-Content -LiteralPath $_.FullName -Value $t2 -Encoding UTF8 -NoNewline; Write-Host "    地址 -> $Server ($($_.Name))" }
}
$sources = @(Get-ChildItem -Path "$out\java", "$out\gen" -Filter *.java -Recurse | ForEach-Object { $_.FullName })
$sources | Set-Content -LiteralPath "$out\sources.txt" -Encoding UTF8
& $javac -source 11 -target 11 -nowarn -encoding UTF-8 -classpath $ajar -d "$out\classes" "@$out\sources.txt" 2>&1 | Tee-Object -FilePath "$out\javac.log" | Select-Object -Last 12
if ($LASTEXITCODE -ne 0) { throw 'javac 失败，见 javac.log' }

Write-Host '==> 4/7 d8'
Get-ChildItem -Path "$out\classes" -Filter *.class -Recurse | ForEach-Object { $_.FullName } | Set-Content -LiteralPath "$out\classes.txt" -Encoding UTF8
& "$bt\d8.bat" --min-api 24 --lib $ajar --output "$out\dex" "@$out\classes.txt"
if ($LASTEXITCODE -ne 0) { throw 'd8 失败' }

Write-Host '==> 5/7 打包 classes.dex'
Copy-Item -LiteralPath "$out\base.apk" -Destination "$out\unsigned.apk" -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open("$out\unsigned.apk", 'Update')
$entry = $zip.CreateEntry('classes.dex', [System.IO.Compression.CompressionLevel]::Optimal)
$es = $entry.Open()
$bytes = [System.IO.File]::ReadAllBytes("$out\dex\classes.dex")
$es.Write($bytes, 0, $bytes.Length)
$es.Dispose(); $zip.Dispose()

Write-Host '==> 6/7 zipalign'
& "$bt\zipalign.exe" -f -p 4 "$out\unsigned.apk" "$out\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw 'zipalign 失败' }

Write-Host '==> 7/7 签名'
$ks = Join-Path $here 'release.keystore'
if (-not (Test-Path -LiteralPath $ks)) {
  & (Join-Path $Jdk 'bin\keytool.exe') -genkeypair -v -keystore $ks -storepass gitappstore -keypass gitappstore `
    -alias gitappstore -keyalg RSA -keysize 2048 -validity 10950 -dname "CN=Git App-Store, O=GitAppStore, C=CN" | Out-Null
}
$apk = "$out\GitAppStore-$Version.apk"
& "$bt\apksigner.bat" sign --ks $ks --ks-pass pass:gitappstore --key-pass pass:gitappstore `
  --min-sdk-version 24 --v1-signing-enabled true --v2-signing-enabled true --out $apk "$out\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw 'apksigner 失败' }
Write-Host "✅ 产物：$apk"
Get-Item -LiteralPath $apk | Select-Object Name, Length
