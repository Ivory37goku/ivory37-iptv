$ErrorActionPreference = "Stop"
Set-Location "C:\Users\IVORY37\Documents\GitHub\ivory37-iptv"

$sdk = $env:ANDROID_HOME
if (-not $sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (-not $sdk) { $sdk = "$env:LOCALAPPDATA\Android\Sdk" }
if (-not (Test-Path $sdk)) { throw "No se encontró el Android SDK en $sdk." }

$androidJar = Get-ChildItem "$sdk\platforms\android-*\android.jar" | Sort-Object Name -Descending | Select-Object -First 1 -ExpandProperty FullName
$buildTools = Get-ChildItem "$sdk\build-tools\*" -Directory | Sort-Object Name -Descending | Select-Object -First 1 -ExpandProperty FullName
if (-not $androidJar -or -not $buildTools) { throw "Faltan platforms o build-tools en $sdk." }

$signDir = if ($env:IPTV_SIGNING_DIR) { $env:IPTV_SIGNING_DIR } else { "$env:LOCALAPPDATA\ivory37-signing" }
New-Item -ItemType Directory -Force -Path $signDir | Out-Null
$ksFile = "$signDir\iptv.p12"
$passFile = "$signDir\iptv.pass"

if (-not (Test-Path $ksFile)) {
    "ivory37pass" | Set-Content $passFile -NoNewline -Encoding ASCII
    keytool -genkeypair -v -keystore $ksFile -storetype PKCS12 -alias ivory37 -keyalg RSA -keysize 2048 -validity 10000 -storepass "ivory37pass" -keypass "ivory37pass" -dname "CN=Ivory37, OU=IPTV, O=Ivory37, L=Madrid, S=Madrid, C=ES"
}

$stage = Join-Path $env:TEMP ("ivory37-apk-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path "$stage\classes", "$stage\dex", "$stage\res\drawable", "$stage\assets" | Out-Null

try {
    Copy-Item "docs\192.png" "$stage\res\drawable\iptv.png"
    Copy-Item "android\wrapper.html" "$stage\assets\index.html"
    Copy-Item "hls.min.js", "mpegts.min.js" "$stage\assets\"

    if ($env:ECJ_JAR -and (Test-Path $env:ECJ_JAR)) {
        java -jar $env:ECJ_JAR -8 -proc:none -encoding UTF-8 -classpath $androidJar -d "$stage\classes" "android\Player.java"
    } else {
        javac --release 8 -encoding UTF-8 -classpath $androidJar -d "$stage\classes" "android\Player.java"
    }

    $classFiles = Get-ChildItem "$stage\classes\com\ivory37\iptv\*.class" | Select-Object -ExpandProperty FullName
    & "$buildTools\d8.bat" --min-api 24 --lib $androidJar --output "$stage\dex" $classFiles
    & "$buildTools\aapt.exe" package -f -M "android\AndroidManifest.xml" -S "$stage\res" -A "$stage\assets" -I $androidJar -F "$stage\base.apk"

    Push-Location "$stage\dex"
    & "$buildTools\aapt.exe" add "..\base.apk" classes.dex
    Pop-Location

    & "$buildTools\zipalign.exe" -f -p 4 "$stage\base.apk" "$stage\aligned.apk"
    $outApk = "Ivory37-IPTV-1.0.0.apk"
    & "$buildTools\apksigner.bat" sign --ks $ksFile --ks-pass "file:$passFile" --out $outApk "$stage\aligned.apk"
    Write-Host "`nAPK con Wrapper dinámico generado con éxito: $outApk" -ForegroundColor Green
}
finally {
    if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
}
