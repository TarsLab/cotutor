/** 数学例题把追问印在解答下方。舞台点题、重开草稿和截取题面都应按同一个主法起点定位。 */
import assert from 'node:assert/strict';
import { bookPracticeBox, bookReadParts, bookSheets, zoneBlocks } from '../src/chalk/kit/book.ts';
import { bookGuideAreas, guideHit } from '../src/chalk/kit/book-guide.ts';
import type { BookExplanation, ZonePage } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const pages = [
  { n: 45, printed: 40, w: 500, h: 700, lines: [] },
  { n: 46, printed: 41, w: 600, h: 900, lines: [] },
];
const script: BookExplanation = {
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
};
const zone = (explanation: BookExplanation): ZonePage => ({
  page: 46, zones: [{ id: '分桃', label: '分桃', kind: 'example', box: [80, 100, 900, 700], explanation }],
});
const sheets = bookSheets(pages, undefined, 80);
const part = (s: BookExplanation, spread = sheets) =>
  bookReadParts(pages, spread, zoneBlocks(pages, [zone(s)], 'math'), 'math')[0].info;

const info = part(script);
const hit = guideHit(bookGuideAreas(zone(script), sheets[1].top, 1.5), 300, 2320)!;
assert.equal(hit.start, 4);
assert.deepEqual(info.box, [80, 1470, 900, 1695]);
assert.deepEqual(info.guide?.practiceBoxes, { 4: [80, 2289, 900, 2359.5] });
assert.deepEqual(bookPracticeBox(info, hit.start), [80, 2289, 900, 2359.5]);
assert.equal(bookPracticeBox(info, 0), info.box);
assert.equal(bookPracticeBox(info, 2), info.box);
check('按主讲法触点选追问。整页高度换算上下沿，页脚裁剪只影响下一页的起点', true);

const reopened = part(script, bookSheets(pages.slice(1)));
assert.deepEqual(bookPracticeBox(reopened, hit.start), [80, 969, 900, 1039.5]);
const first = part({ ...script, practiceRows: { 题干: [110, 185] } });
assert.deepEqual(bookPracticeBox(first, 0), [80, 1485, 900, 1597.5]);
assert.deepEqual(bookPracticeBox(first, 2), info.box);
const legacy = part({ ...script, practiceRows: undefined });
assert.equal(legacy.guide?.practiceBoxes, undefined);
assert.deepEqual(bookPracticeBox(legacy, 4), info.box);
const whole = part({ ...script, practiceBottom: undefined });
assert.deepEqual(bookPracticeBox(whole, 2), [80, 1470, 900, 2370]);
assert.deepEqual(bookPracticeBox(whole, 4), bookPracticeBox(info, 4));
check('换课重开按保存的起点重新定位。首问有专用题面时，未标的小问仍用整题默认框', true);
done();
