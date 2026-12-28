/**
 * 随书钟面与算盘的公开画面。制包、安装和家庭取件按 kind 验证。
 * 点按与拖动轨迹沿用 book-explore-steps，同步手势的圆心、梁和刻线起点不允许换稿改动。
 * 数据只含有界数值、颜色、纯文字和插值节点，不接受 SVG、样式、URL 或脚本。
 */
import { z } from 'zod';

const color = z.string().regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i);
const label = z.string().trim().min(1).max(48).regex(/^[^{}<>\r\n]+$/u);
function caption(...keys: string[]) {
  return z.string().trim().min(1).max(80).refine(text => {
    for (const key of keys) {
      if (!text.includes('{' + key + '}')) return false;
      text = text.replace('{' + key + '}', '');
    }
    return !/[{}<>\r\n]/u.test(text);
  }, '请检查教具文字里的占位符');
}
const unit = z.number().min(0).max(1);
const x = z.number().min(-200).max(800), y = z.number().min(-80).max(350);
const width = z.number().positive().max(26), fontSize = z.number().min(12).max(64);
const radius = z.number().positive().max(162);
const stroke = { stroke: color, strokeWidth: width };
const line = z.strictObject(stroke);
const text = z.strictObject({ x, y, fontSize, fill: color.optional() });
const rect = z.strictObject({ x, y, width: z.number().positive().max(800), height: z.number().positive().max(350),
  rx: z.number().min(0).max(48).optional(), fill: color });
const circle = z.strictObject({ r: width, fill: color });
const tick = z.strictObject({ outer: radius, inner: radius, ...stroke }).refine(t => t.inner < t.outer);
const hand = z.strictObject({ name: label, hint: label, unit: label, length: radius,
  width, color, sample: radius, weight: width });
const needle = z.enum(['hour', 'minute', 'second']);
const frames = z.tuple([needle, needle, needle]);

export const ClockSchema = z.strictObject({
  v: z.literal(1), kind: z.literal('clock'),
  dial: z.strictObject({
    ink: color, face: z.strictObject({ r: radius, fill: color, ...stroke }),
    arc: z.strictObject({ r: radius, big: color, small: color, width }), major: tick, minor: tick,
    digits: z.strictObject({ r: radius, dy: width, size: fontSize }), center: circle.extend(stroke),
    handle: z.strictObject({ r: width, ...stroke }), highlight: z.strictObject({ width, opacity: unit }),
  }),
  hands: z.strictObject({ hour: hand, minute: hand, second: hand }).refine(({ hour, minute, second }) =>
    hour.length < minute.length && minute.length < second.length, '三针须由短到长'),
  parts: z.strictObject({ frames: frames.refine(list => new Set(list).size === 3), rows: z.tuple([y, y, y]), x,
    card: rect, active: color, label: text }),
  ticks: z.strictObject({ title: label, heading: text, scale: rect, line, mark: line, number: text,
    card: rect, label: text, before: label, after: label }),
  read: z.strictObject({ frames, card: rect, hour: text, minute: text, count: text, track: line, short: label,
    long: label, onHour: caption('hour'), between: caption('hour', 'next'), from: label, result: caption('count') }),
  elapsed: z.strictObject({ heading: text, card: rect, display: text, duration: text, track: line, progress: color,
    stop: circle, slider: circle.extend(stroke), start: caption('time'), passed: caption('duration') }),
  play: z.strictObject({ heading: text, card: rect, display: text, hint: text, span: label, choose: label,
    turn: caption('hand'), drag: caption('hand'), buttons: label, group: label, reset: label, result: caption('time') }),
});

const bead = z.strictObject({ fill: color, stroke: color });
const dx = z.number().min(-26).max(26), dy = z.number().min(-9).max(9);
const digit = z.strictObject({ y, fontSize, ink: color, active: color });
// 关键帧 [手指行程, 珠子行程] 按比例插值。起点、终点必须和手势、计数对齐。
const travel = z.array(z.tuple([unit, unit])).min(2).max(16).refine(list =>
  list[0]?.[0] === 0 && list[0][1] === 0 && list.at(-1)?.[0] === 1 && list.at(-1)?.[1] === 1 &&
  list.every(([a, b], i) => !i || a > list[i - 1][0] && b >= list[i - 1][1]), '拨珠关键帧须从零递增到一');

export const AbacusSchema = z.strictObject({
  v: z.literal(1), kind: z.literal('abacus'),
  frame: rect.extend(stroke), focus: rect, card: rect, selected: color, place: digit, number: digit,
  rod: line, beam: line, mark: circle,
  bead: z.strictObject({
    outline: z.array(z.tuple([dx, dy])).min(3).max(20),
    shine: z.strictObject({ left: dx, right: dx, y: dy, ...stroke, opacity: unit }),
    upper: bead, lower: bead, rest: bead, inactive: bead, travel,
  }),
  play: z.strictObject({
    hint: label, group: label, select: caption('place'), in: label, out: label, upper: label, lower: label,
    move: label, clear: label, hide: label, show: label, reset: label, exchange: label, read: label, carry: label,
    result: caption('count', 'value', 'name'),
  }),
});

export const BookInstrumentSchema = z.discriminatedUnion('kind', [ClockSchema, AbacusSchema]);
export type BookInstrument = z.infer<typeof BookInstrumentSchema>;
export type ClockArt = z.infer<typeof ClockSchema>;
export type AbacusArt = z.infer<typeof AbacusSchema>;
