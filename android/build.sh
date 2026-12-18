#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sign="${IPTV_SIGNING_DIR:-$HOME/.local/share/ivory37-signing}"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage"/{classes,dex,res/drawable,assets}
cp docs/512.png "$stage/res/drawable/iptv.png"
cp -R docs/. "$stage/assets/"
echo '#install,#catalogInstall{display:none!important}' >> "$stage/assets/style.css"
sed -i '/navigator.serviceWorker.register/d' "$stage/assets/extra.js"
java -jar "$ECJ_JAR" -8 -proc:none -encoding UTF-8 -classpath "$ANDROID_JAR" -d "$stage/classes" android/Player.java
"$BUILD_TOOLS/d8" --min-api 24 --lib "$ANDROID_JAR" --output "$stage/dex" "$stage"/classes/com/ivory37/iptv/*.class
"$BUILD_TOOLS/aapt" package -f -M android/AndroidManifest.xml -S "$stage/res" -A "$stage/assets" -I "$ANDROID_JAR" -F "$stage/base.apk"
(cd "$stage/dex" && "$BUILD_TOOLS/aapt" add ../base.apk classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 "$stage/base.apk" "$stage/aligned.apk"
out=descargas/Ivory37-IPTV-1.0.22.apk
"$BUILD_TOOLS/apksigner" sign --ks "$sign/iptv.p12" --ks-pass "file:$sign/iptv.pass" --out "$out" "$stage/aligned.apk"
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs "$out"
