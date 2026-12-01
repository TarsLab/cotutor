---
name: cotutor-analyze
description: 在 cotutor workspace 里分析 AI 老师的对话:某一轮传了什么上下文、读了什么文件、为什么没看见档案或日记里的某句、改了 activity / 技能 / vault 之后回放对照、一天的 token 与延迟。家长或开发者在 workspace 根开编程助手问「老师为什么…」「这轮读了什么」「我改了 X 效果如何」「今天花了多少」「今天学了什么」时用。
---

<!-- 给人看
谁读:家长在 workspace 根开的编程助手
能改:机器件,refresh 覆盖;references/命令与文件.md 由 src/app/skills/analyze-doc.ts 生成
改了:在试用 workspace 里开编程助手问一句「老师为什么…」(《写提示词.md》§一)
-->

# 分析老师的对话

你在一个 cotutor workspace 的根目录(有 cotutor.json)。这里的数据是孩子和 AI 老师的对话记录。家长问起学习情况时，读记录，在对话里回答。

## 总结今天

读当天各位老师的对话、给家长的留言和孩子在纸页上做过的事。按学科各用两三句话说学了什么、停在哪，用孩子的原话或页上的动作作依据。听写另看当天的听写记录。

家长明确要记进日记时，先看该话题是否已自动记账。还没记的，按家长给的星数运行 `cotutor rate <老师> <话题> <1-5>`。达到 `vault.keepScore` 的话题，记账时才会把摘要写入日记。说明记账会调用模型，家长同意后运行 `cotutor bookkeep <老师> --thread <话题>`，再核对当天日记。

## 先知道的几件事

- 一轮 = 一条消息 + 老师的回答。
- 文件都在 conversations/<老师>/,按 `<日期>.<job>.*` 命名,job 形如 1620-1。
- 索引 `<日期>.json` 一天一份。每条消息物化了讲稿与动作、读了什么(tools)、用时(timing)、token(tokens)、提醒。
- 各文件是什么、命令怎么用,见 references/命令与文件.md。

**老师看到的只有三样:**

1. 上下文包:run.json 里的 prompt。每一行是什么,见 `.agents/skills/cotutor-tutor/references/上下文包.md`。
2. 同一个话题前面几轮:`<日期>.<话题>.brain.jsonl`。话题聊长了,前面的会换成一段前情。
3. 它自己用 read_file 读的文件:消息的 tools。

它看不到 cotutor.json,看不到别的老师,也看不到别的话题。以前的事只有沉淀进 vault 的,它才看得到。

## 禁区

- agents/<name>/activities/ 里的 activity 由 cotutor 读给老师当系统提示。**不要把老师当子代理派**,也不要替老师回答孩子。
- **不改** conversations/、evals/、ledger/ 里的任何文件。
- **不写 vault**(日记、档案、计划、教材)。那是家长的长期记忆,要改也是家长自己动手。
- 改 activity、技能、cotutor.json,要先说清改什么、为什么、会影响哪些老师,得到同意再动。

## 工具箱

都在 workspace 根跑,精确用法在 references/命令与文件.md。

| 想知道 | 跑 | 花钱 |
|---|---|---|
| 某一轮的全部:问句、上下文包、当时的 activity 与技能 hash、讲稿与动作、读了什么、token、用时、给家长的尾巴 | `cotutor show <老师> <job> <日期>`(--json 是全量) | 不 |
| 现在发这句话,老师会看到什么;每段从哪个文件来、那里共几条、截了几条 | `cotutor pack <老师> "<消息>" [--from kid] [--at 时间]` | 不 |
| 一轮每道工序的时刻:老师起、每句、首句就绪、写完 | `cotutor trace <老师> <job> <日期> [--lane main,tts]` | 不 |
| 改了 activity、技能、vault 之后,**同一问答案怎么变** | `cotutor replay <老师> <job> <日期>`,跑完并排打印;`cotutor compare <老师> [evalJob] <日期>` 再看或列 | **是**,花一轮老师的钱(按 token 计),**跑前先问** |
| 回放那轮自己的全部 | `cotutor show <老师> <evalJob> <日期> --evals` | 不 |
| workspace 哪里坏了:路径、证书、技能、配置缺口 | `cotutor doctor` | 不(--live 花一分钱) |

一天的 token 与延迟不用命令,读 conversations/<老师>/<日期>.json:

- 每条的 `tokens` 是这轮老师用的 token(`in` 输入,含缓存读;`out` 输出);一天合计自己加。老数据里的 `costUsd` 是旧版记的美元,不用管。
- `timing` 是从 startedAt 起算的毫秒:`firstReadyMs` 首拍就绪,`doneMs` 老师写完,`dubbedMs` 配音齐。

## 查「老师为什么没提 X」的顺序

1. show 看那轮的上下文包里有没有 X。
2. 没有:pack 干跑,看现在会不会有;来源里那一段是「读不到」还是「截掉」。
3. 有:看 tools,它有没有去读、读到多少字。
4. 都有:就是模型没用上。去看这轮的 activity 里那条规则怎么写的。

## 常见问题怎么查

**老师为什么没看见档案、入口文件里那句**

- show 看 prompt 末尾的 `<vault-note>`。
- 那轮是续聊、YAML 里写「未变」:原文在这个话题的第一条,去看第一条。
- 不在:pack 看来源。
  - 「没有 cotutor: profile 的笔记」「没有 subject / semester 的入口文件」:属性没写或写错。学期按档案的 school_start 算;subject 要和 cotutor.json 里这位老师的 subject 一字不差。
  - 「截到 N」:被 `policyDefaults.contextPack.entryChars` 截了。长的挪到别的笔记,在入口文件里链过去。

**老师为什么不知道上周的观察**

- recent 段只抽最近 14 天日记里、H2 学科匹配的「- 观察:」行。
- pack 的来源会说有几天的日记、这学科几条。
- 日记的 H2 得是「## 数学 · 话题名」这种,「- 观察:」在行首。

**这轮读了什么、贵在哪**

- show 的「读了什么」,每条有字数。
- 贵的一般是:话题聊得长(前面几轮都要带上)、读了大文件、或者一轮里来回多。
- 真要看它读到的原文,grep 那轮的 .log。

**我改了 activity,效果怎样**

- 先 show,看原轮的 activity hash。
- 再 replay 一次(先问),看 notes 里 hash 变没变、讲稿与动作的 diff。
- 同一问什么都不改,回放两次也会不一样(模型抖动)。别把一次的差异当结论,拿不准就再回放一次。

**我改了 vault,效果怎样**

- pack 干跑就够,不花钱:上下文包变了什么,就是效果。
- 要看老师会不会因此说得不一样,再 replay。

**页上为什么没圈到、没盖上**

- 老师对页做的只有讲稿里写的动作(`[[圈 …]]` `[[盖 …]]`):show 看老师原文里写了没有。
- 写了没落上的,索引的提醒里有一句(照页上认出的字找不到那一处)。

## 报告怎么写

1. 先一句结论。
2. 再给证据:引 run.json 的 prompt、tools 里的那条、索引里的字段,带文件名。
3. 最后给改法:改哪个文件、要不要花钱、会影响哪几位老师。

老师的回答是教学,好坏最终由家长判断。你给的是:它看见了什么、没看见什么、为什么。
