#!/usr/bin/env bash
# ============================================================================
# Git App-Store · 安卓 APK 命令行构建（不依赖 Gradle / Android Studio）
# 只用 build-tools（aapt2 / d8 / zipalign / apksigner）+ JDK + android.jar
#
# 用法：
#   ANDROID_SDK=/opt/android-sdk JAVA_HOME=/opt/jdk17 ./build_apk.sh
#   GAS_SERVER=http://your.tunnel ./build_apk.sh     # 覆盖内置服务端地址
# 产物：build/GitAppStore-<version>.apk
# ============================================================================
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_SDK:-${ANDROID_HOME:-}}"
BT_VER="${BUILD_TOOLS:-34.0.0}"
PLATFORM="${PLATFORM:-android-34}"
JAVA_HOME="${JAVA_HOME:-}"
MIN_SDK="${MIN_SDK:-24}"
TARGET_SDK="${TARGET_SDK:-34}"
VERSION="${VERSION:-1.0.0}"
SERVER_URL="${GAS_SERVER:-}"

[ -n "$SDK" ] || { echo "请设置 ANDROID_SDK（需含 build-tools/$BT_VER 与 platforms/$PLATFORM/android.jar）"; exit 1; }
[ -n "$JAVA_HOME" ] && export PATH="$JAVA_HOME/bin:$PATH"
BT="$SDK/build-tools/$BT_VER"
AJAR="$SDK/platforms/$PLATFORM/android.jar"
for f in "$BT/aapt2" "$BT/d8" "$BT/zipalign" "$BT/apksigner" "$AJAR"; do
  [ -e "$f" ] || { echo "缺少 $f"; exit 1; }
done

SRC="$HERE/app/src/main"
OUT="$HERE/build"
rm -rf "$OUT" && mkdir -p "$OUT/res" "$OUT/gen" "$OUT/classes" "$OUT/dex"

echo "==> 1/7 编译资源 (aapt2 compile)"
"$BT/aapt2" compile --dir "$SRC/res" -o "$OUT/res/res.zip"

echo "==> 2/7 生成 R.java 与未签名资源包 (aapt2 link)"
"$BT/aapt2" link \
  -o "$OUT/base.apk" \
  -I "$AJAR" \
  --manifest "$SRC/AndroidManifest.xml" \
  --java "$OUT/gen" \
  --min-sdk-version "$MIN_SDK" \
  --target-sdk-version "$TARGET_SDK" \
  --version-code 1 --version-name "$VERSION" \
  --auto-add-overlay \
  "$OUT/res/res.zip"

echo "==> 3/7 编译 Java"
# 可选：替换服务端地址
JTMP="$OUT/java"
mkdir -p "$JTMP"
cp -r "$SRC/java/." "$JTMP/"
if [ -n "$SERVER_URL" ]; then
  python3 - "$JTMP" "$SERVER_URL" <<'PY'
import sys, pathlib
root, url = sys.argv[1], sys.argv[2]
for p in pathlib.Path(root).rglob('*.java'):
    s = p.read_text(encoding='utf-8')
    import re
    s2 = re.sub(r'(SERVER_URL\s*=\s*)"[^"]*"', lambda m: m.group(1) + '"' + url + '"', s)
    if s2 != s: p.write_text(s2, encoding='utf-8'); print('   服务端地址 ->', url, '(', p.name, ')')
PY
fi
find "$JTMP" "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
javac -source 11 -target 11 -nowarn -encoding UTF-8 \
  -classpath "$AJAR" \
  -d "$OUT/classes" @"$OUT/sources.txt" 2> "$OUT/javac.log" || { tail -20 "$OUT/javac.log"; exit 1; }

echo "==> 4/7 dex (d8)"
find "$OUT/classes" -name '*.class' > "$OUT/classes.txt"
"$BT/d8" --min-api "$MIN_SDK" --lib "$AJAR" --output "$OUT/dex" @"$OUT/classes.txt"

echo "==> 5/7 打包 classes.dex"
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q -X "$OUT/unsigned.apk" classes.dex)

echo "==> 6/7 zipalign"
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

echo "==> 7/7 签名 (apksigner)"
KS="$HERE/release.keystore"
if [ ! -e "$KS" ]; then
  echo "    生成自签名 keystore（仅用于自用分发，可替换为自己的正式签名）"
  keytool -genkeypair -v -keystore "$KS" -storepass gitappstore -keypass gitappstore \
    -alias gitappstore -keyalg RSA -keysize 2048 -validity 10950 \
    -dname "CN=Git App-Store, O=GitAppStore, C=CN" >/dev/null 2>&1
fi
APK="$OUT/GitAppStore-$VERSION.apk"
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:gitappstore --key-pass pass:gitappstore \
  --min-sdk-version "$MIN_SDK" --v1-signing-enabled true --v2-signing-enabled true \
  --out "$APK" "$OUT/aligned.apk"
"$BT/apksigner" verify --print-certs "$APK" | head -3

echo
echo "✅ 产物：$APK"
ls -lh "$APK"
