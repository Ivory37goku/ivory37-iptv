$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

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
    # Contraseña al azar para cada firma nueva; solo se guarda en $passFile, fuera del proyecto.
    $bytes = New-Object byte[] 32
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    $random.GetBytes($bytes)
    $random.Dispose()
    [BitConverter]::ToString($bytes).Replace("-", "") | Set-Content $passFile -NoNewline -Encoding ASCII
    keytool -genkeypair -v -keystore $ksFile -storetype PKCS12 -alias ivory37 -keyalg RSA -keysize 2048 -validity 10000 "-storepass:file" $passFile -dname "CN=Ivory37, OU=IPTV, O=Ivory37, L=Madrid, S=Madrid, C=ES"
}

$stage = Join-Path $env:TEMP ("ivory37-apk-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path "$stage\classes", "$stage\dex", "$stage\res\drawable", "$stage\assets" | Out-Null

try {
    Copy-Item "docs\512.png" "$stage\res\drawable\iptv.png"
    Copy-Item "android\res\drawable\banner.png" "$stage\res\drawable\"
    Copy-Item "docs\*" "$stage\assets\" -Recurse
    Copy-Item "android\assets\*" "$stage\assets\"
    $sources = Get-ChildItem "android\*.java" | Select-Object -ExpandProperty FullName
    Add-Content "$stage\assets\style.css" "#install{display:none!important}"

    if ($env:ECJ_JAR -and (Test-Path $env:ECJ_JAR)) {
        java -jar $env:ECJ_JAR -8 -proc:none -encoding UTF-8 -classpath $androidJar -d "$stage\classes" $sources
    } else {
        javac --release 8 -encoding UTF-8 -classpath $androidJar -d "$stage\classes" $sources
    }

    $classFiles = Get-ChildItem "$stage\classes\com\ivory37\iptv\*.class" | Select-Object -ExpandProperty FullName
    & "$buildTools\d8.bat" --min-api 24 --lib $androidJar --output "$stage\dex" $classFiles
    & "$buildTools\aapt.exe" package -f -M "android\AndroidManifest.xml" -S "$stage\res" -A "$stage\assets" -I $androidJar -F "$stage\base.apk"

    Push-Location "$stage\dex"
    & "$buildTools\aapt.exe" add "..\base.apk" classes.dex
    Pop-Location

    & "$buildTools\zipalign.exe" -f -p 4 "$stage\base.apk" "$stage\aligned.apk"
    $version = ([xml](Get-Content "android\AndroidManifest.xml" -Raw)).manifest.versionName
    $outApk = "descargas\Ivory37-IPTV-$version.apk"
    & "$buildTools\apksigner.bat" sign --ks $ksFile --ks-pass "file:$passFile" --out $outApk "$stage\aligned.apk"
    Write-Host "`nAPK con Wrapper dinámico generado con éxito: $outApk" -ForegroundColor Green
}
finally {
    if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
}
