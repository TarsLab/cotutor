/**
 * 量桌子、跨步和实测记录。图中身长和动作只说明量的方向与接法，
 * 不给孩子自己的教室、身高、鞋、绳子或文具编造数值。
 */
import { after, counts, drag, explain, label, line, piece, range, red, ruler, swipe, tap, teal,
  type Article, type Item, type Move, type Point } from './book-distance-board.ts';

function footprints(i: number) {
  const feet = i < 2;
  const items: Item[] = feet ? [piece('木棍', 100, 25, 600, 111)] : [piece('课桌', 120, 38, 348, 268)];
  range(4).forEach(j => items.push(feet ? piece('脚印', 100 + 150 * j, 164, 150, 96) : piece('铅笔', 552, 306 - 67 * j, 67, 16, -90)));
  const moves: Move[] = [];
  if (!(i % 2)) moves.push([feet ? '一个脚印是一个脚长。' : '从地面上的第一根开始。', feet ? tap(176, 203) : tap(560, 275)]);
  moves.push([feet ? '沿着木棍数脚印。' : '从地面一直数到桌面。', feet ? swipe([100, 281], [700, 281]) : swipe([604, 306], [604, 38]), counts(4)]);
  return explain(feet ? '木棍有几个脚长？' : '课桌有几根铅笔高？', items, moves, feet ? '四个脚印首尾接着，木棍有四个脚长。' :
    '四根一样长的铅笔，从地面排到桌面。单位不同，光看数字不能比长短。', feet ? '4 个脚长。' : '4 根铅笔长。', '一份一份数');
}

function spans(i: number) {
  if (!i) return explain('没有尺子，可以用什么量？',
    [piece('平伸双臂', 43, 53, 242, 198), piece('一拃', 327, 78, 160, 150), piece('脚印', 561, 107, 163, 111)],
    [['看看伸开的双臂。', tap(162, 125)], ['还能用到身体的哪些地方？', swipe([342, 149], [664, 149])]],
    '有人伸开双臂，有人张开手，还有人用脚来量。', '双臂、手、脚。');
  if (i === 1) return explain('两臂平伸，一庹从哪里到哪里？', [piece('平伸双臂', 145, 17, 510, 304)],
    [['找到两只手的中指尖。', swipe([145, 133], [655, 133])]], '从一个中指尖到另一个中指尖，叫一庹。', '一庹（tuǒ）');
  if (i === 2) return explain('一拃是哪两个指尖之间？', [piece('一拃', 235, 54, 330, 271)],
    [['张开一只手，找两个指尖。', swipe([235, 89], [565, 64])]], '从拇指尖到中指尖，是自己的一拃。', '一拃（zhǎ）');
  if (i === 3) return footprints(0);
  const items: Item[] = [], moves: Move[] = [];
  const row = (y: number, n: number, title: string) => {
    const w = 570 / n;
    items.push(label(80, y - 20, title, 30), line([165, y], [735, y]));
    range(n).forEach(j => items.push(piece(i === 7 ? '纸条' : '一拃', 165 + j * w, y - 95, w, 92)));
    if (i === 4) {
      moves.push(['记住这一拃量到的地方。', swipe([165, y], [165 + w, y])], ['从这个记号接着量。', swipe([165 + w, y], [165 + w * 2, y])]);
    } else moves.push(['看看' + title + '量了几次。', swipe([165, y], [735, y]), counts(n)]);
  };
  row(i < 6 ? 213 : 130, 5, '孩子');
  if (i >= 6) row(291, i === 7 ? 5 : 3, '老师');
  return explain(['第二拃从哪里接？', '每次量的是多长？', '桌子一样长，谁的一拃长？', '怎样量才好比较？'][i - 4], items, moves,
    ['第二拃从第一拃的终点量起，不留空，也不重叠。', '小朋友量了五拃，每次量的都是自己的一拃。', '孩子量了五拃，老师只量三拃。老师的一拃长，量的次数少。', '都用同一根纸条。一份的长度相同，结果才方便比较。'][i - 4],
    ['接着记号量。', '每次一拃。', '老师的一拃长。', '用一样长的单位。'][i - 4]);
}

function pace(i: number) {
  if (!i) return explain('用庹量墙，下一庹从哪儿开始？',
    [piece('平伸双臂', 62, 56, 290, 254), piece('平伸双臂', 352, 56, 290, 254), line([62, 133], [732, 133]), line([352, 108], [352, 175], red)],
    [['把第一庹量到的地方记下来。', swipe([62, 133], [352, 133])], ['再量下一庹。', swipe([352, 133], [642, 133])]],
    '从一只手的指尖量到另一只手的指尖。做个记号，接着量，不足一庹的部分也要说出来。', '从上次的记号量起。');
  return explain('用步量一段路', [label(98, 75, '起点'), label(703, 75, '终点'), ...range(5).map(j => piece('脚印', 94 + j * 122, 101 + j % 2 * 86, 118, 73))],
    [['定好起点和终点。', swipe([94, 284], [700, 284])]], '每一步尽量一样长。走到终点，数一数大约走了多少步。', '按自己走的步数说。');
}

function board(i: number) {
  const items: Item[] = [piece('黑板', 82, 29, 636, 162)];
  const moves: Move[] = [];
  if (!i) moves.push(['沿着黑板的下边。', swipe([82, 191], [718, 191])]);
  if (i === 1 || i === 2) {
    const n = i === 1 ? 8 : 3, w = 636 / n;
    range(n).forEach(j => items.push(piece('纸条', 82 + j * w, 194, w, 47, 0, j % 2 ? '#a6d7de' : '#ffcf7e')));
    moves.push([i === 1 ? '用短尺接着量，要挪几次？' : '换把长尺，再试一试。', swipe([82, 249], [718, 249])]);
  }
  if (i === 3) {
    const scale = ruler([294, 191], 53, 4, 'blank');
    scale.move = { from: [82, 191], angle:0, step:1 };
    items.push(scale, after(1, line([294, 148], [294, 191], red)));
    moves.push(['沿下边先量一米，做记号。', swipe([82, 191], [294, 191])], ['下一次的零对准哪里？', drag([82, 191], [294, 191]), undefined, false]);
  }
  if (i === 4) {
    items.push(label(240, 276, 'cm', 50), label(562, 276, 'm', 50));
    moves.push(['在两个写法里找一找。', tap(562, 255)]);
  }
  return explain(['量黑板的长，沿哪条边量？', '短尺能一次量完吗？', '换成米尺会怎样？', '下一米从哪里接？', '米用哪个字母表示？'][i], items, moves,
    ['可以沿着黑板的下边，从左端量到右端。', '短尺要接着量很多次，别漏掉一段。', '米尺一次能量一米，接着量的次数少。', '量完一米做个记号。零对准这个记号，再往右量。', '量长的物体常用米。图中右边这个小写字母表示米。'][i],
    ['沿下边量。', '短尺要挪好多次。', '米尺更方便。', '零对准刚量到的地方。', '米写作 m。'][i]);
}

function height(i: number) {
  const items: Item[] = [piece('黑板', 68, 57, 392, 186), piece('小朋友', 553, 34, 122, 264), line([505, 298], [742, 298])];
  const across: Move = ['沿黑板下边，从左到右。', swipe([68, 243], [460, 243])];
  const up: Move = ['从脚底量到头顶。', swipe([706, 298], [706, 34])];
  const moves: Move[] = !i ? [across, up] : i === 1 ? [across] : i === 2 ? [up] : [['找最后一个整米的记号。', swipe([706, 104], [706, 34])]];
  if (i >= 2) items.push(line([671, 104], [740, 104], red));
  return explain(['黑板和身高分别怎么量？', '和同伴量黑板', '身高里有几个整米？', '厘米格里记哪一段？'][i], items, moves,
    ['量黑板的长，沿下边横着量。量身高，从脚底竖着量到头顶。', '零对着左端，沿下边拉直。读右端的数，在书上记下黑板大约有几米。', '请人帮忙，站直，眼睛平视。量到头顶，在米前面记整米数。', '从最后一个整米的记号量到头顶。多出多少厘米，就在厘米前记多少。'][i],
    ['横着量长，竖着量高。', '记黑板大约几米。', '先记整米数。', '再记多出的厘米数。'][i], '按自己的实测记录');
}

function rope(i: number) {
  const scale = ruler([i ? 400 : 100, 151], 75, 4, 'blank');
  const moves: Move[] = [['从绳头量一米，做记号。', swipe([100, 151], [400, 151])]];
  if (i) {
    scale.move = { from: [100, 151], angle:0, step:1 };
    moves.push(['把零挪到记号处。', drag([100, 151], [400, 151]), undefined, false], ['再量一米。', swipe([400, 151], [700, 151])]);
  }
  return explain(i ? '再接一米，零对准哪里？' : '绳上哪里做记号？',
    [piece('绳子', 100, 80, 629, 76), scale, after(1, line([400, 66], [400, 139], red)), label(250, 288, '1 米'), ...(i ? [after(3, label(549, 288, '1 米'))] : [])],
    moves, i ? '把米尺的零放在第一处记号上，再量一米。从绳头到第二个记号是两米。' : '把绳子拉直，米尺的零和绳头对齐。在一米的地方做记号。', i ? '两个 1 米是 2 米。' : '绳头到记号是 1 米。');
}

function survey(measure: boolean) {
  const a: Point = measure ? [400, 92] : [216, 171], b: Point = measure ? [400, 252] : [567, 171];
  const arrow = measure ? swipe([400, 123], [400, 196]) : swipe([a[0], 191], [b[0], 191]);
  return explain('先估计，还是先量？', [label(...a, '估计'), label(...b, '测量')],
    [['先想有多长，再拿尺子核对。', arrow]],
    '先留下自己的估计，量过之后再记实测。两个结果都留下，想想差在哪里。', '先估计，再测量。');
}

function estimate(i: number) {
  if (!i) return survey(false);
  const n = i <= 2 ? 0 : i <= 4 ? 1 : i <= 6 ? 2 : 3;
  const name: Article = (['橡皮', '铅笔', '课本', '绳子'] as const)[n], h = [100, 48, 172, 57][n];
  const rest = i === 8 || i === 10;
  const items: Item[] = [piece(name, 104, 205 - h, 592, h)];
  if (n === 3) items.push(line([521, 159], [521, 239], red));
  const x = rest ? 521 : 104, u = n === 3 && !rest ? 521 : 696;
  const asks = ['橡皮有几个食指宽？', '橡皮长边从哪里量？', '铅笔有几块橡皮长？', '笔尖算进去吗？', '用什么估计数学书的长边？', '能量屏幕上的书吗？',
    '跳绳拉直，估有几个整米？', '整米以外还多长？', '米尺怎样接着量？', '绳尾这段怎么量？'];
  const why = ['想想自己一指有多宽，估出橡皮长。', '零对着一端，读另一端。', '用熟悉的橡皮长度来估。', '要从笔尾一直量到笔尖。', '拿铅笔比画一下，先记估计。',
    '屏幕会缩放。零对着纸质书的一个角，沿长边量到另一角。', '比画一米，先估计整米数。', '再估计剩下的一段有几厘米。', '量一米做个记号，零对着记号接着量，数一数整米。', '从最后一个整米记号量到绳尾，记下厘米数。'];
  const guess = [1, 3, 5, 7, 8].includes(i);
  items.push(label(400, 301, guess ? '先估计' : '实物测量'));
  return explain(asks[i - 1], items, [[rest ? '只看最后多出来的一段。' : '想好从哪儿到哪儿。', swipe([x, 218], [u, 218])]], why[i - 1],
    guess ? '留下自己的估计。' : '按实际量到的写。', '在纸书上记录');
}

function practice(i: number) {
  if (!i) return survey(true);
  const j = Math.floor((i - 1) / 2), guess = i % 2;
  const name: Article = (['鞋', '门', '平伸双臂'] as const)[j], w = [436, 192, 513][j];
  const x = 400 - w / 2, y = [217, 244, 123][j];
  const hint = ['从后跟到鞋尖。', '从门的左边到右边。', '从一个中指尖到另一个中指尖。'][j];
  return explain(['鞋长和 10 厘米比', '教室门宽和 1 米比', '两臂平伸和 1 米比'][j],
    [piece(name, x, [67, 19, 26][j], w, [158, 225, 255][j]), label(400, 321, guess ? '估计' : '测量', 30)],
    [[hint, swipe([x, y], [x + w, y])]], guess ? hint + '先估计，在纸书上圈出自己的想法。' : hint + '量过再比较，圈出自己的结果。要是正好一样长，也可以在旁边写出来。',
    guess ? '先保留估计。' : '实测后再比较。');
}

function edges(i: number) {
  const a: Point = [210, 71], b: Point = i === 2 ? [210, 272] : [568, 71];
  return explain(['身边有什么直边？', '第一行，怎样记？', '第二行，再换一条边'][i],
    [piece('课本', 210, 71, 358, 201), line(a, b, red, 8)], [['沿直边从一个角到另一个角。', swipe(a, b)]],
    ['比如作业本的长边，从头到尾是直的，可以看作线段。', '左格写清物品和哪条边。让零对准一个角，在另一个角读数，右格记下长度和单位。', '还可以量同一个本子的短边。写清这次量的边和实际量到的长度，别忘了单位。'][i],
    '用真尺量自己的物品。');
}

function chain(i: number) {
  const items: Item[] = [line([104, 204], [696, 204]), line([104, 182], [104, 233]), line([696, 182], [696, 233]), label(400, 284, '1 米')];
  const moves: Move[] = [['先找到一米的两头。', swipe([104, 204], [696, 204])]];
  if (i) {
    const name = i === 1 ? '铅笔' : '筷子';
    items.push(piece(name, 104, 106, 116, 38), piece(name, 220, 106, 116, 38), label(432, 129, '……'), line([630, 156], [730, 156], teal), line([696, 80], [696, 200], red, 4, true));
    moves.push(['比较少一点和多一点，哪种更接近？', swipe([630, 156], [730, 156])]);
  }
  return explain(['怎样摆满一米？', '大约几支铅笔？', '大约几根筷子？'][i], items, moves,
    i ? '选差不多长的，一件接一件。比一比少的和多的哪段更短。按更接近一米的摆法数，一样近可以都记。' :
      '沿着米尺从零开始，一件接一件，中间不留空，也别叠起来。', '按自己用的物品记。');
}

export const observe = { spans, pace, board, height, rope, footprints, estimate, practice, edges, chain };
