# cotutor

家里的 AI 老师团，和家长一起教。本文件给开发本仓库的 agent。在家长的电脑上安装 cotutor 看 [INSTALL.md](INSTALL.md)，开发启动和日常使用看 [README.md](README.md)。

Codex 直接读本文件，Claude Code 经 `CLAUDE.md` 引入。通用规矩写在这里，模块细节写进对应的 `docs/dev/`，一条规矩只写一处。

## 目录

- 契约和落盘形状以 `src/schema/` 为准，行为以实现和测试为准。`shared/` 放通用函数，`chalk/` 是画面引擎。`brain/`、`realtime/`、`board/`、`memory/`、`media/` 分别管脑、嘴、讲稿、vault、配音与认图，彼此不引。场景规则在 `scenes/`，教学流程由 `runtime/` 串起来，页面在 `ui/`，命令和服务入口在 `app/`。
- 跨模块导入按 [分层测试](tests/layers.test.ts) 的 `ALLOW`，不加 `LEGACY` 例外。内联进页面的文件，运行时只能从其他内联文件取值。

### 动哪一块先读哪篇

| 动什么 | 先读 |
| --- | --- |
| 讲稿解析、`[[ ]]` 动作、课状态、白纸条、收笔、上下文包的 `board:` | [一节课](docs/dev/一节课.md) |
| 教材 PDF、分块、课本页、窗图、圈住了什么、课件上传与选页 | [课本](docs/dev/课本.md) |
| 语文的跟学、答卷、勋章和印 | [语文的跟学与自己做](docs/dev/课本.md#语文的跟学与自己做) |
| 练习册、能写的格子、给老师的答案 | [练习册](docs/dev/练习册.md) |
| 照片认字、作业本、看图说话本、英语书、旧记号、导出 PDF | [照片页](docs/dev/照片页.md) |
| 分格、格型、格组续排、固定画幅与填入率 | [分格](docs/dev/分格.md) |
| 小课堂、课包、chalk 画面引擎 | [小课堂与课包](docs/dev/小课堂与课包.md) |
| 嘴、通话、交付与播放、请他说、嘴先答、一直听 | [实时通话](docs/dev/实时通话.md) |
| 脑、运行时、模型历史 | [脑](docs/dev/脑.md) |
| 首页页签、进门与续话题、方砖、头像与声音、听写 | [首页与听写](docs/dev/首页与听写.md) |
| 页面地址、家长端的锁、工作台、孩子端流水、离线页、录像、CDP 探针 | [页面](docs/dev/页面.md) |
| 孩子端布局、手势、跨页状态、iPad 真机 | [孩子端页面验收](docs/dev/页面.md#孩子端页面验收)、[iPad 与 iPhone](docs/iPad与iPhone.md) |
| workspace 解析、安装、后台服务、托盘、端口与证书、doctor、升级发版、百炼故障、备份、诊断 | [安装与机器](docs/dev/安装与机器.md) |
| 改 `grades/`、`skills/`、`assets/` 下的 Markdown，取名和用词 | [写提示词](docs/写提示词.md)、[词表](docs/词表.md) |
| 年级教学包的来源、更新和贡献 | [年级教学包](docs/年级教学包.md) |
| 会员登录、目录、内容上架、安装更新与来源记录 | [会员服务](docs/dev/会员服务.md) |
| 老师的设置、vault 里的档案与记忆 | [老师与配置](docs/老师与配置.md)、[Obsidian 仓库设计](docs/obsidian仓库设计.md) |

## 约定

- 每个代码文件开头说明它做什么、谁用、从代码推不出的原因。实测结论带日期。注释和开发文档写现状，历史查 Git。协议表、路由表留在代码头注释，文档指过去。只引用仓库里有的文档。
- 协议设计稿按[设计稿说明](docs/artifact/README.md)写。草稿放 `docs/wip/`，过时的正式文档直接删除。清理时保留 `docs/archive/` 里未入库的本机材料。
- 一孩一 workspace、一 vault、一服务进程。新装的 vault 与 workspace 分开，不互相嵌套，也不跨孩子共用。一节课的状态归孩子，存在服务端。vault 归家长，老师返回结构化段，由应用写入。
- 老师名单、展示、声音、启用与隐藏、策略和运行时都从 `cotutor.json` 读取，不按名字后缀区分角色。怎么教只写在 `agents/<老师>/activities/` 的 activity 里。老师自己带课，不派子代理、不互相交活。
- 教学话题从 activity 进门。孩子开口、交照片或按「给老师看」才有第一轮，只进门就离开的话题不存。记账、整理等系统任务可省 activity，系统提示只给一句人设。新记忆写进该 activity 的笔记，老师自己的记忆供各 activity 只读。
- 孩子端不显示错误和评判，页上不画对错。听写的字、练习册答案等只给老师的内容，要在下发前剥掉。
- 只有开话题时的运行时能续聊和记账（`sameRuntime`）。换运行时后，接着说就开新话题，旧话题仍可查看，家长端说明跳过记账的原因。换脑、换 SDK 编码也遵守这条。删功能要删完整条线，旧记录里的废弃内容在读取时丢弃或不显示，不报错、不迁移。
- 出厂的 activity、主题、技能由 init 拷进 workspace。refresh 按 `.cotutor/shipped.json` 的 hash 更新，家长改过的保留并报 diff，`machine: true` 的技能每次覆盖。唯一的链接是 `.claude/skills → ../.agents/skills`。

## Git 提交

- 每完成一个独立任务，相关验证通过后就自动在本地提交，无需用户提醒或确认。功能、修复、重构、文档和教案都适用。用户明确要求暂不提交时，按用户要求办。
- 一个独立功能一次提交，相关代码、测试和文档一起提交。大任务按可独立验证的功能拆分，完成一项就提交一项。提交说明用中文，简述解决了什么问题。
- 开工前用 `git status` 检查工作区和暂存区。仓里常有并行改动，只按文件名暂存本次改动。同一文件混有其他任务的修改时，按改动块暂存。
- 提交前核对实际要提交的差异。保留其他任务的改动及其暂存状态，不把它们带入本次提交。
- 任务未完成、相关验证未通过或无法安全区分改动归属时，保留现场，暂不提交该任务，并在最终回复中说明原因。
- 提交后核对提交内容，在最终回复中附上提交哈希和说明。只有用户明确要求时才推送到远端。

## 运行与验证

- Node ≥ 22.18，仓库里的 bin 直跑源码。常用 `pnpm typecheck`、`pnpm test`、`node bin/cotutor.js --help`。按文件名片段选测用 `pnpm test <片段>...`。每个测试文件独立进程，缺省并行 4 个，`COTUTOR_TEST_JOBS=1` 串行。固定端口、选端口或依赖真实时序的测试列入 `scripts/test.ts` 的 `ALONE`，其他测试用 `listen(0)`。
- 加命令或旗标先改 `src/app/cli/commands.ts`，帮助、参数检查和技能里的命令参考都从它来。未知旗标、把旗标用在错误的子命令上或多传参数，报一句原因，指向该命令的帮助，退出码为 2。测试跑 `pnpm test main install-doc`。
- 改命令表、`assets/` 下的 Markdown 或 `src/app/skills/*-doc.ts` 后跑 `pnpm run gen:skills`。改 `src/ui/stage/` 后跑 `pnpm run build:stage`，舞台需要本地打包才能开。
- 改讲稿解析跑 `pnpm test board.test`，改首页跑 `pnpm test home-flow parent-home`。改 activity 或 `src/runtime/activity.ts` 跑 `pnpm test activity`，检查已安装的 activity 用 `cotutor activity check`。其他专项测试和探针见上表。
- 手动试功能用 `cotutor serve --sandbox`。新增孩子状态目录时列入 `src/schema/workspace.ts` 的 `SANDBOX_SKIP`，写数据的代码把 sandbox 当普通 workspace。serve 只热重载 `cotutor.json`，改源码要重启。
- 安装冒烟用临时 workspace，依次跑 `cotutor init <slug> --dir <tmp>`、`cotutor doctor --workspace <tmp> --live`、`cotutor serve --workspace <tmp>`。试跑真实老师用 `cotutor send <老师> --sandbox --activity <名> <消息>`。测试老师与配音用 `tests/_fake-teacher.ts`、`tests/_fake-tts.ts`，测试用的千问 key 经 `tests/_keys.ts` 写进临时 HOME。
