#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sign="${IPTV_SIGNING_DIR:-$HOME/.local/share/ivory37-signing}"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage"/{classes,dex,res/drawable,assets}
cp docs/512.png "$stage/res/drawable/iptv.png"
cp android/res/drawable/banner.png "$stage/res/drawable/"
cp -R docs/. "$stage/assets/"
cp android/assets/* "$stage/assets/"
echo '#install,#catalogInstall{display:none!important}' >> "$stage/assets/style.css"
sed -i '/navigator.serviceWorker.register/d' "$stage/assets/extra.js"
if [ -n "${ECJ_JAR:-}" ]; then
  java -jar "$ECJ_JAR" -8 -proc:none -encoding UTF-8 -classpath "$ANDROID_JAR" -d "$stage/classes" android/*.java
else
  javac --release 8 -Xlint:-options -encoding UTF-8 -classpath "$ANDROID_JAR" -d "$stage/classes" android/*.java
fi
"$BUILD_TOOLS/d8" --min-api 24 --lib "$ANDROID_JAR" --output "$stage/dex" "$stage"/classes/com/ivory37/iptv/*.class
"$BUILD_TOOLS/aapt" package -f -M android/AndroidManifest.xml -S "$stage/res" -A "$stage/assets" -I "$ANDROID_JAR" -F "$stage/base.apk"
(cd "$stage/dex" && "$BUILD_TOOLS/aapt" add ../base.apk classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 "$stage/base.apk" "$stage/aligned.apk"
version=$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' android/AndroidManifest.xml)
out="${IPTV_OUT:-descargas/Ivory37-IPTV-$version.apk}"
"$BUILD_TOOLS/apksigner" sign --ks "$sign/iptv.p12" --ks-pass "file:$sign/iptv.pass" --out "$out" "$stage/aligned.apk"
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs "$out"
# La ficha que usa la publicación apunta al APK recién firmado, salvo en compilaciones de prueba.
if [ -z "${IPTV_OUT:-}" ]; then
  python3 - "$out" <<'PY'
import hashlib,json,pathlib,sys
apk,card=pathlib.Path(sys.argv[1]),pathlib.Path('app/android.json')
data=json.loads(card.read_text())
data.update(file=apk.name,sha256=hashlib.sha256(apk.read_bytes()).hexdigest())
card.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
PY
fi
