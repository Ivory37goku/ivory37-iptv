#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sign="${IPTV_SIGNING_DIR:-$HOME/.local/share/ivory37-signing}"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage"/{classes,dex,res/drawable,assets}
cp docs/512.png "$stage/res/drawable/iptv.png"
cp docs/* "$stage/assets/"
cp index.html "$stage/assets/index.html"
echo '#install{display:none!important}' >> "$stage/assets/style.css"
sed -i '/navigator.serviceWorker.register/d' "$stage/assets/extra.js"
java -jar "$ECJ_JAR" -8 -proc:none -encoding UTF-8 -classpath "$ANDROID_JAR" -d "$stage/classes" android/Player.java
"$BUILD_TOOLS/d8" --min-api 24 --lib "$ANDROID_JAR" --output "$stage/dex" "$stage"/classes/com/ivory37/iptv/*.class
"$BUILD_TOOLS/aapt" package -f -M android/AndroidManifest.xml -S "$stage/res" -A "$stage/assets" -I "$ANDROID_JAR" -F "$stage/base.apk"
(cd "$stage/dex" && "$BUILD_TOOLS/aapt" add ../base.apk classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 "$stage/base.apk" "$stage/aligned.apk"
out=descargas/Ivory37-IPTV-1.0.3.apk
[[ -f "$sign/iptv.p12" && -f "$sign/iptv.pass" ]] || { echo 'Falta la firma original de Ivory37 IPTV.' >&2; exit 1; }
"$BUILD_TOOLS/apksigner" sign --ks "$sign/iptv.p12" --ks-pass "file:$sign/iptv.pass" --out "$stage/signed.apk" "$stage/aligned.apk"
"$BUILD_TOOLS/apksigner" verify --print-certs "$stage/signed.apk" | grep -Fx 'Signer #1 certificate SHA-256 digest: 16d55c0d7542cabf77bc8c1b37979ec843b969aa9f9ebd127a8931bcfbed1ea3'
mv "$stage/signed.apk" "$out"
