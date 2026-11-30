# 从本地上传《塔界》到 GitHub

本教程针对 2026-11-29 检查的工程：`D:\Desktop\Tajie`。已有 Git 仓库，当前分支为 `feat/tajie-v1`，尚无提交、暂存文件或远程仓库。本次整理只修改本地文件，没有创建 GitHub 仓库、提交或上传。

## 一、哪些文件会上传

| 内容 | 路径 | 处理 |
| --- | --- | --- |
| Android 工程、游戏代码与运行素材 | `app/src/`、Gradle 配置 | 上传 |
| 原画与原始素材 | `art-source/` | 上传，方便后续继续修改美术 |
| 测试与开发工具 | `tests/`、`tools/`、`package.json` | 上传 |
| 设计、制作、恢复说明 | `docs/`、根目录 Markdown | 上传 |
| 忽略规则与换行规则 | `.gitignore`、`.gitattributes` | 上传 |
| 临时文件、依赖缓存、本地工具 | `work/`、`.gradle/`、`node_modules/` | 忽略，可以重建 |
| APK、离线试玩大文件与构建输出 | `outputs/`、各级 `build/` | 忽略；以后可按需作为 Release 附件发布 |
| 本机 SDK 路径 | `local.properties` | 忽略，换电脑重新配置 |
| 签名密钥、环境密钥 | `*.keystore`、`*.jks`、`.env` 等 | 忽略，单独备份 |

本次候选上传内容约 153 MiB，最大单文件约 2.67 MiB。图片保留原文件，不需要为了这次上传缩图或转换格式。精确数量与大小见 `docs/github-upload-audit.json`。

Git 只会推送已提交的文件，`.gitignore` 用来避免把上述缓存和密钥加入提交。不要使用 `git add -f` 绕过忽略规则。

## 二、在网页上创建空仓库

1. 登录你准备存放项目的 GitHub 账号。
2. 打开 <https://github.com/new>。
3. Owner 选择你自己的账号；Repository name 填 `tajie`。
4. 建议选择 **Private**（私有）。
5. **不要预先添加 README、.gitignore 或 License**，本地已经有文件。
6. 点击 **Create repository**。
7. 在新仓库页面选择 HTTPS，复制仓库地址。形如 `https://github.com/你的用户名/tajie.git`。

这里是在网页创建空仓库，下一步才上传本地内容。不要用网页的 Upload files 逐个上传，也不要把整个工程压成一个 ZIP 当作源码提交。

## 三、打开 PowerShell 并进入工程

在开始菜单搜索 PowerShell 并打开，逐段执行下面命令。每段成功后再执行下一段；遇到报错先停下，不要跳到 push。

```powershell
Set-Location -LiteralPath 'D:\Desktop\Tajie'
git --version
git status --short
```

这台电脑已安装 Git，不必为了首次上传再安装 GitHub Desktop。本项目已经初始化，不需要再执行 `git init`。

## 四、设置提交署名

下面两条会让你输入名字与邮箱，只作用于当前项目，不改其他项目。邮箱可以使用 GitHub Settings → Emails 页面提供的 noreply 邮箱。

```powershell
$commitName = Read-Host '输入提交署名（昵称即可）'
$commitEmail = Read-Host '输入 GitHub 邮箱或 noreply 邮箱'
git config --local user.name "$commitName"
git config --local user.email "$commitEmail"
```

提交署名不是 GitHub 登录，也不是密码。不要在这里输入密码或 token。

## 五、检查并创建首次提交

先查看即将加入的文件：

```powershell
git add --dry-run .
```

列表应包含 `app/src`、`art-source`、`docs`、`tests`、`tools` 等，不应包含 `work`、`outputs`、`app/build`、`local.properties` 或签名密钥。

确认后执行：

```powershell
git add .
git diff --cached --stat
git commit -m "Initial import of Tajie v0.2.0"
git branch -M main
```

`commit` 只是生成本地版本，还没传到 GitHub。最后一条将当前初始分支统一命名为 `main`。

如果再次执行时显示 nothing to commit，说明没有新增改动，不需要重复创建相同提交。

## 六、连接远程仓库

运行第一条后，粘贴第二步从 GitHub 复制的 HTTPS 地址并按回车：

```powershell
$repoUrl = Read-Host '粘贴刚创建的 GitHub 仓库 HTTPS 地址'
git remote add origin "$repoUrl"
git remote -v
```

输出中的 fetch 和 push 应指向你刚创建的仓库。当前项目检查时没有远程仓库；如果提示 `remote origin already exists`，先运行 `git remote -v` 检查，不要盲目删除或覆盖远程。

## 七、上传并登录 GitHub

这台电脑已安装旧命名的 Git Credential Manager Core（`manager-core`）。下面仅对本次 push 使用它，让认证交给登录界面处理，不修改系统的全局 Git 设置：

```powershell
git -c credential.helper= -c credential.helper=manager-core push -u origin main
```

首次可能出现浏览器或登录窗口。登录刚创建仓库的账号，并完成它要求的授权或双重验证。已有有效登录时可能直接上传。认证凭据由系统凭据管理器保存；项目文件仍在 D 盘。不要把账号密码、验证码或 token 发给别人，也不要写进仓库地址。

成功时终端会显示 `main -> main` 等信息。刷新 GitHub 仓库页面，应能看到项目目录和 README。

如果这台电脑旧版认证工具无法完成登录，可以更新 Git Credential Manager，或改用已登录的 GitHub Desktop；下载和临时文件放 D 盘。GitHub 不接受把账号密码直接当作 HTTPS Git 密码。

## 八、验证远程内容，再考虑删除本地

先确认本地提交号和远程 main 相同：

```powershell
git rev-parse HEAD
git -c credential.helper= -c credential.helper=manager-core ls-remote origin refs/heads/main
```

然后在 D 盘另一个尚不存在的文件夹重新下载：

```powershell
git -c credential.helper= -c credential.helper=manager-core clone "$repoUrl" 'D:\Desktop\Tajie-restore-check'
Set-Location -LiteralPath 'D:\Desktop\Tajie-restore-check'
git status --short
node --test tests/*.test.cjs
node tools/preview.cjs
```

若电脑上的 Node 没有加入 PATH，本机可把 `node` 替换为 `& 'D:\node.exe'`。浏览器访问 <http://127.0.0.1:4173/> 试玩，测试服务占用时可以关闭之前那个预览服务后重试。结束预览服务按 Ctrl+C。

确认原画、代码、测试都在，再按 `docs/recovery.md` 核对 Android 构建环境和签名备份。单独的签名备份目前放在 `D:\Desktop\Tajie-private-backup`，也应复制到你自己的安全备份介质；同一块硬盘上的副本不能应对硬盘故障。

不要为了验证恢复而先删除原工程。此教程中的远程提交核对、clone 和恢复验证，需要在真正上传后执行；本次本地整理尚未执行这些远程步骤。

## 九、以后日常使用

继续在本地开发后，先看改动，再提交和上传：

```powershell
Set-Location -LiteralPath 'D:\Desktop\Tajie'
git status --short
git diff
git add .
git commit -m "Describe this change"
git -c credential.helper= -c credential.helper=manager-core push
```

本地目录还在，且没有未处理的本地改动时，更新远程内容：

```powershell
git -c credential.helper= -c credential.helper=manager-core pull --ff-only
```

本地目录已经删除时使用 `clone`，不是 `pull`。未提交或未 push 的工作无法从 GitHub 恢复。手机和浏览器里的游戏进度也不会随源码仓库保存。

## 常见报错

- `Author identity unknown`：回到第四步设置当前项目署名和邮箱。
- `Repository not found` 或 403：检查 HTTPS 地址、当前登录账号是否正确，以及账号对私有仓库的权限。
- `remote origin already exists`：运行 `git remote -v` 检查已经连接的仓库。
- `rejected` / `non-fast-forward`：远程可能预先创建了 README 或已有提交。保留现状检查，不要用 `--force` 覆盖。
- 网络超时：确认电脑能访问 GitHub 后重试同一条 push，不必重新 init 或删除工程。

参考：

- [GitHub 官方：上传本地代码](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)
- [GitHub 官方：Git 凭据与登录](https://docs.github.com/en/get-started/git-basics/caching-your-github-credentials-in-git)
- [GitHub 官方：大文件限制](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)
