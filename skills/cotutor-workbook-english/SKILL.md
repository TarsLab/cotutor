---
name: cotutor-workbook-english
description: 出一册英语练习册:照英语课本或校外课程的一个单元,排几页圈字母、连线、描写、四线三格写词、听力、说一句的题,放进 vault 的 练习册/,孩子在 iPad 上用笔直接在页上做。家长在 workspace 根开编程助手说「生成英语练习册」「照 Unit 1 出一册复习」「用这份课件的第一单元出几页练习」时用。不是:语文、数学的册(→ cotutor-workbook-chinese、cotutor-workbook-math);改老师怎么带做练习册(→ cotutor-tune)。
---

<!-- 给人看
谁读:家长在 workspace 根开的编程助手
能改:机器件,refresh 覆盖。三科共用的写在 cotutor-workbook,这里只写英语多出来的
改了:在试用 workspace 里开编程助手说一句「照 Unit 1 出两页英语练习」(《写提示词.md》§一)
-->

# 出英语练习册

先读 `../cotutor-workbook/SKILL.md`,照它做。铁律、商量、排版脚本、workbook.json、检查、改一册、报告都在那里。这一份只写英语多出来的。

## 商量时多看什么

- 这一单元的词、句型、读音,列成一张表。
- 校内教材还是校外课程。校外的写实际的系列名和单元,比如 Kid's Box 2 Unit 1。
- 孩子学没学过音标、自然拼读。没学过的不出。
- colour 还是 color,照孩子学校的教材。一册里统一,拿不准问家长。

## 常用的题

| 练什么 | 怎么出 | 作答区 |
|---|---|---|
| 认字母、认词 | 一排里圈出那个字母或词 | `circle`,每个一个 `objects` |
| 大小写、图和词 | 两列连一连 | `link` |
| 描字母 | 四线三格里印虚线字母 | `trace` + `fourLine` + `model` |
| 补字母、写词 | 四线三格,空出要写的 | `write` + `fourLine` |
| 听力 | 老师念,孩子圈或写 | `circle`、`write` |
| 说一句 | 印一个句框,如 `My favourite colour is ____.` | `write` + `say: true` |

- 描写区的 `model.strokes` 照 `cotutor workbook glyph <字母>` 给的换到页上,说明在 `../cotutor-workbook/references/格式.md`。

## 页上怎么排

- 写词、写句都用四线三格(`fourLine`),不用方框。
- 四线三格:中间一格高 40 左右,四条线共高 120 左右。
- 写一个词,按每个字母宽 50 留。
<!-- 2026-12-05 二年级孩子在 iPad 上写英文词,小写字母高约 40,game、lake 写出了高 75 的方框。 -->
- 题面英文在前,后面跟一句短的中文。

## 题怎么出

- 听力题的朗读稿写进那一小题的 `teacher.note`,一条一条写。
- 听力题的页上和 `say` 只有题面,不念线索。
- 还没学到的词不进题,也不进例句。

## 多查的

- 每个词的拼写、大小写对一遍。
- 听力题的 `say` 没念出线索。
- 朗读稿都写在 `teacher.note` 里,页上没有。

## 挂上去

- 英语老师出厂有「做练习册」。`subject` 写「英语」,放好就在英语老师的首页上。
