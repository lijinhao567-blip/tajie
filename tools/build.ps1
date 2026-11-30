param([switch]$Online)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$env:TEMP = Join-Path $taskRoot 'work\tmp'
$env:TMP = $env:TEMP
$env:GRADLE_USER_HOME = Join-Path $taskRoot 'work\gradle'
$env:ANDROID_USER_HOME = Join-Path $taskRoot 'work\android'
$env:ANDROID_EMULATOR_HOME = Join-Path $taskRoot 'work\android\emulator'
$env:ANDROID_AVD_HOME = Join-Path $taskRoot 'work\android\avd'
$env:JAVA_HOME = 'C:\Users\lenovo\.codex\android-tools\jdk-21'
$env:ANDROID_HOME = 'C:\Users\lenovo\.codex\android-tools\sdk'
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
New-Item -ItemType Directory -Force -Path $env:TEMP,$env:GRADLE_USER_HOME,$env:ANDROID_USER_HOME,(Join-Path $taskRoot 'outputs') | Out-Null
$key = Join-Path $taskRoot 'work\tajie-dev.keystore'
if (!(Test-Path -LiteralPath $key)) {
    & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore $key -storepass tajie-dev-only -keypass tajie-dev-only -alias tajie -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Tajie Development'
    if ($LASTEXITCODE -ne 0) { throw '签名密钥创建失败' }
}
$cacheSource = 'C:\Users\lenovo\.gradle\caches\modules-2'
$cacheTarget = Join-Path $env:GRADLE_USER_HOME 'caches\modules-2'
if (!(Test-Path (Join-Path $cacheTarget 'metadata-2.107'))) {
    & robocopy $cacheSource $cacheTarget /E /XF '*.lock' /NFL /NDL /NJH /NJS /R:0 /W:0 | Out-Null
    if ($LASTEXITCODE -ge 8) { throw '无法复制已有构建依赖' }
}
$gradle = 'C:\Users\lenovo\.gradle\wrapper\dists\gradle-8.14.3-all\10utluxaxniiv4wxiphsi49nj\gradle-8.14.3\bin\gradle.bat'
$buildArgs = @('--no-daemon','--max-workers=2',"-Djava.io.tmpdir=$env:TEMP",'-p',$taskRoot,'--project-cache-dir',(Join-Path $taskRoot 'work\project-cache'),':app:assembleDebug')
if (!$Online) { $buildArgs += '--offline' }
& $gradle @buildArgs
if ($LASTEXITCODE -ne 0) { throw 'APK 构建失败' }
$apk = Join-Path $taskRoot 'outputs\塔界-v0.2.0.apk'
Copy-Item -LiteralPath (Join-Path $taskRoot 'app\build\outputs\apk\debug\app-debug.apk') -Destination $apk -Force
& "$env:ANDROID_HOME\build-tools\36.0.0\apksigner.bat" verify --verbose $apk
if ($LASTEXITCODE -ne 0) { throw 'APK 签名验证失败' }
Get-FileHash -LiteralPath $apk -Algorithm SHA256

