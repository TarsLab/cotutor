---
name: chalk-cli
description: 制作小课堂时用 cotutor chalk 检查和生成板书课包，或给视频逐句配音、对齐画面、字幕和练习回看。讲法见 chalk-teaching，板书场景见 chalk-scene。
---

# 工具用法

## 在哪儿跑

在孩子的 workspace 里跑 `cotutor chalk …`(或任何目录下加 `--workspace <dir>`)。
课包出到 workspace 的 `bundles/<id>/`(`--bundles <dir>` 换),孩子端的小课堂、lecture 卡就从这里放;
截图出到 `bundles/` 旁边的 `snaps/<id>/`(`--out` 换)。`bundles/`、`snaps/` 是派生物,能随时重出,**别往里放手写文件**。
场景源放哪都行(workspace 的 `scenes/`,或单独一个做课的目录),位置参数与 `--out` / `--bundles` 的相对路径按当前目录。
每条命令都有 `--json`(路径里的家目录脱敏成 `$HOME`)。

## 反馈阶梯(便宜层先消化)

1. 类型层:`cotutor chalk check` 自带(内嵌 tsc,把场景里的 `import type … from 'cotutor/chalk'` 映射到包内类型;工作区不需要
   tsconfig、不需要装 typescript),类型错误与结构错误一起出在 findings 里(rule `types`,带 文件:行:列 TS 号);
   `--no-types` 可跳过
2. `cotutor chalk check scenes/<id>.ts --json`——修到 0 错误;警告逐条判断。文字宽按字宽表算
   (真播放器量的:汉字 1em,数字、字母各有各的宽;行高 1.25),和真实渲染差不到 2%,排版按同一把尺子算
3. `cotutor chalk snap scenes/<id>.ts --no-cursor` → `snaps/<id>/step-*.png` + `index.json`(先 check + build;要本机的 Chrome)。
   `--no-cursor` 不画笔尖,帧里只剩笔迹;不加也行,但要知道笔尖停在本步末笔处,不算画面元素。
   index.json(v2)的 shots[] 把每张图和该步讲稿配好对,并列出该步新增元素
   (`added[]`:id / type / strokeColor / backgroundColor / text / 近似 bbox)与画板 `board.viewBox`——
   数数对着 added 数,越界对着 viewBox 判(bbox 是场景坐标,图像像素 =
   (坐标 − viewBox 原点) × 图宽 / viewBox 宽)。
   修单步后 `--step <n>` 只重截那一步(index.json 合并写入);若改动影响了整体包围盒
   (播放器按整场等比缩放),其他帧比例会陈旧,最后再全量截一次

## 出课包 build

`cotutor chalk build scenes/<id>.ts` → `bundles/<id>/`(scene.json + manifest.json;先 check,有错不出)。
背景图拷进课包。已有的 `audio/` 不动:讲稿没改的步,build 照旧挂上那一步的配音;改了的步等重新 dub。

## 烤画面 bake

`cotutor chalk bake <id>`(或 `scenes/<id>.ts`,先 check + build)→ `bundles/<id>/bake.json`:画面在本机 Chrome 里静态导出一次,
存每一笔的路径与长度、笔尖轨迹、内嵌字体。孩子端照它现画,不再在孩子的设备上跑 excalidraw。

- **snap 会顺手烤**:没烤过或画面改过才烤。走完反馈阶梯,课包就是烤好的;截图用的就是孩子端那套渲染。
- **只改了讲稿、配音,不用重烤**;改了画面(元素、背景图)要重烤,不重烤应用会当它没烤过(服务端发现了会在后台补烤)。

成品交付前运行 `cotutor chalk check bundles/<id> --json`，核对画面、烘焙结果和引用文件。视频小课堂用 `cotutor lecture check lectures/<id> --json` 核对讲稿、MP4 时长与每句的起点。

## 配音 dub

做小课堂时直接运行 `cotutor chalk dub`。用 `--tutor` 指定带这堂课的老师，CLI 从孩子的 workspace 取家长选的「点读的声音」。家长明确要另一个音色时可用 `--voice`，语气可用 `--instruction`。

### 视频逐句稿

先给每个镜头取一个固定的 `id`，在 `text` 写孩子会听到的话。需要孩子猜一猜时，`pauseAfterMs` 写这句之后至少留多少毫秒。

```json
{"lines":[
  {"id":"share","text":"把六块饼干平均分给两个人，每人能分到几块？","pauseAfterMs":2500},
  {"id":"count","text":"数数你分到的饼干，一、二、三。"}
]}
```

在孩子的 workspace 里运行下面两条命令。在别处制作时可用 `--workspace <孩子的目录>` 指定配音设置来自哪里。

```sh
cotutor chalk dub 逐句稿.json --tutor math-tutor --out 配音 --dry-run --json
cotutor chalk dub 逐句稿.json --tutor math-tutor --out 配音 --json
```

1. 试算列出缓存命中和待合成的字符。正式命令成功后读 `配音/timeline.json`，每个 `file` 是相对这份表的原声 MP3。
2. 从每句的 `startMs` 放原声、切镜头、显示 `text` 字幕。`durationMs` 是实测音长，`pauseAfterMs` 是实际留白，含补齐下一整秒的余量。`words` 有字词时间时，把句内 `startMs` 加在镜头起点上，再画数数或指物的动作。
3. 用同一份表写成片的 `lecture.md`。每道练习挑好起止镜头，用它们的起点写回看时间。逐题从练习页回放一次，听最后一句有没有放完。

给已有视频重新配音也可直接传原来的 `lecture.md`。CLI 按原句生成 `line-1`、`line-2` 等编号，照新音轨计时。要保留思考停顿时用带镜头名的 JSON 逐句稿。

### 板书课包

`cotutor chalk dub <课包 id> --tutor <老师>` 按步配音。先用 `--dry-run` 试算，讲稿与音色都没变的步沿用已有录音。
dub 会报每步"音 X s / 画 Y s → 拉伸 ×n":播放器把该步笔画拉伸到
讲稿长度(只拉不缩,封顶 5 倍),"一边画一边数"就真的一个一个出来;超过 5 倍怎么办是讲法问题,
口径在 chalk-teaching 讲稿套路。

## 预览

`cotutor serve` 起着时,在电脑上打开 `/stage/?bundle=/api/bundles/<id>/&autoplay=1`,就是孩子看到的小课堂(从头放、能拖)。
课包用 subject 指明学科。材料可播放、同科只有一位可见老师且能带这堂课时，孩子首页自动出现。家长可以在「首页」选择老师或收起。看完要接看图说话时，在场景上写 activity: '看图说话'。

家长问「老师想要哪些小课堂」，从最近对话的 parentText 找「## 想要小课堂」，把题面和讲法列给家长。按家长选的题做课包。

## 待引擎(写场景时按现状)

- 播放器按整场包围盒等比缩放,**不按宽缩放、不跟笔滚动**——试卷式布局(chalk-scene)先把高度控制在一屏内。
- `snap` 的 index.json `added[]` 不带 `customData`(role 看不到);verify 按位置与类型判段落。
- `check` 不核 `steps[].line` 与说明文件的讲稿是否一致——试跑期靠纪律。
