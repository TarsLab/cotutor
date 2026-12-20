/**
 * 随书提问按原讲法的触点取备课。一道题可以有多个图、每个图又有不同解法，
 * 老师要能顺着孩子的话接下去，也要分清屏幕上的演示和孩子自己给出的理由。
 */
import { walkZones, type BookPracticePosition, type Zone, type ZonePage } from '../../schema/index.ts';
import { SQUARES_PAGE, SQUARES_ZONE, SQUARES_CELLS } from '../../schema/book-squares.ts';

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
  if (!hit) return;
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
