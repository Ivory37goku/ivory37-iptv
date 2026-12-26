#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:?Indica el SDK de Android}"
: "${DEXLIB_CP:?Indica la ruta de dexlib2 2.5.2 y Guava 31.1-jre separados por dos puntos}"
export PATH="$ANDROID_HOME/build-tools/35.0.0:$PATH"
jar="$ANDROID_HOME/platforms/android-35/android.jar"
echo '2dd03620fa22b913be9972579022ea577b44cf63f559d279e64fcc233747b554  base.apk'|sha256sum -c
unzip -qo base.apk classes3.dex
mkdir -p code out test
javac -cp "$DEXLIB_CP" Patch.java Verify.java
java -cp ".:$DEXLIB_CP" Patch
javac --release 8 -encoding UTF-8 -classpath "$jar" -d code Studio.java Library.java Vault.java Shelf.java
d8 --min-api 23 --lib "$jar" --output out code/com/ivory37/tvapp/*.class
java -cp ".:$DEXLIB_CP" Verify
javac -cp "code:$jar" -d test Test.java
java -cp "code:test:$jar" com.ivory37.tvapp.Test
python3 pack.py
zipalign -f -P 16 4 unsigned.apk aligned.apk
if [[ -n ${KEYSTORE:-} ]]; then
 apksigner sign --ks "$KEYSTORE" --out IVORY37-2.1.0.apk aligned.apk
 apksigner verify --verbose --print-certs IVORY37-2.1.0.apk
fi
