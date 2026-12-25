/**
 * 旧包的原图题和口诀题缺少部分参数。仅在装入旧包时补齐原有公开题面，
 * 不借用新索引里的参数，避免更新题面后把旧版误判为兼容。新题只写逐题稿。
 */
import { legacyRelation } from './book-relation-source.ts';
import { activities } from './book-activity-data.ts';
import { GuideActivitySchema, type GuideActivity } from './book-activity-source.ts';

// 旧版长度题中无法由尺图推算的单位与文字选项只在家庭服务恢复。
const oldDistanceKeys: Record<string, string[]> = {
  tools: ['软尺', '卷尺', '皮尺', '测量轮'],
  units: ['厘米', '米', '厘米'],
  objects: ['厘米', '厘米', '米', '米'],
  chooseUnit: ['厘米', '厘米', '米', '厘米', '米', '米'],
  fit: ['步', '庹', '拃'],
  spans: ['都用同一根纸条量'],
  board: ['刚量到的地方', 'm'],
  clothing: ['头顶', '从一边肩头到另一边肩头', '绕腰一圈'],
  stride: ['上一拃的终点', '每一步尽量一样长'],
  bodyUnits: ['一根手指的宽', '从中指尖到手腕', '同一只脚的脚跟到脚尖', '从中指尖到肘', '张开手量拇指尖到中指尖', '两臂平伸，两手中指尖之间', '迈一步，前后两脚尖之间'],
  pole: ['小学生', '米'],
  ancient: ['一拃', '一跬', '两跬'],
};

type Details<T> = T extends { layout: 'illustration' } ? Omit<T, 'groups' | 'fields'> : never;
const original: Record<string, Details<GuideActivity>> = {
  '39-1': {heading: '看图填空，列出算式。', badge: '1', layout: 'illustration', task: 'apples', printed: 39, headings: ['把苹果平均分给两只小熊。', '把这些苹果每 2 个装一袋。'], pictures: [null, ['小熊和苹果', 292, 126, 730, 236]],
    total: 6, statements: [['每只应分', '个苹果。'], ['可以装', '袋。']]},
  '39-2': {heading: '看图填空，列出算式。', badge: '2', layout: 'illustration', task: 'circles', printed: 39, headings: ['圈一圈，填一填。', '把圆片平均分成 3 份。'], pictures: [['草莓', 215, 404, 795, 495], null],
    berryGroups: 6, dotTotal: 9, statements: [['24 里面有', '个 4。'], ['9 里面有 3 个', '。']]},
  '39-3': {heading: '看图填空，列出算式。', badge: '3', layout: 'illustration', task: 'brushes', printed: 39, headings: ['把牙刷装进盒子里。', '把牙刷平均装进盒子里。'], pictures: [['牙刷', 158, 679, 759, 769], ['牙刷', 158, 679, 759, 769]],
    total: 10, statements: [['每', '支装一盒，可以装', '盒。'], ['平均装在', '个盒子里，每盒装', '支。']]},
  '74-1.1': {heading: '你用的是哪句口诀？', badge: '1', layout: 'illustration', task: 'products', printed: 74, headings: ['你用的是哪句口诀？'], facts: [[7, 4], [5, 7], [7, 6], [4, 7], [7, 5], [6, 7]]},
  '74-1.2': {heading: '看月历，列式计算。', badge: '2', layout: 'illustration', task: 'calendar', printed: 74, headings: ['2 个星期有多少天？', '3 个星期有多少天？'], pictures: [['月历', 148, 224, 381, 403], ['月历', 148, 224, 381, 403]], weeks: [2, 3]},
  '74-1.3': {heading: '连一连。', badge: '3', layout: 'illustration', task: 'links', printed: 74, headings: ['连一连。'], factor: 7, leaves: [6, 3, 4, 2, 5], flowers: [21, 42, 35, 28, 14], pictures: [['连线区', 225, 531, 823, 599]]},
  '74-2': {heading: '翻到这两张卡片，你会说哪句口诀？', badge: '★', layout: 'illustration', task: 'cards', printed: 74, headings: ['翻到这两张卡片，你会说哪句口诀？'], card: [4, 7], example: [5, 7]},
  '76-1.1': {heading: '算一算。', badge: '1', layout: 'illustration', task: 'fact', printed: 76, headings: ['算一算。'], facts: [[7, 2], [5, 7], [6, 7], [5, 8], [4, 7], [7, 7], [3, 8], [8, 8], [7, 3], [7, 6], [8, 5], [8, 4]]},
  '76-1.2': {heading: '一组钢琴键有 7 个白键、5 个黑键。7 组分别有多少个白键、多少个黑键？', badge: '2', layout: 'illustration', task: 'keys', printed: 76, headings: ['一组钢琴键有 7 个白键、5 个黑键。7 组分别有多少个白键、多少个黑键？']},
  '76-1.3': {heading: '每个图中有多少个小正方形？说一说你是怎样算的。', badge: '3', layout: 'illustration', task: 'grid', printed: 76, headings: ['每个图中有多少个小正方形？说一说你是怎样算的。']},
  '76-1.4': {heading: '三个算式的得数相等，□ 里应填几？', badge: '4', layout: 'illustration', task: 'group', printed: 76, headings: ['三个算式的得数相等，□ 里应填几？'], pairs: [[6, 3], [7, 5], [8, 7]]},
  '76-1.5': {heading: '找规律，填一填。', badge: '5', layout: 'illustration', task: 'jump', printed: 76, headings: ['找规律，填一填。'], jumps: [[21, 7], [64, -8]], pictures: [['上行', 148, 829, 656, 856], ['下行', 148, 870, 881, 897]]},
  '79-1.1': {heading: '算一算，写在花瓣上。', badge: '1', layout: 'illustration', task: 'petals', printed: 79, headings: ['算一算，写在花瓣上。'], factor: 9, pictures: [['乘法花', 364, 150, 592, 311]]},
  '79-1.2': {heading: '看图列式计算。', badge: '2', layout: 'illustration', task: 'objects', printed: 79, headings: ['看图列式计算。'], pictures: [['七巧板小鱼', 212, 371, 790, 453], ['积木', 225, 495, 787, 588]], counts: [6, 7]},
  '79-1.3': {heading: '先提出一个用乘法解决的问题，再写出算式。', badge: '3', layout: 'illustration', task: 'cake', printed: 79, headings: ['先提出一个用乘法解决的问题，再写出算式。'], pictures: [['蛋糕', 154, 639, 907, 712]]},
  '79-1.4': {heading: '填一填。', badge: '4', layout: 'illustration', task: 'missing', printed: 79, headings: ['填一填。'], equations: ['9×_=63', '3×_=21', '_×7=56', '_×6=36', '5×_=40', '_×8=72']},
};

export const hasLegacyIllustration = (zone: string) => Object.hasOwn(original, zone);

export function normalizedActivity(zone: string, activity: GuideActivity): GuideActivity {
  // 第 38 版还没带取图框、圆片行列、缺数题、机器或示范卡。只有旧题整组缺省才补。
  const old = Object.hasOwn(activities, zone) ? activities[zone] : undefined;
  if (activity.layout === 'practice' && activity.material && old?.layout === 'practice' && old.task === activity.task) {
    const m = activity.material;
    if (old.task === 'matchFacts' && 'links' in m && !('columns' in m.links))
      return { ...activity, material: { ...m, links: { ...m.links, columns: [m.links.y, m.links.y] } } };
    if (old.task === 'symbols' && 'pairs' in m && !('options' in m))
      return { ...activity, material: { ...m, options: old.material.options } };
    if (old.task === 'measure' && 'segments' in m && !('guides' in m))
      return { ...activity, material: { ...m, guides: old.material.guides } };
  }
  // 旧版已能换数，补用词时必须保留旧题稿给出的数字和取图范围。
  if ((activity.layout === 'practice' || activity.layout === 'reasoning' || activity.layout === 'review') &&
      old?.layout === activity.layout && old.task === activity.task) {
    if (activity.layout === 'reasoning' && old.layout === 'reasoning' && old.task === 'pose' &&
        activity.poster && !activity.poster.words)
      return { ...activity, poster: { ...activity.poster, words: old.poster.words } };
    if (activity.material && !('words' in activity.material) && old.material && 'words' in old.material)
      return GuideActivitySchema.parse({ ...activity, material: { ...activity.material, words: old.material.words } });
  }
  if (activity.layout === 'illustration' && old?.layout === 'illustration' && old.task === activity.task &&
      'material' in old && !('material' in activity && activity.material)) {
    const slices = old.task === 'cake' && activity.task === 'cake' ? { slices: activity.slices ?? old.diagram.slices } : {};
    return GuideActivitySchema.parse({ ...activity, material: old.material, ...slices });
  }
  if (activity.layout === 'word' && !activity.material && old?.layout === 'word' && activity.model === old.model)
    return { ...activity, material: old.material };
  if (activity.layout === 'relations' && old?.layout === 'relations' && activity.model.kind === old.model.kind &&
      legacyRelation.safeParse(activity.model).success) {
    const m = activity.model;
    const model = m.kind === 'shop' && 'second' in m && !m.equivalent
      ? { ...old.model, ...m, example: m.second } : { ...old.model, ...m };
    const merged = GuideActivitySchema.safeParse({ ...activity, model });
    return merged.success ? merged.data : activity;
  }
  if (activity.layout === 'review' && old?.layout === 'review' && activity.task === old.task) {
    const op = activity.operation;
    if (op?.kind === 'partition' && old.task === 'partition' && !op.boxes)
      return { ...activity, operation: { ...op, boxes: old.operation.boxes } };
    if (op?.kind === 'order' && old.task === 'order' && !op.direction)
      return { ...activity, operation: { ...op, direction: old.operation.direction } };
  }
  if ((activity.layout === 'study' || activity.layout === 'connections') && !activity.material &&
      old?.layout === activity.layout && old.task === activity.task) return { ...activity, material: old.material };
  if (activity.layout === 'lengthLesson' && !activity.material && !activity.distanceKey &&
      old?.layout === 'lengthLesson' && old.task === activity.task) {
    const distanceKey = oldDistanceKeys[old.task];
    return { ...activity, material: old.material, ...(distanceKey && { distanceKey }) };
  }
  if (activity.layout === 'campus' && !activity.material && !activity.clueAnswers &&
      old?.layout === 'campus' && old.task === activity.task)
    return { ...activity, material: old.material,
      ...(old.task === 'clues' && { clueAnswers: ['北', '还得核对', '还要看别的时候', '再用指南针核对'] }) };
  if (activity.layout === 'sorting' && !activity.material && old?.layout === 'sorting' && old.task === activity.task)
    return { ...activity, material: old.material };
  if (activity.layout === 'sharingLesson' && !activity.material && old?.layout === 'sharingLesson' && old.task === activity.task)
    return { ...activity, material: old.material };
  if (activity.layout === 'timesLesson' && !activity.material && !activity.answerUnits &&
      old?.layout === 'timesLesson' && old.task === activity.task)
    return { ...activity, material: old.material,
      answerUnits: old.task === 'trays' ? ['支', '本', '个'] : old.task === 'cats' ? ['条'] : undefined };
  if (activity.layout === 'practice' && !activity.material && !activity.measureUnits &&
      old?.layout === 'practice' && old.task === activity.task)
    return { ...activity, material: old.material,
      ...(old.task === 'lengthUnits' && { measureUnits: ['米', '厘米', '厘米', '厘米', '米'] as ('米' | '厘米')[] }) };
  if (activity.layout === 'review' && !activity.material && old?.layout === 'review' && old.task === activity.task && old.material)
    return { ...activity, material: old.material };
  if (activity.layout === 'tracks' && !activity.material && old?.layout === 'tracks')
    return { ...activity, material: old.material };
  if (activity.layout === 'reasoning' && !activity.material && old?.layout === 'reasoning' && old.task === activity.task &&
      old.task !== 'relay' && old.task !== 'fingers' && old.task !== 'pose')
    return { ...activity, material: old.material };
  if (activity.layout === 'reasoning' && old?.layout === 'reasoning' && old.task === activity.task &&
      !activity.relay && !activity.fingers && !activity.poster) {
    if (old.task === 'relay') return { ...activity, relay: old.relay };
    if (old.task === 'fingers') return { ...activity, fingers: old.fingers };
    if (old.task === 'pose') return { ...activity, poster: old.poster };
  }
  if (old?.layout === 'array' && activity.layout === 'array' && !activity.picture)
    return { ...activity, picture: old.picture };
  if (old?.layout === 'multiples' && activity.layout === 'multiples' && old.motif === activity.motif &&
      old.material && !activity.material)
    return { ...activity, picture: activity.picture ?? old.picture, material: old.material };
  if (old?.layout === 'meaning' && activity.layout === 'meaning' && !activity.picture && !activity.rows && !activity.cols)
    return { ...activity, picture: old.picture, rows: old.rows, cols: old.cols };
  if (old?.layout === 'missing' && activity.layout === 'missing' && !activity.equations)
    return { ...activity, equations: old.equations };
  if (old?.layout === 'machine' && activity.layout === 'machine' && !activity.machines)
    return { ...activity, machines: old.machines };
  if (old?.layout === 'game' && activity.layout === 'game' && !activity.examples)
    return { ...activity, examples: old.examples };
  if (activity.layout !== 'custom' || !hasLegacyIllustration(zone)) return activity;
  // 重新按契约排列字段，让同一题的旧包和新包编出逐字相同的索引。
  return normalizedActivity(zone, GuideActivitySchema.parse({ ...activity, ...original[zone] }));
}
