/** 数学例题的追问可以印在解答下方。点到哪个触点，就从主讲法里那一问起讲。 */
import assert from 'node:assert/strict';
import { bookSheets } from '../src/chalk/kit/book.ts';
import { bookGuideAreas, guideHit } from '../src/chalk/kit/book-guide.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const page: ZonePage = { page: 46, zones: [{ id: '分桃', label: '分桃', kind: 'example', box: [80, 100, 900, 700], explanation: {
  practiceBottom: 250,
  practiceRows: { 追问: [646, 693] },
  targets: { 题干: [[100, 130, 800, 180]], 图: [[100, 190, 800, 230]], 追问: [[100, 650, 800, 680]] },
  methods: [{ id: '想乘法', name: '想乘法', steps: [
    { hit: '题干', say: '每只拿三个。' },
    { say: '一共有四只。' },
    { hit: '图', say: '每三个一组。' },
    { say: '有四组。' },
    { hit: '追问', say: '四乘几得十二？' },
    { say: '商是三。' },
  ] }],
} }] };
const sheets = bookSheets([
  { n: 45, w: 500, h: 700 },
  { n: 46, w: 600, h: 900 },
], undefined, 80);
const areas = bookGuideAreas(page, sheets[1].top, 1.5);
const hit = (x: number, y: number) => guideHit(areas, x, sheets[1].top + y * 1.5);
assert.equal(guideHit(areas, 300, 2320)?.start, 4);
assert.equal(hit(300, 200)?.start, 2);
assert.equal(hit(300, 400)?.start, 0, '点在触点以外，从头讲');
assert.equal(hit(300, 720), null);
check('按主讲法触点选追问，第二页照自己的页顶和比例换算', true);
done();
