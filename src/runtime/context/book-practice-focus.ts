/**
 * 给数学老师单列孩子最后一步改变了什么。只对照按住说话或交图时相邻的两幅摆法，
 * 不从示范答案倒推意图。是否追问、怎样问由课本 activity 和孩子这句话决定。
 */
import { petalMask } from '../../schema/book-petals.ts';
import { isWork, workWords } from '../../schema/book-work-moves.ts';
import { gridChallenge, gridMode, gridStart, rideLeft } from '../../chalk/kit/book-cut.ts';
import { gridProgress } from '../../chalk/kit/book-grid-progress.ts';
import type { BookCutState, BookGridPose, BookMathTool } from '../../schema/index.ts';

type Step = BookCutState['actions'][number];
type Mark = Extract<BookMathTool, { mode: 'mark' }>;

/** 总步数一直增长，课状态只留最后二十步。定格之前的那一步不在了就不猜。 */
export function cutStepsAt(state: BookCutState, moves: number) {
  const earlier = state.moves - state.actions.length, end = moves - earlier;
  if (end < 0 || end > state.actions.length || (!end && earlier)) return;
  return state.actions.slice(0, end);
}

/** 原图顺序和孩子的圈选顺序是两回事。相邻两处之间有空位，不说明孩子少算了。 */
function between(indices: number[], unit: string) {
  const places = [...indices].sort((a, b) => a - b);
  const j = places.findIndex((n, i) => i > 0 && n > places[i - 1] + 1);
  return j < 0 ? '' : '第' + (places[j - 1] + 1) + '和第' + (places[j] + 1) + unit + '之间有空位。';
}

function markChange(tool: Mark, before: number[], marks: number[], stroke?: number[]) {
  // 反向擦除时，起初圈的顺序与手指经过的顺序可能相反。
  const touched = (stroke ?? [...before, ...marks]).filter(i => before.includes(i) !== marks.includes(i));
  const last = touched.at(-1);
  if (last === undefined) return '';
  const n = tool.items.length;
  const unit = { week: '排', keys: '组琴键', blocks: '组积木', sets: '组', fish: '条鱼', road: '段路' };
  const label = (i: number) => '第' + (i < n ? (i + 1) + unit[tool.subject] : (i - n + 1) + '棵树');
  const change = marks.includes(last) ? '圈上' + label(last) + '。' : '取消了' + label(last) + '的圈。';
  if (tool.trees) {
    const counts = (a: number[]) => {
      const segments = a.filter(i => i < n).length;
      return (a.length - segments) + '棵树、' + segments + '段路';
    };
    // 只拿一段与它自己的两个端点对照，不能用任意两棵树凑成一段。
    const tree = last - n;
    const near = [tree - 1, tree].filter(i => i >= 0 && i < n);
    const other = (i: number) => n + (i === tree ? i + 1 : i);
    const i = last < n ? last : near.find(i => other(i) === touched.at(-2))
      ?? near.find(i => marks.includes(other(i))) ?? near.find(i => marks.includes(i)) ?? near[0];
    const ends = [n + i, n + i + 1].filter(k => marks.includes(k)).length;
    if (!marks.includes(last)) return change + '现在圈着' + counts(marks) + '。';
    return (before.length ? '从圈了' + counts(before) + '变成' : '圈了') + counts(marks) + '。' + label(i) + (marks.includes(i) ? '有圈' : '没圈')
      + '，两端的树圈了' + ends + '棵。';
  }
  if (tool.days) {
    const short = touched.find(i => tool.days![i] < 7) ?? marks.find(i => tool.days![i] < 7);
    if (short !== undefined) {
      const full = marks.find(i => tool.days![i] === 7);
      return label(short) + (marks.includes(short) ? '圈着' : '已取消') + '，这一排印了' + tool.days[short] + '天'
        + (full === undefined ? '' : '，圈着的' + label(full) + '印了7天') + '。';
    }
  }
  return change + (between(marks, unit[tool.subject]) || '圈数从' + before.length + '变成' + marks.length + '。');
}

function contrast(tool: BookMathTool, before: BookGridPose, step: Step, start: number) {
  const after = step.pose;
  if (isWork(tool) && 'work' in before && 'work' in after) {
    const change = workWords(tool, after.values, step.input);
    return '之前' + workWords(tool, before.values) + '；' + (step.op === 'undo' ? '恢复到' : '这次') + change + '。';
  }
  if (tool.mode === 'mark' && 'marks' in before && 'marks' in after)
    return markChange(tool, before.marks, after.marks, step.indices);
  if (tool.mode === 'groups' && 'groups' in before && 'groups' in after)
    return '从' + before.groups + '组变成' + after.groups + '组，每组仍是' + tool.each + '个。';
  if (tool.mode === 'jump' && 'jumps' in before && 'jumps' in after) {
    const a = before.jumps.at(-1) ?? tool.start, b = after.jumps.at(-1) ?? tool.start;
    if (step.op === 'undo') return '撤掉了落在' + a + '的那一跳，现在停在' + b + '，留下' + after.jumps.length + '跳。';
    const back = before.jumps.length && b === (before.jumps.at(-2) ?? tool.start);
    return '从' + a + (b > a ? '往右' : '往左') + '跳到' + b + (back ? '，回到前一个位置，来回两跳都留着' : '') + '。';
  }
  if (tool.mode === 'share' && 'piles' in before && 'piles' in after) {
    const piles = after.piles, i = piles.findIndex((n, j) => n !== before.piles[j]);
    const left = tool.total - piles.reduce((sum, n) => sum + n, 0);
    if (i < 0) return '盘子从' + before.piles.length + '个变成' + piles.length + '个，还剩' + left + '个没分。';
    const other = piles.findIndex(n => n !== piles[i]);
    const now = before.piles[i] === undefined ? '新添的第' + (i + 1) + '盘还是空的'
      : '第' + (i + 1) + '盘从' + before.piles[i] + '个变成' + piles[i] + '个';
    return now + (other < 0 ? piles.length > 1 ? '，各盘一样多' : '' : '，第' + (other + 1) + '盘有' + piles[other] + '个')
      + (left ? '，还剩' + left + '个没分。' : '，全部分完。');
  }
  if (tool.mode === 'array' && 'bands' in before && 'bands' in after) {
    const describe = (p: typeof after) => !p.axis ? '没圈' : (p.axis === 'row' ? '横圈' : '竖圈')
      + p.bands.length + '组，每组' + (p.axis === 'row' ? tool.width : tool.height) + '格';
    return '从' + describe(before) + '变成' + describe(after) + '。' + between(after.bands, after.axis === 'row' ? '行' : '列');
  }
  if (tool.mode === 'rows' && 'rows' in before && 'rows' in after) {
    const i = after.rows.find(row => !before.rows.includes(row)) ?? before.rows.find(row => !after.rows.includes(row));
    if (i === undefined) return '';
    return '第' + (i + 1) + '排' + (after.rows.includes(i) ? '亮了' : '熄了') + '，现在亮着' + after.rows.length + '排。' + between(after.rows, '排');
  }
  if (tool.mode === 'slide' && 'shift' in before && 'shift' in after) {
    if (after.compare) {
      const diagram = gridChallenge(tool, after);
      if (!diagram) return '';
      if (!before.compare) return '从排齐的原图换到新图。新图的各排又错开了。';
      const previous = before.pick === undefined ? '' : '刚才指第' + (before.pick + 1) + '排，';
      if (after.pick === undefined) return '新图上' + previous + '现在没有指着的排。';
      const i = after.pick, n = diagram.rows[i][1];
      const j = diagram.rows.findIndex(([, m]) => m !== n);
      return '新图上' + previous + '现在指第' + (i + 1) + '排，有' + n + '格。'
        + (j < 0 ? '' : '第' + (j + 1) + '排有' + diagram.rows[j][1] + '格。');
    }
    if (after.point !== undefined) {
      const previous = before.compare ? '从新图退回，' : before.point === undefined ? '' : '原来指第' + (before.point + 1) + '排，';
      return previous + '现在指原图第' + (after.point + 1) + '排，' + tool.rows.length + '排仍对齐。';
    }
    if (before.point !== undefined && after.shift === before.shift) return '原图仍然对齐，刚才指的第' + (before.point + 1) + '排不再标亮。';
    const a = gridProgress(tool, before), b = gridProgress(tool, after);
    if (a?.mode !== 'slide' || b?.mode !== 'slide') return '';
    const side = (n: number) => !n ? '与固定排对齐' : '比固定排靠' + (n > 0 ? '右' : '左') + Math.abs(n) + '格';
    return '移动的排原来' + side(a.offset) + '，现在' + side(b.offset) + '。';
  }
  if (tool.mode === 'stair' && 'turns' in before && 'turns' in after) {
    const a = gridProgress(tool, before), b = gridProgress(tool, after);
    if (a?.mode !== 'stair' || b?.mode !== 'stair') return '';
    const change = before.turns === after.turns ? '移动' : '转动';
    if (a.overlap || b.overlap)
      return change + '橙色块，重叠从' + a.overlap + '格变成' + b.overlap + '格。';
    return change + '前后两块都没有重叠，橙色块仍有' + tool.cells.length + '格。';
  }
  if (tool.mode === 'ride' && 'cars' in before && 'cars' in after) {
    const left = rideLeft(tool, after).reduce((sum, n) => sum + n, 0);
    if (before.gathered !== after.gathered)
      return '已上车的座位没有变，剩下' + left + '人' + (after.gathered ? '从轿厢到了等候区' : '回到原舱') + '。';
    const i = after.cars.findIndex((car, j) => car.length !== before.cars[j]?.length);
    const part = i < 0 ? '车数从' + before.cars.length + '变成' + after.cars.length
      : '第' + (i + 1) + '辆车' + (before.cars[i] ? '从' + before.cars[i].length + '人变成' + after.cars[i].length + '人' : '刚添上，还是空车');
    return part + '，' + (left ? '还有' + left + '人没上车' : '所有人都上车了') + '。';
  }
  // 荷叶和梅花共用整题的图。换了小问或撤回了另一问的动作，不能把那一步说成本问刚做的。
  if (step.start !== start) return '';
  if (tool.mode === 'links' && 'lines' in before && 'lines' in after) {
    const i = tool.starts.indexOf(start);
    if (i < 0 || before.lines[i] === after.lines[i]) return '';
    const flower = (n: number) => n < 0 ? '没连线' : '连到' + tool.flowers[n].name;
    const now = after.lines[i], same = after.lines.findIndex((n, j) => j !== i && n === now);
    return tool.leaves[i].name + '原来' + flower(before.lines[i]) + '，现在' + flower(now) + '。'
      + (now >= 0 && same >= 0 ? tool.leaves[same].name + '也连到这朵花。' : step.reverse ? '这一笔从莲花起头。' : '');
  }
  if (tool.mode === 'petals' && 'paint' in before && 'paint' in after) {
    const i = tool.starts.indexOf(start);
    if (i < tool.printed || before.paint[i] === after.paint[i]) return '';
    const petals = (n: number) => n.toString(2).replaceAll('0', '').length;
    const other = after.paint.findIndex((n, j) => j >= tool.printed && j !== i && n && n !== petalMask(tool.flowers[j].length));
    return '第' + (i + 1) + '朵从' + petals(before.paint[i]) + '瓣红变成' + petals(after.paint[i]) + '瓣红。'
      + (other < 0 ? '' : '第' + (other + 1) + '朵还只染了一部分。');
  }
  return '';
}

export function cutPracticeFocus(state: BookCutState, tool: BookMathTool, start: number,
  at: Pick<BookCutState, 'moves' | 'open'> = state): string {
  const steps = cutStepsAt(state, at.moves), step = steps?.at(-1);
  if (!steps || !step || step.op === 'reset' || gridMode(step.pose) !== tool.mode) return '';
  if (step.op === 'undo') {
    // 撤销重来会整图恢复，不能说成只撤了一跳或只从某一盘收回了一个。
    // 连退几步时，略过已经抵消的动作对。看不见被撤的那一步就只留原始记录。
    let skip = 0, i = steps.length - 2;
    for (; i >= 0; i--) {
      if (steps[i].op === 'undo') skip++;
      else if (skip) skip--;
      else break;
    }
    if (i < 0 || steps[i].op === 'reset') return '';
  }
  const before = at.moves === 1 ? state.seed ?? gridStart(tool) : steps.at(-2)?.pose;
  if (!before || gridMode(before) !== tool.mode) return '';
  let fact = contrast(tool, before, step, start);
  // 先撤掉圈过的东西再换一种圈法，与直接在空图上起笔不同。只看紧邻的两笔，中间重来就断开。
  const prior = steps.at(-3)?.pose, previous = steps.at(-2);
  if (tool.mode === 'mark' && tool.subject === 'road' && step.op === 'mark' &&
      (previous?.op === 'undo' || previous?.op === 'mark') && prior && 'marks' in prior && prior.marks.length &&
      'marks' in before && !before.marks.length && 'marks' in step.pose) {
    const n = tool.items.length;
    const kind = (marks: number[]) => marks.every(i => i < n) ? '路段' : marks.every(i => i >= n) ? '树' : '';
    const from = kind(prior.marks), to = kind(step.pose.marks);
    if (from && to && from !== to) fact = '先圈' + from + '，' + (previous.op === 'undo' ? '退一步' : '擦掉') + '后改圈' + to + '。' + fact;
  }
  return fact ? '动手对照（' + (step.op === 'undo' ? '退一步后' : '最后一步') + '）' + fact : '';
}
