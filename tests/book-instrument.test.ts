/** 教具画面须同时能回放旧稿和接受单独换色、改提示、改关键帧。任何一项越界都拒绝整份资源。 */
import { usesAbacus } from '../src/schema/book-explore-abacus.ts';
import { AbacusSchema, BookInstrumentSchema, ClockSchema } from '../src/schema/book-instrument.ts';
import clock from '../src/ui/stage/book-explore-clock-legacy.ts';
import abacus from '../src/ui/stage/book-explore-abacus-legacy.ts';
import { check, done } from './_check.ts';

const valid = (value: unknown) => BookInstrumentSchema.safeParse(value).success;
check('旧稿可用同一绘制器', valid(clock) && valid(abacus));
check('教具类型不能互换', !ClockSchema.safeParse(abacus).success && !AbacusSchema.safeParse(clock).success);
check('画面没有脚本入口', !valid({ ...clock, js: 'unavailable' }) && !valid({ ...clock, v: 2 }));
check('显示可换色', valid({ ...clock, dial: { ...clock.dial, ink: '#ffcc11' } }));
check('不接受外部颜色地址', !valid({ ...clock, dial: { ...clock.dial, ink: 'url(#test)' } }));
check('矩形不能夹带样式', !valid({ ...abacus, frame: { ...abacus.frame, style: {} } }));
check('不能伪造读数占位符', !valid({ ...clock, read: { ...clock.read, between: '{hour} 至 {wrong}' } }));
check('走完三根针', !valid({ ...clock, parts: { ...clock.parts, frames: ['hour', 'hour', 'second'] } }));
check('短针须比长针短', !valid({ ...clock, hands: { ...clock.hands, minute: clock.hands.hour } }));
check('大刻线起止半径顺序', !valid({ ...clock, dial: { ...clock.dial, major: { ...clock.dial.major, inner: 160 } } }));
check('不接受越界珠形', !valid({ ...abacus, bead: { ...abacus.bead, outline: [[0,0], [80,9], [-7,2]] } }));
const travel = (frames: number[][]) => valid({ ...abacus, bead: { ...abacus.bead, travel: frames } });
check('支持分段拨珠', travel([[0,0], [.25,.4], [1,1]]));
check('拒绝零宽帧', !travel([[0,0], [0,.2], [1,1]]));
check('拒绝倒拨、提前越界和未到终点', !travel([[0,0], [.2,.4], [.3,.1], [1,1]]) &&
  !travel([[0,0], [.5,1.1], [1,1]]) && !travel([[0,0], [1,.9]]));
const part = { prompt: '算盘个位再拨一颗下珠', tool: { kind: 'place', mode: 'count', from: 4632, by: 1 } as const, slots: [] };
check('无原图的计数试做也借用算盘', usesAbacus(part) && !usesAbacus({ ...part, crop: ['a',0,0,100,100] }) &&
  !usesAbacus({ ...part, prompt: '算盘上表示的数' }));
done();
