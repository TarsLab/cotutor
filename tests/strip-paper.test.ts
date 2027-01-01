/** 实时板书和提交给老师的图共用纸面，纸边不参与数数，转过后仍按原来的位置读方向。 */
import { stripLayout, stripRead } from '../src/board/strip.ts';
import { stripArt } from '../src/ui/stage/book-strip-paper.ts';
import { stripType } from '../src/ui/stage/book-annotations.ts';
import type { Strip } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const strip = (items: Strip['items']): Strip => ({ key: '试一试', box: [0, 0, 1000, 280], items });
const tray = strip([{ kind: 'shape', kit: '点阵', params: { 共: '17', 每行: '5', 线: '竖2' }, size: '大' }]);
const [dots] = stripLayout(tray).slots;
const { layers, marks } = stripArt(dots, 0);
check('末行只有两个，圆片的正面与每一层短影均不补齐空位', layers.filter(l => l.d.split('M').length === 18).length >= 3);
check('只剩原有的一条分隔线', marks.length === 1 && marks[0].id === 'cut-v-2');
const tap = (x: number, y: number): [number, number][][] => [[[dots.ox! + x * dots.scale!, dots.oy! + y * dots.scale!]]];
check('第四行第二个和旁边的空位仍能分辨', stripRead(tray, tap(126, 238), {}).join() !== stripRead(tray, tap(182, 238), {}).join());
for (const person of ['有', '没有']) {
  const dial = strip([{ kind: 'shape', kit: '方向盘', params: { 小人: person }, size: '中' }]);
  const [slot] = stripLayout(dial).slots;
  const original = JSON.stringify(slot.scene);
  for (const [turn, front] of ['北', '西', '南', '东', '北'].entries()) {
    const art = stripArt(slot, turn * 90 % 360);
    const compass = art.marks.filter(m => m.id.startsWith('dir-'));
    check(person + '小人，转' + turn + '次，正前的牌是' + front,
      compass.length === 4 && compass.find(m => m.y! < 225)?.text === front &&
      art.layers.length > 0 && art.layers.every(l => !/NaN|undefined/.test(l.d)));
  }
  check('转盘不改动识别圈画用的骨架', original === JSON.stringify(slot.scene));
}
const sheet = stripLayout(strip([
  { kind: 'write', text: '8 + 6 = 14', size: '大' },
  { kind: 'write', text: 'How many teachers are there?', size: '中' },
  { kind: 'answers', rows: [{ label: '1', text: '8 + 6 = 14' }] },
]));
const [sum, ...rest] = sheet.slots;
check('算式单独垫纸，英文换行与分栏答案保留原位', stripArt(sum, 0).layers.length > 0 &&
  stripType(sum).x === 500 && rest.length === 4 && rest.every(s => !stripArt(s, 0).layers.length));
done();
