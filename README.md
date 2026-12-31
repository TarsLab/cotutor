# cotutor

家里的 AI 老师团，和家长一起教。课本放在家庭电脑上，孩子用平板就能翻书、写字，听已装好的朗读。自学不用百炼 Key，在可信的家庭网络里可以直接用 HTTP。开启 AI 老师后，孩子还能和数学、语文、英语老师对话。

孩子拍的作业、课本或一堂小课堂铺在页上,老师一句句地讲,讲到哪句就在页上圈、盖、写。学完家长打星、记账,记进日记(普通 markdown,想用 Obsidian 看也行)。

面向中国大陆小学，当前提供二年级教学包。我们希望每位老师都精通课本，也了解自己的学生，详见[产品定位](docs/产品定位.md)。

## 五分钟用起来

**让 AI 助手帮你装:** 把这句话发给能在电脑上跑命令的 AI 助手(WorkBuddy、Claude Code、Codex 这类),它会一步步带你做。不用输网址:安装说明跟着 npm 包走,和装上的版本对得上。自学无需开通百炼。

```text
帮我在这台电脑上装 cotutor:先跑 npx cotutor@latest guide,照它说的一步步做。没有 Node 就先告诉我
```

网页版的聊天机器人跑不了命令,换这句,它会一次告诉你一步:

```text
请阅读 https://cdn.jsdelivr.net/npm/cotutor@latest/INSTALL.md ,一步一步带我在这台电脑上安装 cotutor
```

**自己装**需要一台电脑和 [Node.js](https://nodejs.org) ≥ 22.18（装 LTS 版）。准备一份自己的教材 PDF，分块包和讲稿都不含教材原件。

一行装好(会查 Node 的版本、连不上 npm 就用国内镜像;不用 sudo、不改系统设置)。最后那三个是孩子的短名(小写字母,不用真名)、称呼、年级,不写就只装程序:

```sh
# Mac(终端里)
curl -fsSL https://cdn.jsdelivr.net/npm/cotutor@latest/install.sh | sh -s -- ming 小明 2
```

```powershell
# Windows(PowerShell 里;这行长一点:jsDelivr 不说文件是什么编码,要自己按 UTF-8 解开,不然中文是乱码)
& ([scriptblock]::Create([Text.Encoding]::UTF8.GetString((iwr -useb https://cdn.jsdelivr.net/npm/cotutor@latest/install.ps1).Content))) ming 小明 2
```

连不上 jsDelivr 就从 GitHub 取:

```sh
curl -fsSL https://raw.githubusercontent.com/TarsLab/cotutor/main/install.sh | sh -s -- ming 小明 2
```

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/TarsLab/cotutor/main/install.ps1))) ming 小明 2
```

也可以一条条自己来:

```sh
npm i -g cotutor
cotutor init ming --name 小明 --grade 2     # 建孩子的 cotutor 文件夹 ~/cotutor/ming/ 和旁边的笔记文件夹 ~/cotutor/ming-vault/
cotutor service install                    # 装成这台电脑的后台服务,第一次装会打开家长端
```

Windows 的 PowerShell 缺省禁止运行脚本,报这个错时把 `npm`、`cotutor` 写成 `npm.cmd`、`cotutor.cmd`,不用改系统设置;下面的命令都一样。

装好以后服务一直在后台跑,登录电脑自己起来。以后要打开家长端,点菜单栏(任务栏)的 cotutor 图标,或跑 `cotutor open`。

## 放好第一本课本

1. **选年级。** 在家庭电脑打开家长端「首页」。安装时已经填过年级就直接点「去放课本」。
2. **放课本。** 点「传课本」，选自己的 PDF。现在能直接识别统编版语文二年级下册和人教版数学二年级下册的指定原件。核对册名后点「确认入册」。同名的不同版本、重新扫描或编辑过的 PDF 可能不匹配，可在「待整理」点「交给助手」。改文件名不能让原件匹配。
3. **扫码打开。** 详情里如果有「摆到孩子首页」，点一下就能保留上册，另放下册预习。点「回首页扫码」，让平板和电脑连同一个家庭 Wi-Fi，扫「孩子的平板」打开，点学科和封面就能翻书、写字。HTTP 传输未加密，只在可信的家庭网络使用。服务已用 HTTPS 的家庭继续用 HTTPS，按 [iPad 与 iPhone](docs/iPad与iPhone.md) 设置证书。

**想按课学或听朗读**，回到家长端「课本」，打开这本书查看分块和讲稿。可从书架「导入分块包」，或在详情点「从会员获取」，按本册权益下载。语文看「已审配音」，数学看「随稿录音」。只播放已收录的内容。没有匹配原件时，需要先准备教材，会员资源不能代替 PDF。

**检查安装**用 `cotutor doctor`，`cotutor doctor --fix` 可自动修复部分问题。没有百炼 Key 或证书也能通过普通体检。

## 可选的 AI 老师

在家庭电脑上打开家长端「首页 → 开启 AI 老师」，填百炼按量付费的 API Key 和业务空间 ID，保存前会先试连。控制台选北京地域，Token Plan 的 `sk-sp-` 不适用。参见[获取与配置 API Key](https://help.aliyun.com/zh/model-studio/get-api-key)、[首次调用千问 API](https://help.aliyun.com/zh/model-studio/first-api-call-to-qwen)。`cotutor doctor --live` 会实际检查老师连接，未配置时会报缺少凭据。

平板上要按住说话，还需按 [iPad 与 iPhone](docs/iPad与iPhone.md) 配好 HTTPS 并信任家庭电脑的根证书。想让老师更了解孩子，可以在笔记文件夹（`~/cotutor/<孩子>-vault/`）的 `孩子.md` 里写下喜欢什么、要避开什么。

想先试一试，可以运行 `cotutor serve --sandbox`，用试用 workspace 打开孩子端。试用中的对话和写入留在试用目录，调用老师照常计费。

## 三个页面

用普通 HTTP 时，其他设备只能打开孩子端。请在家庭电脑上运行 `cotutor open` 打开家长端，从那里进入工作台。想在手机上看记录，先[设置 HTTPS](docs/iPad与iPhone.md)，建议在家庭电脑上运行 `cotutor pin` 给家长端和工作台设密码。未设密码时，其他设备可以通过 HTTPS 打开这两个页面，但查看笔记、管理家长课件、会员操作和修改百炼 Key 仍限本机。详见[访问锁](docs/日常使用.md#访问锁)。

- **孩子端 `/`**:首页一位老师一页，上面是一扇纸雕小景，下面摆着册、其他活动和小课堂。点右上角的页签或横着翻就能换老师，点老师能接着学、给他换样子、换站哪边。当天再点挂着书签的册，会回到离开时的那一页。点进照片册就停在末页白纸，可以拍照或直接开口。课本和小课堂也直接铺页。开启 AI 老师后，孩子交图或开口时，老师一句句地讲，问完等他回答;孩子按住说话,用 Apple Pencil 在页上写,写完停一会儿老师就看。孩子永远看不到工具、报错、评判。
- **家长端 `/parent`**:「首页」排孩子的首页、扫码、给老师换头像和声音;「记录」按天看讲稿和录像、打星、记账,写进笔记的每一行都能撤回;「课本」可以传教材 PDF、确认入册或交给编程助手整理、按课看进度和报告；「设置」里可以生成诊断信息，也可以进「会员内容」登录家庭会员，给当前孩子下载小课堂和练习册。
- **工作台 `/dev`**:给有技术背景的家长与开发者。和任何一位老师说话、看一轮的原文,改老师怎么带,加新老师。

也可以让编程助手帮你管:在孩子的 cotutor 文件夹(`~/cotutor/<孩子>/`)里打开 Claude Code 或 Codex,带的技能直接能用。`cotutor-tune` 调老师的口气和规矩,`cotutor-analyze` 分析某次对话为什么那样答,`cotutor-workbook-chinese`、`cotutor-workbook-math`、`cotutor-workbook-english` 照教材出一册语文、数学、英语练习册。课本放好后即可打开。家长可以在「课本」导入分块包，或按教材指纹从已配置的社区或会员服务获取。制作工具与技能由独立项目 `textbook-zone` 提供。

## 家庭会员内测

受邀家长在电脑上运行 `cotutor member login`，或从家长端「设置 → 会员内容」登录。浏览器中输入内测用户名和密码，核对电脑名称和核对码，批准后回到发起登录的页面或终端。请勿将密码粘贴到命令行。浏览器没有自动打开时，复制终端里的短时链接打开。

`cotutor member status` 查看状态，`cotutor member list` 查看适合当前孩子的内容，`cotutor member pull 火车观察站` 下载示例课。家长端和命令行共用一次登录，每户最多同时登录两台电脑。用 `cotutor member logout` 退出这台电脑，已安装的内容仍能使用。

每户在最近 24 小时内最多换机 3 次，最近 30 天内最多 10 次。退出登录后仍会记住常用电脑，在仍绑定的电脑上重新登录不计换机次数。更换电脑前可在确认页查看剩余次数。

## 遇到问题

先看家长端「首页」的设置进度和提示。还解决不了,到家长端「设置」点「生成诊断信息」(或在电脑上跑 `cotutor report`),看一遍再复制,到 [GitHub Issues](https://github.com/TarsLab/cotutor/issues) 反馈,或者贴给帮你的 AI 助手。里面没有孩子的对话、照片、录音、档案和 key,名字和 IP 已经抹掉。

## 数据与升级

孩子的记录在两个文件夹里,都要留着:cotutor 文件夹 `~/cotutor/<孩子>/`(配置、老师、对话、账本、照片)和笔记文件夹 `~/cotutor/<孩子>-vault/`(档案、记忆、日记)。服务开着时每天自动备份一份到旁边的 `.backups/<孩子>/`,录音不在备份里。

有新版本时,菜单栏(任务栏)图标和家长端「首页」顶部会说。后台服务每天问一次 npm(只发一个普通请求,不带孩子或使用的任何信息);不会自动升级,因为要重启服务,孩子可能正在上课。不想让它问:在 `~/.config/cotutor/update.json` 写 `{"off": true}`。

升级挑孩子不用的时候,一条命令(Windows 上写成 `cotutor.cmd update`):

```sh
cotutor update
```

它换上新程序,把每个孩子没改过的出厂老师、activity、主题与技能更新掉,再重起服务和图标;你改过的保留。孩子正在通话时它不动。每个版本改了什么见 [更新说明](CHANGELOG.md)。

## 想了解更多

| 想知道 | 看 |
|---|---|
| 平板怎么装证书、加到主屏幕、常见毛病 | [iPad 与 iPhone](docs/iPad与iPhone.md) |
| 后台服务与图标、地址与端口、备份与恢复、升级的细节、试用不进孩子的记录 | [日常使用](docs/日常使用.md) |
| 老师是哪些文件、加一位老师、换头像、年级教学包、用哪个模型、key 放哪 | [老师与配置](docs/老师与配置.md) |
| 笔记文件夹里放什么、怎么用自己的 Obsidian 库 | [obsidian 仓库设计](docs/obsidian仓库设计.md) |
| 改老师怎么带、写 activity | [写提示词](docs/写提示词.md)、[词表](docs/词表.md) |
| 首页怎样列出册、小课堂和听写 | [首页与听写](docs/dev/首页与听写.md) |
| 做别的年级的教学包 | [年级教学包](docs/年级教学包.md) |

## 卸载

孩子的 cotutor 文件夹(`~/cotutor/<孩子>/`)、笔记文件夹(`~/cotutor/<孩子>-vault/`)和备份(`~/cotutor/.backups/`)是家里的记录,删了找不回来,卸载程序不会碰它们;真不要了自己删。

```sh
cotutor service uninstall --workspace ~/cotutor/<孩子>   # 每个孩子一次;最后一个卸掉时,菜单栏(任务栏)图标也一起卸
npm rm -g cotutor
```

还留在电脑上的,不要了可以删:

- `~/.config/cotutor/`:百炼的 key、证书、家长端密码、几项设置
- 日志:Mac 在 `~/Library/Logs/cotutor/`,Windows 在 `%LOCALAPPDATA%\cotutor\`(里面还有图标的文件),Linux 在 `~/.local/state/cotutor/`;Mac 的图标文件在 `~/Library/Application Support/cotutor/`
- 签证书时装的根证书:跑 `mkcert -uninstall` 从这台电脑的信任里拿掉,再删 `mkcert -CAROOT` 说的那个目录
- 平板上:设置 › 通用 › VPN 与设备管理里删掉那个描述文件,主屏幕上的图标长按删掉
- Windows 防火墙里给 Node.js 开的「允许」:Windows 安全中心 › 防火墙和网络保护 › 允许应用通过防火墙,别的程序也用 Node.js 时留着

## 开发

```sh
pnpm i
pnpm typecheck
pnpm test
node bin/cotutor.js --help        # 仓库内直跑 src,Node ≥ 22.18
pnpm build
pnpm build:stage                 # build 清空 dist 后重建舞台
pnpm smoke                      # 检查待发布内容
node bin/cotutor.js serve --sandbox   # 在试用 workspace 验收页面
```

开发约定与分模块验证见 [AGENTS.md](AGENTS.md) 和 [CONTRIBUTING.md](CONTRIBUTING.md);根目录的 [INSTALL.md](INSTALL.md) 给替家长安装的 AI 助手看。

也能当库用:

```ts
import { CotutorConfigSchema, cotutorJsonSchema } from 'cotutor/schema';  // 契约(zod)与 JSON Schema
import { deriveKidView, parseSections } from 'cotutor/lib';               // 转录、孩子视图、账本等纯函数
import { loadWorkspace } from 'cotutor/workspace';                        // 解析链 + 校验
```

## 许可

cotutor 按 Apache-2.0 加附加条件授权,全文见 [LICENSE](LICENSE)。白话说:

- 家里自己用、自己改都行,几个孩子几个 workspace 都算自己家。
- 替别的家庭或别人运营 cotutor(收不收钱都算),要先拿到书面许可。
- 家长端页脚和工作台的 cotutor 标记不能去掉(自己家用也一样);主题、老师的名字与头像、标题照常改。

这段只是说明,以 LICENSE 原文为准。要许可或商业授权,到仓库开 issue。
