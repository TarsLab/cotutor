/**
 * 旧稿与录像只存时刻、拨针动作和讲词。按需补出对应的画法，不跟随新册更新。
 * 兼容参数用原舞台配色组装，和随书稿共用绘制与交互。
 */
import type { ClockArt } from '../../schema/book-instrument.ts';
import { sea, ink, clay, mist, sand } from './book-explore-shapes.ts';

const text = (x: number, y: number, fontSize: number, fill?: string) => ({ x, y, fontSize, fill });
const card = (x: number, y: number, width: number, height: number, rx: number, fill = mist) => ({ x, y, width, height, rx, fill });
const line = (stroke: string, strokeWidth: number) => ({ stroke, strokeWidth });
const edge = line('#fff', 2);
const hand = (unit: string, hint: string, length: number, width: number, color: string, i: number) => ({
  name: unit + '针', hint, unit, length, width, color, sample: 56 + i * 26, weight: 10 - i * 3.5,
});

export default {
  kind: 'clock', v: 1,
  dial: {
    ink, face: { r: 154, fill: '#fff', ...line('#9bdbd7', 10) },
    arc: { r: 142, big: '#ffda7e', small: '#99dbf1', width: 16 },
    major: { outer: 149, inner: 132, ...line(ink, 3.5) }, minor: { outer: 149, inner: 140, ...line('#68929b', 1.6) },
    digits: { r: 113, dy: 9, size: 26 }, center: { r: 8, fill: ink, ...edge }, handle: { r: 9, ...edge },
    highlight: { width: 22, opacity: .2 },
  },
  hands: {
    hour: hand('时', '短针', 74, 10, '#d33756', 0), minute: hand('分', '长针', 107, 6, '#2174bf', 1),
    second: hand('秒', '细针', 133, 2.6, '#117e71', 2),
  },
  parts: {
    frames: ['hour', 'minute', 'second'], x: 583, rows: [76, 170, 264], label: text(63, 11, 33),
    card: card(-160, -34, 320, 68, 18, '#f1f7f7'), active: sand,
  },
  ticks: {
    title: '12 到 1', heading: text(585, 63, 34), scale: card(420, 99, 330, 104, 14, '#eff7f7'),
    line: line('#accacb', 4), mark: line(sea, 3), number: text(-28, 37, 25),
    card: card(425, 237, 314, 65, 18, sand), label: text(582, 280, 32), before: '再看一整圈', after: '12 个大格',
  },
  read: {
    frames: ['hour', 'minute', 'minute'], card: card(413, 57, 350, 68, 16, '#fff1ed'),
    hour: text(588, 101, 34), minute: text(587, 184, 30), count: text(582, 308, 31), track: line('#b0d6e5', 10),
    short: '先找短针', long: '再看长针', onHour: '指向 {hour}', between: '已过 {hour}，未到 {next}',
    from: '从 12 顺着数', result: '走了 {count} 小格',
  },
  elapsed: {
    heading: text(589, 46, 33), card: card(434, 67, 310, 79, 19), display: text(589, 122, 48, sea),
    duration: text(589, 196, 30), track: line('#bfdbd7', 13), progress: sea, stop: { r: 10, fill: sea },
    slider: { r: 17, fill: '#ffc862', ...line(clay, 2) }, start: '从 {time} 出发', passed: '经过 {duration}',
  },
  play: {
    heading: text(581, 93, 32, ink), card: card(401, 126, 360, 107, 24), display: text(581, 197, 57, sea),
    hint: text(581, 290, 28), span: '先拨到开始的时刻，再拨到结束。', choose: '选一根针，沿钟面拨一拨。',
    turn: '拨动{hand}', drag: '沿钟面拨动{hand}', buttons: '也可以用下面的加减键', group: '试着拨一拨',
    reset: '还原', result: '我拨到 {time}',
  },
} satisfies ClockArt;
