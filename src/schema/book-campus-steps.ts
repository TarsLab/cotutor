/**
 * 校园小导游逐问跟学。校园地图的北固定在上方，人物转向时改变的是他的左右。
 * 纸牌转动时，人留在原地。地点移动与方向牌转动都用教具上的真实起落点。
 */
import type { CampusPlan } from './book-activity.ts';
import type { LessonFrame } from './book-lesson-steps.ts';
import { campusMap, directions, hands, places, sides } from './book-campus-material.ts';
import { campusAt, cardAt, center, crossAt } from './book-campus-points.ts';
import { drag, story, swipe, tap, type Action } from './book-lesson-story.ts';
import { enquiry, type Enquiry } from './book-campus-enquiry.ts';

type Walk = { view: 'walk'; path: number[]; placement: boolean };
type Turn = { view: 'turn'; turns: number[]; hand?: number };
type Body = { view: 'body'; face: number; targets: number[]; sun: boolean };
type Card = { view: 'card'; tops: number[]; known: number[]; targets: number[]; spin?: number; observer?: boolean };
type Tool = { view: 'tool'; compass: boolean };
export type CampusPicture = { kind: 'campus' } & (Walk | Turn | Body | Card | Tool | Enquiry);

function walk(title: string, path: number[], hints: string[], why: string, demo: string, placement = false) {
  const { frames, add, show } = story(title, { kind: 'campus', view: 'walk', path, placement });
  hints.forEach((hint, j) => {
    const from = campusAt(path[j]);
    const move = placement || path.length === 1 ? tap(...from) : swipe(from, campusAt(path[j + 1]));
    add('move', hint, hint, move);
  });
  show(why, why, demo);
  return frames;
}

function facing(i: number) {
  if (!i) return walk('从大门往北，会经过哪里？', [7, 4, 1], ['先在图上找到大门。', '经过操场，接着往北。'],
    '从大门往北，经过操场，到教学楼。', '大门 → 操场 → 教学楼');
  if (i === 5) return walk('换个朝向，教学楼会换位置吗？', [4, 1], ['从操场找到教学楼。'],
    '从操场看，教学楼一直在北面。', '教学楼在操场北面。');
  const hand = i === 2 ? 0 : i === 3 ? 1 : undefined;
  const turns = hand === undefined ? [0, 1, -1] : [0, hand ? -1 : 1];
  const title = ['先问清他面朝哪里', '转向图书馆，哪只手指向教学楼？', '转向体育馆，哪只手指向教学楼？', '说左边和右边，都有可能吗？'][i - 1];
  const { frames, add, show } = story(title, { kind: 'campus', view: 'turn', turns, hand });
  const side = (turn: number) => (turn + 4) % 4;
  turns.slice(1).forEach((turn, j) => {
    const hint = turn === 1 ? '面朝教学楼，向右转。' : j ? '转过身，朝体育馆看。' : '面朝教学楼，向左转。';
    add('turn', hint, hint, drag(crossAt(side(turns[j]), 75), crossAt(side(turn), 75)));
  });
  if (hand !== undefined) {
    const place = campusMap[hand ? 3 : 5];
    add('ready', '手伸开，看教学楼这一边。', '面朝' + place + '，靠教学楼的是哪只手？', tap(...crossAt(0, 65)));
    const answer = '教学楼在我的' + hands[hand] + '边。';
    show('面朝' + place, '面朝' + place + '，' + answer, answer);
  } else if (i === 1) show('站在同一处，也能朝不同方向。', '说左边和右边前，先问清他面朝哪里。', '先说位置，再说朝向。');
  else show('站的位置不变，朝向变了。', '面朝图书馆时在左边，面朝体育馆时在右边。', '朝向相反，左右也就反过来。');
  return frames;
}

function body(face: number, targets: number[], title: string, hints: string[], why: string, demo: string, sun = false) {
  const { frames, add, show } = story(title, { kind: 'campus', view: 'body', face, targets, sun });
  targets.forEach((d, j) => add('move', hints[j], hints[j], swipe(center, crossAt(d, 126))));
  show(why, why, demo);
  return frames;
}

function sunrise(i: number) {
  if (i === 1) return body(1, [1], '图中太阳从哪边升起？', ['找找太阳升起的地方。'],
    '太阳大约从东边升起，小明面前大约是东。', '前面大约是东。', true);
  if (i === 2) return body(1, [3, 0, 2], '面朝东，其他三面呢？', ['先看背后。', '再伸出左手。', '最后伸出右手。'],
    '面朝东，背后是西，左手边是北，右手边是南。', '后西　左北　右南');
  const { frames, add, show } = story(i ? '图上的指南针怎么读？' : '清晨可以借什么认方向？',
    { kind: 'campus', view: 'tool', compass: !!i });
  if (i) {
    add('swipe', '从红色针尖看向另一头。', '找找红色针尖指着的字，另一头又是哪面？', swipe([400, 68], [400, 272]));
    show('这幅图上红色针尖指北。', '这幅指南针图上，红色针尖指北，另一头指南。', '红色针尖指北。');
  } else {
    add('ready', '先看日出图。', '小明想到太阳升起的方向。', tap(203, 126));
    add('ready', '图上还有哪件工具？', '有一样工具可以帮助我们辨别方向。', tap(607, 170));
    show('可以看看图中的日出和指南针。', '小明可以用日出的方向，也可以用指南针。', '日出　指南针');
  }
  return frames;
}

function record(i: number) {
  if (!i) return body(0, [0], '在自己的校园里选个观察点', ['和同伴一起确认北面。'],
    '先说站在哪里，再用指南针确认北面。', '站定，面向北。');
  if (i <= 3) {
    const name = ['身后', '左边', '右边'][i - 1], d = [2, 3, 1][i - 1];
    const answer = name + '是' + directions[d] + '。';
    const hint = ['看和正面相反的一边。', '伸出左手。', '伸出右手。'][i - 1];
    return body(0, [d], '面向北，' + name + '是哪面？', [hint],
      '面朝北，' + answer, answer);
  }
  if (i <= 5) {
    const horizontal = i === 4;
    return body(0, horizontal ? [1, 3] : [2, 0], horizontal ? '先选一对相反的方向' : '还有哪两个方向相对？',
      horizontal ? ['先伸出右手。', '再伸出另一只手。'] : ['看看身后。', '正前方与它相对。'],
      horizontal ? '比如东与西相对。' : '南与北相对，两对也能交换顺序写。', horizontal ? '东与西相对。' : '南与北相对。');
  }
  return body(0, [1, 2, 3, 0], '记录自己校园里的景物', ['先看看东面。', '再看南面。', '接着看西面。', '最后看北面。'],
    '站在同一个地方，看见什么记什么，还没看到的先留空。', '写下自己看到的景物。');
}

type Instruction = [string, Action];
function card(p: Omit<Card, 'view'>, title: string, moves: Instruction[], why: string, demo: string) {
  const { frames, add, show } = story(title, { kind: 'campus', view: 'card', ...p });
  moves.forEach(([ask, action]) => add('turn', ask, ask, action));
  show(why, why, demo);
  return frames;
}
const edge = (from: number, to: number, n = 1, i = 0) => swipe(cardAt(from, n, i), cardAt(to, n, i));
const sideOf = (top: number, d: number) => (d - top + 4) % 4;

function makeCard(i: number) {
  if (!i) return card({ tops: [1], known: [], targets: [0], observer: true }, '面向东，纸的远边写什么？',
    [['找离自己最远的一条边。', tap(...cardAt(0))]], '你面朝东，纸的远边就写东。', '远边写东。');
  if (i === 1) return card({ tops: [1], known: [0], targets: [2, 1, 3], observer: true }, '远边写东，接着写哪一边？',
    [['先找和东相对的一边。', edge(0, 2)], ['再看右手边。', tap(...cardAt(1))], ['最后看左手边。', edge(1, 3)]],
    '面向东，近边写西，右边写南，左边写北。', '上东　右南　下西　左北');
  return card({ tops: [0], known: [0, 1, 2, 3], targets: [], spin: -1, observer: true }, '人不转，怎样把方向牌对齐？',
    [['只转纸，让东字回到远边。', drag(cardAt(1), cardAt(0))]],
    '人还面向东。把纸向左转四分之一圈，东又回到远边。', '远东　近西　左北　右南');
}

function rotated(i: number) {
  if (!i) return card({ tops: [1, 2, 3, 0], known: [1], targets: [3] }, '四块牌的东都在同一边吗？',
    [['先看第一块的东和西。', edge(0, 2, 4)], ['再看第二块。', edge(3, 1, 4, 1)]],
    '东字的位置换了，西还是在它的对面。', '东与西相对。');
  if (i <= 4) {
    const top = i % 4, east = sideOf(top, 1), south = sideOf(top, 2);
    const answer = '南在' + sides[south] + '边。';
    return card({ tops: [top], known: [east], targets: [south] }, '第 ' + i + ' 块牌，南在哪边？',
      [['从东开始，顺时针走一格。', edge(east, south)]],
      '东在' + sides[east] + '边，顺时针走一格，' + answer, answer);
  }
  if (i === 5) return card({ tops: [1, 2], known: [1, 2], targets: [3, 0] }, '转了方向牌，什么没有变？',
    [['找东的对面。', edge(0, 2, 2)], ['找南的对面。', edge(0, 2, 2, 1)]],
    '不管纸牌怎么转，东和西相对，南和北相对。', '东西相对　南北相对');
  if (i === 6) return card({ tops: [1], known: [0, 1, 2, 3], targets: [1, 2, 3, 0], spin: -1 }, '从东开始，顺时针读一圈',
    [['东的下一站是哪里？', edge(0, 1)], ['再转一格。', edge(1, 2)], ['接着读。', edge(2, 3)], ['回到东。', edge(3, 0)],
      ['把牌转一转，再从东开始读。', drag(cardAt(1), cardAt(0))]],
    '纸转了，顺时针还是东、南、西、北，再回到东。', '东 → 南 → 西 → 北 → 东');
  return card({ tops: [3], known: [1], targets: [3, 2, 0] }, '右边写北，怎样补全这张牌？',
    [['先填北的对面。', edge(1, 3)], ['从北顺时针走一格。', edge(1, 2)], ['最后找东的对面。', edge(2, 0)]],
    '右边是北，左边是南，下面是东，上面是西。', '左南　上西　下东');
}

function northMap(i: number) {
  if (!i) return card({ tops: [0], known: [0], targets: [2] }, '方图上边写北，下边呢？',
    [['看北的对面。', edge(0, 2)]], '北和南相对，下边写南。', '上北　下南');
  if (i === 1) return card({ tops: [0], known: [0, 2], targets: [3, 1] }, '上北下南，左右两边怎么填？',
    [['把脸朝向北字，伸出左手。', tap(...cardAt(3))], ['再伸右手。', edge(3, 1)]],
    '上北，下南，左边是西，右边是东。', '左西　右东');
  return card({ tops: [3], known: [0, 1, 2, 3], targets: [], spin: -1 }, '换张地图，先看什么？',
    [['先把指北的那一边转到上面。', drag(cardAt(1), cardAt(0))]],
    '先找指北标记。让北朝上，再从右边找东。', '先认准北。');
}

const [gate, yard, school, hall, library] = places.map(place => campusMap.indexOf(place));
function plan(i: number) {
  if (!i) return walk('导游从哪里接客人？', [gate], ['在图上找学校的大门。'], '比如先从大门接客人，再问他们想去哪儿。', '大门在南边。', true);
  if (i === 1) return walk('在方向牌上标出地点', [yard, school, hall, library], ['大门往北是什么？', '再往北标出教学楼。', '教学楼东边是哪儿？', '操场东边是哪儿？'],
    '大门往北是操场和教学楼。它们的东边分别是图书馆和多功能厅。', '画自己的图时，按实际位置标。', true);
  if (i === 2) return walk('从大门往北走', [gate, yard, school], ['从大门出发。', '经过操场，继续往北。'],
    '从大门往北，经过操场，先到教学楼。', '大门 → 操场 → 教学楼');
  if (i === 3) return walk('到了教学楼，接着往哪走？', [school, hall], ['从教学楼沿横箭头看。'], '在教学楼转向东，到多功能厅。', '教学楼 → 多功能厅');
  return walk('从大门去图书馆，在哪儿转？', [gate, yard, library], ['向北走到操场。', '在操场往哪边转？'],
    '这次走到操场就向东转，图书馆在操场东面。', '大门 → 操场 → 图书馆');
}

function host(i: number) {
  if (!i) return walk('怎样开头，让游客知道起点？', [gate], ['先指图上的大门。'], '欢迎大家，咱们现在站在学校大门口。', '先说清楚从哪儿出发。');
  if (i === 1) return walk('从校门向北介绍沿途景物', [gate, yard], ['先看看前面是哪儿。'], '咱们从大门向北走，前面就是操场。', '前面是操场。');
  if (i === 2) return walk('站在操场，面朝北', [3, yard, library], ['先从西边看起。', '再看东边。'],
    '西边是体育馆，东边是图书馆。继续向北就到教学楼。', '西边体育馆　东边图书馆');
  if (i === 3) return walk('客人想去多功能厅', [yard, school, hall], ['先说在哪里转弯。', '再指给客人看。'],
    '请大家走到教学楼，再转向东。前面就是多功能厅。', '到了教学楼，再向东转。');
  return walk('回想你当导游的经过', [gate, yard, library], ['指指你停下来的地方。', '想想你是怎么介绍的。'],
    '说说你在哪儿停、怎么说，同伴又是怎么走的。', '请同伴试着走一遍。');
}

export function campusSteps({ task }: CampusPlan, i: number): LessonFrame[] {
  switch (task) {
    case 'facing': return facing(i);
    case 'sunrise': return sunrise(i);
    case 'record': return record(i);
    case 'makeCard': return makeCard(i);
    case 'rotate': return rotated(i);
    case 'map': return northMap(i);
    case 'plan': return plan(i);
    case 'host': return host(i);
    default: return enquiry(task, i);
  }
}

// 每步只记已经读出或摆好的位置。换一张牌复习时，示范中再次出现的字也计入帮助。
export function campusReveal(plan: CampusPlan, i: number, step: number) {
  const { task, fields, page } = plan;
  if (!fields[i]) return [];
  const frame = campusSteps(plan, i)[step];
  if (!frame) return [];
  let visible = frame.demo ? fields[i] : [];
  if (task === 'facing' && i === 4 && frame.demo) visible = [0, 1];
  if (task === 'sunrise' && i === 2) visible = [0, ...fields[i].slice(0, step)];
  if (task === 'record' && (i === 4 || i === 5) || task === 'plan') visible = fields[i].slice(0, step);
  if (task === 'makeCard' && i === 1) visible = [0, ...[2, 1, 3].slice(0, step)];
  if (task === 'makeCard' && i === 2 && frame.demo) visible = [0, 1, 2, 3];
  if (task === 'rotate' && i === 5) visible = [0, 1];
  if (task === 'rotate' && i === 6) visible = frame.demo ? [0, 1] : [0];
  if (task === 'rotate' && i === 7 && step) visible = [2, ...[4, 6, 5].slice(0, step)];
  if (task === 'map' && i === 1) visible = [0, ...fields[i].slice(0, step)];
  if (task === 'map' && i === 2 && frame.demo) visible = [0, 1, 2];
  const ids = plan.groups.flat();
  return visible.map(id => page + '.' + ids[id]);
}
