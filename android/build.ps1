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
$ksFile = "$signDir\iptv.p12"
$passFile = "$signDir\iptv.pass"

if (!(Test-Path $ksFile) -or !(Test-Path $passFile)) {
    throw 'Falta la firma original de Ivory37 IPTV.'
}

$stage = Join-Path $env:TEMP ("ivory37-apk-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path "$stage\classes", "$stage\dex", "$stage\res\drawable", "$stage\assets" | Out-Null

try {
    Copy-Item "docs\512.png" "$stage\res\drawable\iptv.png"
    Copy-Item "docs\*" "$stage\assets\"
    Copy-Item "index.html" "$stage\assets\index.html" -Force
    Add-Content "$stage\assets\style.css" "#install{display:none!important}"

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
    $outApk = "descargas\Ivory37-IPTV-1.0.3.apk"
    $candidate = "$stage\signed.apk"
    & "$buildTools\apksigner.bat" sign --ks $ksFile --ks-pass "file:$passFile" --out $candidate "$stage\aligned.apk"
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo firmar el APK.' }
    $signature = & "$buildTools\apksigner.bat" verify --print-certs $candidate
    if ($LASTEXITCODE -ne 0 -or $signature -notcontains 'Signer #1 certificate SHA-256 digest: 16d55c0d7542cabf77bc8c1b37979ec843b969aa9f9ebd127a8931bcfbed1ea3') {
        throw 'El candidato no tiene la firma original de Ivory37 IPTV.'
    }
    Move-Item -LiteralPath $candidate -Destination $outApk -Force
    Write-Host "APK firmado y verificado: $outApk" -ForegroundColor Green
}
finally {
    if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
}
