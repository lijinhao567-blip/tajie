# 从 GitHub 恢复开发

## 代码与浏览器试玩

将仓库 clone 到 D 盘，例如 `D:\Desktop\Tajie`。安装或使用已有的 Node.js 18 或更新版本；当前电脑可直接使用 `D:\node.exe`。游戏和规则测试没有 npm 运行依赖，不需要先执行 npm install。

```powershell
Set-Location -LiteralPath 'D:\Desktop\Tajie'
node --test tests/*.test.cjs
node tools/preview.cjs
```

浏览器访问 <http://127.0.0.1:4173/>。如果这个端口已有旧服务，先关闭旧服务再启动。结束服务按 Ctrl+C。

重建单文件离线试玩版：

```powershell
New-Item -ItemType Directory -Force -Path 'outputs' | Out-Null
node tools/package.cjs
```

输出是 `outputs/塔界-美术试玩.html`，可以直接用浏览器打开；outputs 是可再生成的产物，不需要提交进 Git。

## Android 构建环境

当前仓库没有 Gradle Wrapper。需要另行准备 JDK 21、Gradle 8.14.3、Android SDK Platform 36 和 Build Tools 36.0.0。Android Gradle Plugin 为 8.13.0，构建工具首次获取依赖需要联网。缓存、SDK、新下载的工具和临时文件应放在 D 盘。

当前 `tools/build.ps1` 仍为原电脑环境配置，固定读取 C 盘已有 JDK、SDK、Gradle 和依赖缓存。原电脑这些工具还在时，可以执行该脚本；默认离线，`-Online` 开启下载依赖。换电脑后不要直接照搬这些 C 盘路径。

下面是换电脑后使用 D 盘工具直接构建的例子。先安装工具到这些路径，或将例子中的路径改成你实际安装的位置：

```powershell
Set-Location -LiteralPath 'D:\Desktop\Tajie'
$taskRoot = (Get-Location).Path
$env:JAVA_HOME = 'D:\Tools\jdk-21'
$env:ANDROID_HOME = 'D:\Android\Sdk'
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:GRADLE_USER_HOME = Join-Path $taskRoot 'work\gradle'
$env:ANDROID_USER_HOME = Join-Path $taskRoot 'work\android'
$env:ANDROID_EMULATOR_HOME = Join-Path $taskRoot 'work\android\emulator'
$env:ANDROID_AVD_HOME = Join-Path $taskRoot 'work\android\avd'
$env:TEMP = Join-Path $taskRoot 'work\tmp'
$env:TMP = $env:TEMP
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
New-Item -ItemType Directory -Force -Path $env:TEMP,$env:GRADLE_USER_HOME,$env:ANDROID_USER_HOME | Out-Null
```

先将单独保存的开发签名复制回 `work/tajie-dev.keystore`。然后运行：

```powershell
& 'D:\Tools\gradle-8.14.3\bin\gradle.bat' --no-daemon --max-workers=2 "-Djava.io.tmpdir=$env:TEMP" --project-cache-dir (Join-Path $taskRoot 'work\project-cache') :app:assembleDebug
```

此命令允许下载依赖。APK 输出位置为 `app/build/outputs/apk/debug/app-debug.apk`。本机有效的 `local.properties` 可以保留；换电脑从仓库 clone 后默认没有此文件，Gradle 将使用配置的 ANDROID_HOME。首次构建完成且缓存齐全后，可按需加 `--offline`。

以上是恢复环境说明，本次本地整理没有在全新电脑下载工具或验证全新环境构建。

## 开发签名必须单独保存

现用签名源文件：`work/tajie-dev.keystore`。本次整理另复制了一份到项目目录之外：`D:\Desktop\Tajie-private-backup\tajie-dev.keystore`。该目录不会因普通的项目文件提交而上传；密钥的 hash 核对结果记录在 `docs/github-upload-audit.json`。

这只是开发用密钥；原工程的 `app/build.gradle` 和 `tools/build.ps1` 含它的开发口令。正式发行前应另外设计正式签名与口令管理。不要把正式发行密钥或正式密码提交到仓库。

丢失原密钥仍可以继续写代码和生成新签名 APK，但通常无法覆盖安装手机上旧签名的版本，可能需要卸载旧应用并丢失其本地进度。恢复时优先使用备份的原密钥。

如果确实丢失原密钥，明确接受更换签名后才生成新开发密钥：

```powershell
& "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore (Join-Path $taskRoot 'work\tajie-dev.keystore') -storepass tajie-dev-only -keypass tajie-dev-only -alias tajie -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Tajie Development'
```

## 浏览器自动化检查

`tools/check-*.cjs` 是原电脑用于验收的 Playwright 脚本，包含 Chrome 或工程的本机绝对路径。换电脑运行这些附加检查前，需要单独安装 Playwright、准备浏览器并调整其中的路径。它们不是游戏试玩、规则测试或 APK 本身的运行依赖。

## 恢复范围

仓库包含代码、游戏运行资源、原画、设计文档、测试和构建配置。SDK、JDK、Gradle、依赖缓存、生成的 APK/试玩 HTML、签名密钥和玩家存档不在源码恢复范围内，需要重新准备或使用单独备份。
