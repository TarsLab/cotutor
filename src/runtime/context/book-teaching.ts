/**
 * 随书提问按原讲法的触点取备课。一道题可以有多个图、每个图又有不同解法，
 * 老师要能顺着孩子的话接下去，也要分清屏幕上的演示和孩子自己给出的理由。
 */
import { walkZones, type BookPracticePosition, type Zone, type ZonePage } from '../../schema/index.ts';
import { pageGuide } from '../../schema/book-page-steps.ts';
import { SQUARES_PAGE, SQUARES_ZONE, SQUARES_CELLS, PAGE_STARTS, pageParts } from '../../schema/book-squares.ts';

export function teachingNotes(zone: Zone, hit?: string) {
  const teaching = zone.teacher?.teaching;
  const part = teaching?.parts.find(p => p.hit === hit);
  if (!teaching || !part) return;
  return [
    '整题意图：' + teaching.intent,
    '本问「' + part.hit + '」重点：' + part.focus,
    '数学事实（供核对，不照读）：' + part.facts.join(' '),
    '用到的基础：' + part.needs + ' 难处：' + part.difficulty,
    '可能的误区（没有证据不要推断）：' + part.misconception,
    '理解的依据：' + part.evidence,
    ...part.approaches.map(a => '「' + a.name + '」适用：' + a.when + ' 核对：' + a.check + ' 需要时只提示一步：' + a.hint + ' 停在：' + a.stop),
  ];
}

type Square = NonNullable<BookPracticePosition['square']>;
function screen(s: Square, index: number) {
  switch (s.phase) {
    case 'swipe':
      if (index || !s.row || s.lit == null || (s.spoken ?? 0) > s.lit) return;
      return '正在向右滑第' + s.row + '排，这排已亮' + s.lit + '格。' + (s.row === 1 && s.spoken ? '数数进度到' + s.spoken + '。' : '');
    case 'slide': return index === 1 ? '中间两排还没有滑到对齐的位置。' : undefined;
    case 'turn': return index === 2 ? '左边一整块还没有转动。' : undefined;
    case 'move': return index === 2 ? '左边一整块已转动，等待移入右上角。' : undefined;
    case 'ready': return ['四排已经滑完', '中间两排已对齐', '已转动并拼好'][index] + '，等孩子点括号，尚未列式。';
    case 'count': return !index && s.row ? '正在演示逐排连加，累计到第' + s.row + '排，共' + s.row * 8 + '格。' : undefined;
    case 'multiply': return '正在演示乘法算式，乘号右边的因数已经出现，等号后的得数还未出现。';
    case 'result': return '演示算式已显示得数。';
    case 'fill': return '得数正落进示范括号。这是演示，孩子还没有交这次答案。';
    case 'write': return '在无提示的写字格自行作答，当前草稿尚未提交。';
    case 'submitted': return '孩子已提交这一个空的手写答案，批改以服务端凭据为准。';
  }
}

/** 即便已经收起教具，也可以从本版讲稿核对这个空和它的原图。不凭客户端报来的题号拼提示词。 */
export function squareContext(pos: BookPracticePosition, zones: readonly ZonePage[]) {
  const s = pos.square;
  if (!s) return;
  const index = SQUARES_CELLS.findIndex(id => s.cell === SQUARES_PAGE + '.' + id);
  const hit = ['左图', '中图', '右图'][index];
  if (!hit) return pageContext(pos.key, s, zones);
  if (s.step !== undefined) return;
  const found: Zone[] = [];
  for (const page of zones) if (page.page === SQUARES_PAGE) walkZones(page.zones, z => { if (z.id === SQUARES_ZONE) found.push(z); });
  const zone = found[0];
  if (found.length !== 1 || !zone.regions?.some(r => r.id === SQUARES_CELLS[index] && r.kind === 'write' && r.cell === 'blank')) return;
  const start = zone.explanation?.methods[0].steps.findIndex(step => step.hit === hit);
  if (start == null || start < 0 || pos.key !== SQUARES_PAGE + '.' + zone.id + '/' + start) return;
  const prep = teachingNotes(zone, hit), progress = screen(s, index);
  if (!progress) return;
  return {
    cell: s.cell,
    where: '原图引导，课本第76页第3题「' + hit + '」，第' + (index + 1) + '个空。' + (s.closed ? '收起前的进度：' : '提问时：') + progress,
    teacher: prep ?? [],
  };
}

function pageContext(key: string, s: Square, zones: readonly ZonePage[]) {
  if (s.row !== undefined || s.lit !== undefined || s.spoken !== undefined) return;
  const part = Object.keys(PAGE_STARTS).flatMap(pageParts).find(p => p.key === key && p.cells.includes(s.cell));
  if (!part) return;
  const found: Zone[] = [];
  for (const page of zones) if (page.page === SQUARES_PAGE) walkZones(page.zones, z => { if (z.id === part.zone) found.push(z); });
  const q = found[0];
  if (found.length !== 1 || !q.regions?.some(r => SQUARES_PAGE + '.' + r.id === s.cell && r.kind === 'write' && r.cell === 'blank')) return;
  const hit = q.explanation?.methods[0].steps[part.start]?.hit;
  const teacher = teachingNotes(q, hit), plan = pageGuide(q.id, part.start);
  if (!hit || !teacher || !plan) return;
  const writing = s.phase === 'write' || s.phase === 'submitted';
  const place = '课本第76页第' + q.id.slice(-1) + '题「' + hit + '」';
  const field = !writing ? '' : plan.kind === 'keys' ? (s.cell === part.cells[0] ? '白键' : '黑键')
    : plan.kind === 'group' ? (s.cell === part.cells.at(-1) ? '最下方算式' : plan.first === 1 ? '减法那一行' : '加法那一行') : '';
  const where = '原图引导，' + place + field + '。' + (s.closed ? '收起前的进度：' : '提问时：');
  if (writing) {
    if (s.step !== undefined) return;
    if (plan.kind === 'keys') {
      const progress = s.phase === 'write' ? '在无提示的答卷上自行列式，答句的汉字和单位已印好。'
        : '已提交整张手写答卷，是否通过只看批改凭据。';
      return { cell: s.cell, where: where + progress + '结合琴键图、算式里的单位和答句看孩子的写法。', teacher };
    }
    const progress = s.phase === 'write' ? '在无提示的写字格自行作答，当前关注这一空。' : '本组已交手写答案，当前关注这一空。通过情况只看批改凭据。';
    return { cell: s.cell, where: where + progress, teacher };
  }
  const step = s.step;
  if (step === undefined || !plan.frames.some(f => f.phase === s.phase && f.step === step)) return;
  // 语音展示和手势等待可能共用一步。只说孩子已经完成的动作，不推断他听完了哪句话。
  const progress = () => {
    switch (plan.kind) {
      case 'fact': return step ? '已划过点阵，按列看' + plan.groups + '个' + plan.each + '。' : '正准备按列数点，每列' + plan.each + '个。';
      case 'keys': return ['正在看一组里的白键。', '已数过一组里的白键。', '已数过一组里的白键和黑键。', '已数过七组。'][step]
        + (s.phase === 'result' ? '白键总数已显示，黑键总数尚未显示。' : '')
        + (s.phase === 'fill' ? '两种键的得数都已显示，最后示范怎样列式、写单位和答句。' : '');
      case 'group': {
        const order = plan.first === 1 ? '先添后减' : '先减后添';
        return '每组' + plan.each + '个，' + order + '。' + ['还没移动整组。', '已完成第一种凑法。', '已做完两次整组变化。'][step];
      }
      case 'jump': return '从' + plan.anchor + '出发，每次' + (plan.delta > 0 ? '加7' : '减8') + '，已跳' + step + '步，'
        + '当前位置' + (plan.anchor + plan.delta * step) + '，本问共跳' + plan.hops + '步。';
    }
  };
  return { cell: s.cell, where: where + progress() + (s.phase === 'fill' ? '已展示完整结果。' : '') + '这是跟做演示，尚未独立交题。', teacher };
}
