---
name: chalk-verify
description: 课包生成或修改后，逐帧对照讲稿，独立检查动画并报告问题。修复交给制作者，讲法由家长验收。
---

# 检验课包

由独立于制作者的评审者检查场景 TS 或已构建的课包。有同名说明文件 `scenes/<id>.md` 时，每步先对照它的「检验」行。

1. 输入是 TS 时先跑 `cotutor chalk check <路径> --json`。有错误就把对应的 findings 交回制作者。
2. 跑 `cotutor chalk snap <目标> --no-cursor`。从 `snaps/<id>/index.json` 的 `shots` 逐张读图，`line` 是该帧讲稿，`added` 列出本步新增的元素及 id。
3. 从第 0 帧开始，按[评判标准](references/评判标准.md)逐步核对。换过画板时用该帧的 `viewBox` 判越界。擦除动作的 `erases` 列出应当消失的元素。
4. 按清单末尾的格式报告结论。修复后复查，再交家长验收。
