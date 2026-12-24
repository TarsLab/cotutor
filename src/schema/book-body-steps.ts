/**
 * 身体尺跟学复用量长课的逐帧动作和图尺。头长只读书上的人物格线；
 * 古文中的步和日常数步分开说明。实测和举例在 book-body-records.ts。
 */
import { after, counts, explain, label, line, num, piece, range, red, swipe, tap, teal, type Item, type Move } from './book-distance-board.ts';
import { ancientX, body, endpoints, headBottom, headX, headY, roadStops, unitNames } from './book-body-points.ts';
import { circleMoves, records } from './book-body-records.ts';
import { distanceQuestions, fitMatch, fitObjects, fitTargets } from './book-distance-material.ts';

const unitNotes = [
  ['横着看，还是竖着看？', '一指量的是宽。从一根手指的一边，横着量到另一边。', '一根手指的宽。'],
  ['从中指尖往下，在哪里停？', '手伸直，从中指尖量到手腕，这一段是一手。', '中指尖到手腕。'],
  ['两头在同一只脚上吗？', '一脚量同一只脚。从脚后跟到脚趾最前端。', '同一只脚的脚跟到脚尖。'],
  ['比一手多了哪一段？', '一肘从中指尖到胳膊肘。比一手多了手腕到肘的这一段。', '中指尖到肘。'],
  ['手张开，找出两个指尖。', '按照书上的图，一拃从张开的拇指尖量到中指尖。', '拇指尖到中指尖。'],
  ['两臂向左右平伸，找找两头。', '两臂平伸，从一只手的中指尖到另一只手的中指尖，就是一庹。', '两手的中指尖之间。'],
  ['迈一步，两头各在哪只脚上？', '自然迈一步。从后面那只脚的脚尖量到前面那只脚的脚尖，两头在不同的脚上。', '后脚尖到前脚尖。'],
];
function bodyUnits(i: number) {
  if (!i) return explain('身体尺的两头在哪里？', [body('手', 0, 80, .5), body('脚', 400, 80, .5)],
    [['选一幅图，找出一头。', tap(202, 92)], ['另一头在哪里？', tap(202, 227)]],
    '有的身体尺量宽，有的量长。先在图上找出两端，再在自己身上比画。', '先看两头。', '按图比画');
  const name = unitNames[i - 1], [hint, why, demo] = unitNotes[i - 1];
  const [a, b] = endpoints[name];
  return explain('找一找，' + distanceQuestions.bodyUnits![i - 1].ask + '有多长？', [body(name)],
    [[hint, swipe(a, b)]], why, demo, '在自己身上比一比');
}

function fit(i: number) {
  const names = ['弯路', '树干', '福字'];
  if (!i) {
    const column = (n: number) => 134 + 266 * n;
    return explain('没有尺子，怎样量这三样？', [
      body('弯路', 10, 30, .31), piece('大树', 331, 14, 138, 126), body('福字', 542, 30, .31),
      ...names.map((name, j) => label(column(j), 183, name)),
      ...fitTargets.map((name, j) => label(column(j), 312, name, 40)),
      after(1, line([column(0), 201], [column(fitMatch.column(0)), 265], teal, 7)),
    ], [['先看看弯路，哪种身体尺方便？', tap(column(0), 54), undefined, false]],
    '比方说，量弯路可以顺着路走，弯路连到步。树干和福字呢？', '弯路 → 步', '再想想另外两样');
  }
  const index = i - 1, title = fitObjects[index];
  const target = fitTargets[fitMatch.column(index)];
  const items: Item[] = [], moves: Move[] = [];
  if (index === 0) {
    items.push(body('弯路'));
    const hints = ['沿着弯路走。', '接着走到转弯处。', '步子尽量一样长。', '顺着路走到另一头。'];
    hints.forEach((hint, j) => moves.push([hint, swipe(roadStops[j], roadStops[j + 1]), undefined, false]));
  } else if (index === 1) {
    items.push(body('树干'));
    moves.push(...circleMoves());
  } else {
    items.push(body('福字'));
    moves.push(['先比量左边的空隙。', swipe([82, 170], [258, 170])],
      ['用同一只手，再比右边。', swipe([542, 170], [718, 170])]);
  }
  return explain(title, items, moves,
    ['量弯路要顺着路走，步子尽量一样长。把路连到步。', '可以张开双臂去围树干，拿一庹作比较。把树干连到庹。', '同一只手张开，用一拃比两边的空隙。这里把福字连到拃。'][index],
    names[index] + ' → ' + target, '选一种方便的身体尺');
}

function heads(i: number) {
  if (!i) return explain('关于身体尺，你还有什么问题？', [body('头长图')],
    [['从图里找一件好奇的事。', tap(headX(2), headY(6) + 17)]],
    '可以从一次测量说起。把觉得奇怪的地方写下来，或者画给同伴看。', '把问题带到小讲堂。', '观察图中的人物');
  const index = Math.max(0, i - 2), count = index + 4, x = headX(index), top = headY(count);
  const items: Item[] = [body('头长图', 0, 0, 1, index)];
  if (i === 1) return explain('图中用什么当一格？', items,
    [['先找图上第一个人的头顶。', tap(x, top)], ['再找到下巴。', tap(x, headY(count - 1))]],
    '图上从头顶到下巴算一格。用这一个头长当尺子，看看整个人占了几格。', '一格表示一个头长。', '看横线之间');
  const down = i === 5;
  return explain(['左边第一个人占几格？', '左边第二个人的两头在哪里？', '中间的人，头的那一格算吗？', '右边第二个人，从头顶数到哪里？', '最右边的人有几个头长？'][index], items,
    [[down ? '从头顶向下数到脚底。' : '从脚底向上，数横线之间的空格。',
      swipe([x + 48, down ? top : headBottom], [x + 48, down ? headBottom : top]), counts(count)]],
    '这个人物从脚底到头顶占' + num(count) + '格，也就是' + num(count) + '个头长。' +
    (i === 6 ? '你自己画人物时，可以自己选画几格高。' : ''), '图里有 ' + count + ' 个头长。', '只读图中的格数');
}

function ancient(i: number) {
  if (!i) return explain('古人分别用什么来量？', [body('拃', 0, 83, .5), body('古步', 400, 83, .5)],
    [['先看左边。', tap(212, 156)], ['再看右边。', tap(619, 154)]],
    '左边用手，右边用脚步。再看两幅图里从哪儿量到哪儿。', '手和脚步。', '古文中的身体尺');
  const title = distanceQuestions.ancient![i - 1].ask;
  if (i === 1) return explain(title, [body('拃'), line(...endpoints.拃), ...range(11).map(j => line([155 + j * 49, 240], [155 + j * 49, 268], red, 3))],
    [['张开手，看看两个指尖之间的距离。', swipe(...endpoints.拃)]],
    '张开手用两个指尖比长度，跟用一拃比长短的办法很像。', '像用一拃量。', '布手知尺');
  const [p, q, r] = range(3).map(ancientX);
  const items: Item[] = [body('古步'), line([q, 259], [r, 259])];
  const moves: Move[] = [['先沿短线看迈出一次有多长。', swipe([r, 259], [q, 259])]];
  if (i === 3) {
    items.push(line([p, 304], [r, 304]), after(1, line([q, 293], [q, 316], red)));
    moves.push(['长线里能放几段这么长的短线？', swipe([r, 304], [p, 304]), counts(2)]);
  }
  return explain(title, items, moves,
    i === 2 ? '古文里，迈出一次的这段距离叫一跬。' :
      '古文里迈一次叫一跬。图中一步等于两跬，四跬就是古文里的两步。平常走路，还是迈一次数一步。',
    i === 2 ? '一跬（kuǐ）' : '古文里 1 步 = 2 跬。', '分清古文和今天的说法');
}

export const bodyLessons = { ...records, bodyUnits, fit, heads, ancient };
