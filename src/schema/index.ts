/**
 * cotutor 契约(类型即文档)。每个文件一个契约面:
 *  config        cotutor.json(老师表、政策、运行时、paths 角色)
 *  context-pack  每条消息前的上下文包
 *  conversation  一老师一天一份的对话索引;conversation-files 它在 conversations/ 下的文件布局
 *  ledger        产物账本(追加式)
 *  events        一轮运行的事件(events.jsonl)
 *  sections      最终文本里的「记账」「记忆」段
 *  memory        「记忆」段的建议与证据、写 vault 前记下的那一笔(pending)
 *  plan          计划文件
 *  timetable     课程表(vault 里的 markdown 表)
 *  theme         主题清单(themes/<name>/theme.json:底色槽)
 *  activity      activity 文件(agents/<老师>/activities/<名>.md:家长填的、老师怎么带、工具人收到什么)
 *  board-log     一节课里板的日志(一件事一行)
 *  textbook      课本:vault 里教材 PDF 的索引(字、行、拼音、目录、页码)
 *  grade-audio   随教材从会员获取的已审字词表配音
 *  editions      教材版本表:各科有哪些版本,册名里的版本照它认
 *  lesson        一节课:讲稿里的动作、一节课的状态
 *  workbook      练习册:每页的图、文字层、块(同课本的分块:作答区与物件、给老师的答案)
 *  video-script  视频小课堂的逐句讲稿、配音文件与镜头时间
 *  regions       作答区、物件、答案(练习册和课本的分块共用)
 *  zones         课本的分块:一页一份,块、作答区、念法、给老师的话
 * 运行时校验用 zod,失败信息经 explainIssues 变成修复指南。
 */
export * from './issues.ts';
export * from './courseware.ts';
export * from './config.ts';
export * from './workspace.ts';
export * from './context-pack.ts';
export * from './conversation.ts';
export * from './conversation-files.ts';
export * from './ledger.ts';
export * from './events.ts';
export * from './sections.ts';
export * from './memory.ts';
export * from './board.ts';
export * from './plan.ts';
export * from './timetable.ts';
export * from './json-schema.ts';
export * from './theme.ts';
export * from './home.ts';
export * from './activity.ts';
export * from './board-log.ts';
export * from './textbook.ts';
export * from './grade-audio.ts';
export * from './learned.ts';
export * from './editions.ts';
export * from './member.ts';
export * from './lesson.ts';
export * from './workbook.ts';
export * from './video-script.ts';
export * from './regions.ts';
export * from './zones.ts';
// 直接导出轻量遍历。经 zones.ts 再转一层会把制稿校验带入舞台和审稿页。
export { walkZones, zoneRegions, pageRegions } from './zone-traversal.ts';
export * from './book-explanation.ts';
export * from './book-prose.ts';
export * from './book-grid.ts';
export * from './book-math.ts';
export * from './book-work.ts';
export * from './zone-pack.ts';
export * from './book-scene.ts';
export * from './textbook-guides.ts';
