/**
 * 身体测量与记录。格子只示意上下两行、列名和单位。电视和课桌的数都附带假设，
 * 孩子的两次实测仍留在书上。量一圈时让带尺回到原点，不在图上画穿过身体的弦。
 */
import { after, counts, explain, label, line, piece, range, red, ruler, swipe, tap,
  type Item, type Move } from './book-distance-board.ts';
import { body, endpoints, loopFar, loopStart, spanX } from './book-body-points.ts';
import { distanceQuestions } from './book-distance-material.ts';

export function circleMoves(): Move[] {
  return [['从记号开始，沿着边先绕半圈。', tap(...loopFar), undefined, false],
    ['再绕另一半，回到同一个记号。', tap(...loopStart), undefined, false]];
}

function clothing(i: number, recording = false) {
  if (!i) {
    if (recording) return explain('两个人怎样合作？', [piece('小朋友', 115, 43, 123, 242),
      piece('小朋友', 547, 43, 123, 242), piece('软尺', 304, 40, 183, 128), piece('课本', 337, 179, 132, 122)],
      [['先商量用什么尺子。', tap(396, 103)], ['谁来记结果？', tap(410, 231)]],
      '先指给同伴看，从哪里量到哪里。选好尺子，一人量，一人记。', '先商量，再分工。', '一起量身体上的长度');
    return explain('买东西时，哪里要合身？', [body('衣裤'), piece('鞋', 276, 227, 171, 82)],
      [['想想鞋要合脚，该量哪里？', swipe([276, 309], [447, 309])]],
      '买鞋可以量脚长。再想想，买上衣和裤子要量哪些地方？', '鞋长和脚长有关。', '先想量哪个部位');
  }
  const part = (['身高', '肩宽', '腰围', '头围'] as const)[i - 1];
  const moves: Move[] = part === '头围' || part === '腰围' ? circleMoves()
    : [[i === 1 ? '站直，从地面往上看。' : '两肩放松，找找左右两头。', swipe(...endpoints[part])]];
  const ask = ['量身高，零刻度放在哪里？', '量肩宽，两头放在哪里？', '腰围的“围”字提醒了你什么？', '量头围为什么可以用软尺？'];
  const how = ['从脚下的地面竖直量到头顶。', '从一边肩头量到另一边肩头。', '软尺沿腰绕一圈，回到起点。', '软尺能沿着头绕一周。可以请家人帮忙。'][i - 1];
  return explain(recording ? ask[i - 1] : distanceQuestions.clothing![i - 1].ask, [body(part)], moves,
    how + (recording ? '把量到的数和单位记在' + part + '这一列。' : ''), how, part);
}

function table(title: string, names: string[], why: string, example: string) {
  const items: Item[] = [label(102, 118, '名称'), label(102, 243, '结果')];
  const w = 576 / names.length;
  names.forEach((name, i) => {
    const x = 188 + i * w;
    items.push(label(x + w / 2, 118, name, 32), label(x + w / 2, 243, '？'), line([x, 44], [x, 288], '#92bbca', 3));
  });
  items.push(line([30, 168], [764, 168], '#92bbca', 3));
  return explain(title, items, [['量完一项，结果记在哪里？', swipe([188 + w / 2, 137], [188 + w / 2, 201])]],
    why, example, '自己量，自己记');
}

function bodyRecord(i: number) {
  if (i < 5) return clothing(i, true);
  if (i === 5) return table('还想量哪个部位？', ['颈围', '……'],
    '颈围也是一周的长度。可以先留空，需要时请家人帮忙。也可以选自己方便量的部位。', '先选方便量的部位。');
  if (i === 6) return table('记结果时，除了数还要写什么？', ['身高', '肩宽', '腰围', '头围', '颈围'],
    '给量出的数带上单位，比如厘米。每量一处，就记在对应的一列。', '写数，也写单位。');
  return explain('右边两列还能加什么？', [body('手掌宽')], [['比如手掌宽，指一指两头。', swipe(...endpoints.手掌宽)]],
    '比如在上面写手掌宽。选好部位，量过之后再在下面记数和单位。', '也可以选别的部位。', '自选一项');
}

export function spans(n: number, y: number): Item[] {
  const size = 600 / n / 490;
  return range(n).map(j => body('拃', spanX(j, n) - 155 * size, y - 240 * size, size));
}
const spanMove = (n: number, i: number, y: number) => swipe([spanX(i, n), y], [spanX(i + 1, n), y]);

function stride(i: number) {
  if (!i) return explain(distanceQuestions.stride![0].ask, [body('上衣'), ...spans(3, 188)],
    [['第一拃停在哪里？', spanMove(3, 0, 188)], ['记住这里，接着量。', spanMove(3, 1, 188)],
      ['再接一拃。', spanMove(3, 2, 188)]],
    '下一拃从上一拃的终点开始。中间不留空，也不重叠。图里的衣服长三拃。', '从上一次的终点接。', '用手量衣服');
  if (i === 1) return explain(distanceQuestions.stride![1].ask, [body('锥桶')],
    [['从第一个锥桶走两步。', swipe([100, 288], [400, 288]), counts(2)],
      ['再走两步，摆下一个。', swipe([400, 288], [700, 288]), counts(2)]],
    '每一步尽量走得一样长。每走两步摆一个锥桶，相邻两个锥桶才会隔得差不多远。', '步子尽量一样长。', '用脚步量');
  return explain('你见过谁这样量东西？', [body('拃', 0, 80, .5), body('步', 400, 80, .5)],
    [['想想用手量桌边。', tap(201, 173)], ['再想想用脚步量走廊。', tap(591, 179)]],
    '一拃、一步，都把身体的一段当作尺子用，叫作身体尺。', '找找身边的例子。', '身体尺');
}

function partners(i: number) {
  if (!i) return explain('合作量身体尺，怎样分工？', [body('拃', 92, 2, .74), ruler([207, 180], 73, 5, 'blank')],
    [['先摆出两个指尖。', swipe([207, 180], [570, 180])]],
    '一个人摆好两端，另一个人量，记下数和单位。再交换一次，各记各的。', '轮流量，各自记。', '一起量一项');
  if (i <= 2) {
    const items: Item[] = [body('拃')];
    if (i === 1) items.push(ruler([155, 240], 70, 8, 'blank'));
    else items.push(line(...endpoints.拃, '#e7a521', 16), label(155, 299, '0'));
    return explain(i === 1 ? '直尺够长吗？' : '量一拃，软尺怎样放？', items,
      [['零对着拇指尖。', tap(...endpoints.拃[0])], ['沿着直线量到另一头。', swipe(...endpoints.拃)]],
      i === 1 ? '在纸上先标出两端。选一把够长的尺，零对着一个记号，读另一个记号的刻度。' :
        '把软尺拉直，零对拇指尖，在中指尖处读数。', '按自己的尺读数。', '找准指尖');
  }
  if (i === 3) return explain('短尺量不完，怎么办？', [body('庹', 0, 67, .51), body('步', 414, 68, .46), piece('卷尺', 327, 201, 123, 102)],
    [['一庹的两头在哪里？', swipe([39, 144], [369, 144])], ['再找一步的两头。', swipe([671, 173], [495, 173])]],
    '可以用长卷尺。一庹量两手的中指尖之间，一步量前后两只脚的脚尖之间。', '用合适的长尺。', '一庹和一步');
  if (i <= 5) return table(i === 4 ? '记下的数带上单位了吗？' : '右边两列想量什么？',
    i === 4 ? ['1 拃', '1 庹', '1 步', '1 脚'] : ['自选', '自选'],
    i === 4 ? '把数和单位一起记在名称下面。还没量的先留空，量过再写。' : '比如一指或一肘。在上面写名称，量好后记在下面。',
    i === 4 ? '结果要带单位。' : '按你的选择记。');
  if (i === 6) return explain('一庹和身高，怎样比？', [body('庹', 55, 94, .44), body('身高', 175, 0, 1)],
    [['先读出你的一庹有多长。', swipe([89, 160], [373, 160])], ['再找自己的身高。', swipe([725, 308], [725, 25])]],
    '先换成同一个单位。书里这位同学的一庹和身高差不多，你的结果要看自己的记录。', '比较自己的两个数。', '先看单位');
  return explain('再选两个长度比一比', [body('站姿'), line([334, 112], [319, 169], red, 6)],
    [['比如从肩头量到肘。', swipe([334, 112], [319, 169])], ['再看头顶到下巴。', swipe([400, 25], [400, 101])]],
    '书里另一位同学的上臂和头差不多长。你也可以自己挑两项，说说你的两个读数相差多少。', '用自己的测量结果说。', '比较长度');
}

function objectRecord(i: number) {
  if (i === 0 || i === 2 || i === 3) {
    const items: Item[] = [piece('课桌', 100, 189, 600, 132), ...spans(2, 189)];
    if (i === 3) items.push(label(400, 38, '假如一拃约 15 厘米', 29));
    const moves: Move[] = [['从桌边的一头开始。', spanMove(2, 0, 189)], ['从刚才的终点再量。', spanMove(2, 1, 189)]];
    return explain(['想量什么，用哪种身体尺？', '', '第三列记什么？', '还缺哪个数，才能换成厘米？'][i], items, moves,
      i === 3 ? '要知道量的人一拃约几厘米。比如量了两拃，一拃约十五厘米，就算十五加十五。量完填自己的数。' :
        i === 2 ? '从上一拃的终点接着量，不漏也不叠。第三列记大约几拃。图里是两拃，你按自己量的记。' :
          '比如量桌面宽，试试用一拃接一拃，看看这样方便不方便。', i === 3 ? '例子里要加两次。' : '按你量的记。', '桌面宽的例子');
  }
  if (i === 1) return explain('前两列分别记什么？', [label(210, 94, '量什么'), label(593, 94, '用什么量'), line([400, 45], [400, 285]),
    after(1, label(210, 239, '桌面宽')), after(2, label(593, 239, '拃'))],
    [['第一列，说出量的物品。', tap(210, 173)], ['再说用的身体尺。', tap(593, 173)]],
    '比如量桌面宽，用拃量。第一列写桌面宽，第二列写拃。你按自己的选择记。', '物品和身体尺。', '举个例子');
  if (i === 4) {
    const items: Item[] = [body('电视'), ...spans(6, 180), after(1, label(400, 58, '假如一拃约 15 厘米', 32))];
    const moves: Move[] = [['量了六拃，还要知道什么？', tap(401, 223)]];
    range(3).forEach(j => moves.push(['每两拃放在一起看。', swipe([100 + j * 200, 180], [300 + j * 200, 180])]));
    return explain('电视机宽六拃，大约几厘米？', items, moves,
      '先问他的一拃有多长。假如一拃约十五厘米，每两拃约三十厘米。六拃是三个三十厘米，电视机宽约九十厘米。',
      '例子里约 90 厘米。', '要先知道一拃有多长');
  }
  const items: Item[] = [];
  for (const n of [3, 4]) {
    const y = n === 3 ? 115 : 264;
    items.push(piece('黑板', 100, y, 600, 35));
    range(n).forEach(j => items.push(body('庹', spanX(j, n) - 77 * (600 / n / 646), y - 151 * (600 / n / 646), 600 / n / 646)));
  }
  return explain('同样长的黑板，谁的一庹长？', items, [['先数上面量了几庹。', swipe([100, 115], [700, 115]), counts(3)],
    ['再数下面量了几庹。', swipe([100, 264], [700, 264]), counts(4)]],
    '同样长的黑板，两个人都没漏也没叠。量三庹就够的那个人，每一庹更长。', '次数少的那个人一庹长。', '比同一段距离');
}

export const records = { clothing, bodyRecord, stride, partners, objectRecord };
