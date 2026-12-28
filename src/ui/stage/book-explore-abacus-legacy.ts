/** 旧稿与录像里的十三档算盘。沿用原舞台配色，珠子与手指同步，只有缺省画法时才载入。 */
import type { AbacusArt } from '../../schema/book-instrument.ts';
import { sea, ink, clay, mist } from './book-explore-shapes.ts';

const column = { x: -26, width: 52 };
const stroke = '#554434';
export default {
  kind: 'abacus', v: 1,
  frame: { x: 33, y: 40, width: 734, height: 269, rx: 11, fill: '#fff8ec', stroke: '#704327', strokeWidth: 13 },
  focus: { ...column, y: 47, height: 255, fill: '#ffdf9a' },
  card: { ...column, y: 0, height: 33, rx: 10, fill: mist }, selected: sea,
  place: { y: 25, fontSize: 22, ink, active: '#fff' }, number: { y: 339, fontSize: 26, ink, active: clay },
  rod: { stroke: '#b78655', strokeWidth: 6 }, beam: { stroke: '#71432b', strokeWidth: 13 }, mark: { r: 5, fill: '#fff' },
  bead: {
    outline: [[-15,-8], [15,-8], [23,-3], [23,3], [15,8], [-15,8], [-23,3], [-23,-3]],
    shine: { left: -14, right: 9, y: -4, stroke: '#fff', strokeWidth: 2, opacity: .44 },
    upper: { fill: '#b64620', stroke: '#802b0e' }, lower: { fill: sea, stroke: '#07545b' },
    rest: { fill: '#625047', stroke }, inactive: { fill: '#a5927e', stroke }, travel: [[0,0], [1,1]],
  },
  play: {
    hint: '点档或把珠子拨向梁', group: '分档拨珠', select: '选档 · {place}位', in: '拨入', out: '拨回',
    upper: '上珠', lower: '下珠', move: '换个位', clear: '清盘', hide: '藏数', show: '看数', reset: '还原',
    exchange: '换珠', read: '请你读一读', carry: '一档满十，试试换珠', result: '{count}颗珠　{value}　{name}',
  },
} satisfies AbacusArt;
