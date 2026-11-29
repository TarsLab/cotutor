# 在家长的电脑上安装 cotutor

这篇写给替家长安装的 AI 助手。cotutor 是家里的 AI 老师团：程序装在家长的电脑上，孩子在平板上用。要开发本仓库，看 `AGENTS.md`。

这篇随 npm 包发：`npx cotutor@latest guide` 打印的就是它，和 npm 上最新的版本对得上。npx 只是临时取来看，第 2 步照样要装；装好以后 `cotutor guide` 还能再看。

- **能跑命令的：** 照下面一步步跑。每步先看「成功」；不符合再看「不成功」。这里没写的 cotutor 命令不要自己编，用法不确定就看那条命令的帮助，如 `cotutor service --help`。写错了的选项、多余的参数，cotutor 会报错（退出码 2）并说是哪里不对，照它改，不要换着写法硬试。
- **不能跑命令的（网页聊天）：** 一次只告诉家长一步，等家长贴回结果再走下一步。
- **【交给家长】的步骤必须停下：** 告诉家长做什么，等家长说做完了再继续。不要替家长做，也不要绕过去。

跟家长说话时用家常话：`slug` 说成「孩子的短名」，workspace 说成「孩子的 cotutor 文件夹」（具体到人：「小明的 cotutor 文件夹」），vault 说成「孩子的笔记文件夹」。

## 不能做

- 不要让家长把百炼的 API Key 贴进对话，对话内容会传到你的厂商那里。家长贴了，提醒他们到百炼控制台换一把。也不要读 `~/.config/cotutor/bailian.json`。
- 不要 `git clone` 本仓库，用 npm 装。
- 不要用 `sudo` 跑 npm。
- 不要跑 `cotutor reset`：它把家长改过的老师换回出厂的。家长明确说要回出厂的才跑。
- 家长指定清理历史时，先用 `cotutor prune <保留的第一天>` 核对数量，停下对应服务后加 `--yes` 执行。试用目录加 `--sandbox`。vault 的日记和记忆保留。
- 不要跑 `cotutor backup restore`，除非家长明确说要恢复。
- 不要删孩子的 cotutor 文件夹（缺省 `~/cotutor/<slug>/`）和笔记文件夹（vault，缺省在旁边的 `~/cotutor/<slug>-vault/`），里面的记录删了找不回来。
- 不要关防火墙，不要改系统安全设置或 PowerShell 执行策略。

## 1. 看环境

```sh
node -v
```

**成功：** `v22.18` 或更高。系统是 macOS、Windows 或 Linux。

**不成功：** 没有 Node 或版本太低：**【交给家长】** 到 https://nodejs.org 装 LTS 版，装完重开终端。Linux 上不要用系统自带的 `apt install nodejs`（Ubuntu 22.04 给的是 12，太旧），照 nodejs.org 上 Linux 的装法来；已经用 nvm、asdf 装了合适版本的不用动。

**已经装过：** 如果 `cotutor doctor --json` 能跑，而且 `root` 不是 `null`，这台电脑已经有孩子的 cotutor 文件夹了。问家长是要升级，还是再加一个孩子。升级看 README 的「数据与升级」，这篇不用接着做。再加一个孩子就接着做，并且从第 4 步起，除 `cotutor cert` 外，每条 cotutor 命令都加 `--workspace ~/cotutor/<slug>`。

## 2. 装程序

```sh
npm i -g cotutor
cotutor --version
```

**成功：** 打印出版本号。

**不成功：**
- 下载慢或超时：加上 `--registry=https://registry.npmmirror.com` 再装一次。
- 报 `EACCES`（没权限）：不要加 `sudo`。跑 `npm config set prefix ~/.npm-global`，把 `~/.npm-global/bin` 加进 PATH，再装一次。
- 找不到 `cotutor`：重开终端再试。Node 是 asdf 装的，跑 `asdf reshim nodejs`。还不行，跑 `npm prefix -g` 看装到了哪，把那个目录下的 `bin`（Windows 上是目录本身）加进 PATH。
- Windows 的 PowerShell 说禁止运行脚本：这篇里所有的 `npm`、`cotutor` 都改用 `npm.cmd`、`cotutor.cmd`。不要改执行策略。
- Windows 的 PowerShell 里 cotutor 的中文成了乱码（中文系统按代码页 936 解）：先在这个终端里跑 `[Console]::OutputEncoding = [Text.Encoding]::UTF8` 再看。只管这个终端，不改系统设置。

## 3. 建孩子的 cotutor 文件夹和笔记文件夹

问家长两件事：
- **称呼：** 问「老师们（语文、数学、英语都算）怎么叫孩子？小名或英文名都行，不要用真名」。一个称呼所有老师共用，用哪个由家长定：有英文名不等于要用英文名，很多孩子的英文名只在英语课上叫。
- **年级：** 1 到 6。

**短名（slug）不用问家长**，你从称呼推：
- 称呼是英文名：转成小写，空格、撇号换成连字符，如 `Tom` → `tom`、`Mary Ann` → `mary-ann`。
- 称呼是中文：写成不带声调的拼音，连在一起，如 `豆豆` → `doudou`、`小明` → `xiaoming`。
- 只能留小写字母、数字、连字符；推不出来就用 `kid`。
- 推好先看 `~/cotutor/<slug>/` 在不在，在就是别的孩子的，加 `-2`、`-3` 直到没有。短名定了就不能改（文件夹、笔记文件夹、后台服务都用它），跑 init 前告诉家长「文件夹会叫 `~/cotutor/<slug>`」。

```sh
cotutor grades --json
cotutor init <slug> --name <称呼> --grade <年级>
```

**成功：** 第一行是「cotutor init →」加文件夹路径，缺省是 `~/cotutor/<slug>/`。cotutor 的输出把家目录写成 `$HOME`（为了不把用户名传出去），`$HOME/cotutor/<slug>` 就是这个文件夹，不是别的地方。重复跑只补缺，已有的文件不动。

**笔记文件夹（vault）：** init 还在旁边建了笔记文件夹，缺省是 `~/cotutor/<slug>-vault/`，输出里括号写着「笔记文件夹」的那一行就是它。孩子的档案 `孩子.md`、日记、老师的记忆都在这里，和 cotutor 文件夹分开放。里面全是普通的 markdown 文件：
- **不用装 Obsidian**，也不要问家长要 Obsidian 库。不要改 `cotutor.json` 的 `paths.vault`，也不要另建 vault。
- 家长想用 Obsidian 看：装好以后用 Obsidian 打开 `<slug>-vault` 这个文件夹就行。
- 家长主动说要用自己已有的 Obsidian 库：要在第一次 init 时加 `--vault <库的路径>`。一个孩子一个库，不能放在孩子的 cotutor 文件夹里。Mac 上别用「文稿」「桌面」、iCloud 云盘里的库，后台服务读不到；家长坚持的话，第 4 步会出一行 `!`，照它转告。init 已经跑过了就不要再换（init 会报「不换笔记文件夹」），请家长用 Obsidian 打开 `<slug>-vault`。

**不成功：** 家长说的年级不在 `grades` 列出的里面：这个年级还没有教学包，不要换成别的年级。告诉家长，问他们想怎么办。

## 4. 装后台服务

```sh
cotutor service install --no-open
```

`--no-open` 是先不打开家长端，第 7 步再开：第 6 步切到 HTTPS 后，之前开的页面会打不开。

**成功：** 退出码 0，输出里有「后台服务」和「家长端」两行。Mac 和 Windows 上还会多一个菜单栏（任务栏）图标。以 `!` 开头的行都记下来，第 7 步转告家长。

**不成功：**
- 退出码不是 0：先看输出里说的原因（Linux 上 systemd 报的错也在里面），再跑 `cotutor service logs`，把原因告诉家长。
- 说端口上有一个 `cotutor serve` 在终端里跑着：请家长关掉那个终端，再装一次。

**【交给家长】（只在出现时）：**
- Windows 弹窗问「允许访问」：点允许，平板才连得进来。
- Linux 输出里有 `sudo loginctl enable-linger`：请家长自己跑那一行，不登录时服务才会继续跑。

## 5. 体检

```sh
cotutor doctor --fix
cotutor doctor --json
```

`--fix` 把能自动修的都修掉（幂等，不碰孩子的数据，不用人输东西）。然后看 `--json` 的输出：`checks` 是一个列表，逐条看 `ok` 为 `false` 的：

- **有 `human: true`：** 不要动手。记下 `detail` 和 `fix`，第 7 步交给家长。
- **还有 `cmd`：** `--fix` 跑过了还在，说明修不好。停下，把 `detail` 告诉家长，不要试别的办法。

**成功：** 不过的条目里已经没有 `cmd`。这时退出码可能还是 1，没关系：百炼要家长自己填，填之前 `bailian` 这条过不了。

## 6. 让平板能用

平板上按住说话要 HTTPS，所以要签一张证书。

```sh
cotutor service status --json
```

`cert.serving` 已经是 `true` 就跳过这一步。

先装 mkcert：
- Mac：`brew install mkcert`。
- Windows：`winget install FiloSottile.mkcert`，然后重开终端。
- Linux（Ubuntu、Debian）：**【交给家长】** 请家长跑 `sudo apt install mkcert libnss3-tools`。`libnss3-tools` 让这台电脑上的 Chrome、Firefox 也认这张证书。
- 别的情况（别的 Linux 发行版、没有 brew 或 winget）：**【交给家长】** 照 `cotutor doctor --json` 里 `https` 那条的 `fix` 装。

装好就签证书。签证书不用等这台电脑信任根证书，mkcert 没有根证书时会自己建一个：

```sh
cotutor cert
cotutor service restart
cotutor service status --json
```

**成功：** `cert.present`、`cert.coversName`、`cert.serving` 都是 `true`。

**不成功：** 说 PATH 里没有 mkcert：重开终端再试。

**这台电脑信任根证书：** `cotutor cert` 输出里以 `!` 开头、说「还没信任根证书」的那一行出现时才做。不做平板照样能用，只是在这台电脑上打开家长端时浏览器会报证书警告。Mac、Windows 上都由你来跑，不用管理员终端，不用 `sudo`：
- Mac：先告诉家长「屏幕上会弹一个框要这台电脑的登录密码，输在框里，不要告诉我」，再由你跑：
  ```sh
  security add-trusted-cert -r trustRoot -k ~/Library/Keychains/login.keychain-db "$(mkcert -CAROOT)/rootCA.pem"
  ```
  家长点之前它一直等着；你的命令有超时的话放到后台等。家长点了取消或不想输，就跳过。
- Windows：先告诉家长「会弹一个安全警告，问装不装证书，点『是』」，再由你跑 `mkcert -install`。不用管理员。
- **【交给家长】** Linux，或者你是经 SSH 装的（弹框出不来）：请家长在这台电脑的终端里自己跑 `mkcert -install`，要输 sudo（Mac 上是开机）密码，密码不要说给你听。Linux 上的 `apt install` 也一样由家长自己跑；不要主动问家长要 sudo 权限，也不要自己试 `sudo`。

做完不用重签。跳过了的，第 7 步告诉家长：在这台电脑上打开家长端会报一次证书警告，点「继续」就行，以后想去掉就再做这一步。

平板上还要装根证书，第 7 步再交给家长：要在家长端里扫码装，家长端第 7 步才打开。

## 7. 告诉家长

```sh
cotutor service status --json
```

**成功：** `health.mode` 是 `service`，`health.version` 和 `version` 一样。

**不成功：** `health` 是 `null`：看 `portHolder`（端口被谁占着）和 `cotutor service logs`，把原因告诉家长。解决不了就跑 `cotutor report`，把输出给家长，请家长到 https://github.com/TarsLab/cotutor/issues 反馈；里面没有孩子的对话和 key。

确认成功后，跑 `cotutor open`，在这台电脑上打开家长端。你是经 SSH 装的，或者这台电脑没有图形界面时，`cotutor open` 只打印地址、开不到屏幕上：请家长在这台电脑的浏览器里打开 `parentPage`。再告诉家长这些，安装就结束了：

1. **家长端地址：** `parentPage`。以后 Mac、Windows 上点图标，或者跑 `cotutor open`；登录电脑时不会自己弹出来。
2. **【交给家长】平板和手机：** 在家长端「首页」的「扫码打开」。每台设备第一次用，先扫「装证书」那张装根证书，再到设置里打开信任开关（步骤见 [iPad 与 iPhone](https://github.com/TarsLab/cotutor/blob/main/docs/iPad与iPhone.md) 的第 3、4 节；安卓的装法在 `cotutor cert` 的输出里）。然后孩子的平板扫「孩子的平板」那张，家长的手机扫「我的手机」那张。不扫码时，平板上要输的地址是 `tabletUrl`。
3. **后台服务装好了：** 关了终端照样跑，登录这台电脑后自己起来。Mac 看菜单栏的 cotutor 图标，Windows 看任务栏右下角 `^` 里的图标；图标上出橙点是有事要处理，变淡加红点是没在跑。Linux 上没有图标，用 `cotutor service status` 看。
4. **还要家长做的事：**
   - **【交给家长】填百炼（必做）：** `bailian` 是 `false` 时，在这台电脑上打开家长端「首页」，填百炼「按量付费」的 API Key 和业务空间 ID，保存前会先试连。控制台右上角先选北京。没填时孩子端只显示「老师们还没到」。提醒家长：**直接填在页面上，不要贴到对话里。** 只有在这台电脑上打开的家长端才能填；家长不在这台电脑前（比如你是经 SSH 装的），请家长在自己的电脑上开一条转发 `ssh -L 18443:localhost:<parentPage 里的端口> <用户>@<这台电脑>`（`parentPage` 里没写端口就是 443），再打开 `https://localhost:18443/parent/home` 填，这样也算在这台电脑上。或者请家长先在这台电脑的终端里跑 `cotutor pin` 设家长密码，再从别的设备打开家长端填。
   - **【交给家长】第 4 步记下的 `!` 行和第 5 步记下的 `human` 条目：** 逐条转告。常见的有：设家长端密码（`server.access`：不设的话，同一个网络里的设备都打得开家长端，孩子的平板也打得开；家长在旁边可以不设。要设，请家长自己在这台电脑的终端里跑 `cotutor pin`，密码不要说给你听）、电脑别睡（`mac.sleep`、`windows.sleep`，睡着时平板连不上）。`bailian`、`tts` 填好百炼就好了，不用另外说；档案算不出学期（`vault.profile`）只在 init 没给年级时才会有。
   - **【交给家长】Linux 上的睡眠：** doctor 不查这一项，直接提醒家长：笔记本合盖默认会睡，要开着盖；GNOME「设置 › 电源」里的「自动挂起」，接着电源时要关。
5. **孩子的记录在哪：** 档案、日记、老师的记忆在笔记文件夹里（第 3 步的 vault，缺省 `~/cotutor/<slug>-vault/`），用任何文本编辑器都能看能改，装了 Obsidian 就把这个文件夹当库打开。老师写进了什么，家长端「记录」右栏也列着，不要的可以一行一行撤回。档案 `孩子.md` 的正文可以写孩子的情况（性格、喜欢什么、要避开什么），每位老师每个话题开头都会读到。

孩子从语文「看图说话」或英语「课本」「口语课」进去，就能在册子的末页拍照。英语课本和口语课共用「英语书」。英语听写从「单词本」进去，拍过的每张词单各占一行，点旧行能再练。

不用等家长填完。家长填好百炼后，`cotutor doctor --json` 的 `ok` 会变成 `true`。
